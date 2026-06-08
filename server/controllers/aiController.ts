import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/authMiddleware.js';
import { claimAiInteraction, toQuotaResponse, type AiQuotaResult } from '../services/aiUsageService.js';
import { isRateLimitAllowed } from '../services/rateLimiterService.js';
import { generateText, generateTextStream } from '../services/aiService.js';
import { createSystemLog } from '../services/adminLogService.js';

type AiRequestBody = {
  prompt?: string;
  systemInstruction?: string;
  stream?: boolean;
};

function getMessage(err: unknown, fallback = 'Server error') {
  return err instanceof Error ? err.message : fallback;
}

function setQuotaHeaders(res: Response, quota: AiQuotaResult): void {
  if (quota.limit != null) res.setHeader('X-AI-Daily-Limit', String(quota.limit));
  if (quota.remaining != null) res.setHeader('X-AI-Daily-Remaining', String(quota.remaining));
  res.setHeader('X-AI-Daily-Reset', quota.resetAt);
  res.setHeader('X-AI-Usage-Kind', quota.usageKind);
}

export async function handleAiRequest(req: AuthRequest & Request, res: Response) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';

  if (!isRateLimitAllowed(ip)) {
    void createSystemLog({
      userId: req.userId,
      level: 'warning',
      source: 'ai',
      method: req.method,
      route: req.path,
      statusCode: 429,
      message: 'AI IP rate limit reached',
      metadata: { reason: 'ip_rate_limit' },
    });
    res.status(429).json({ error: 'Too many requests. Please try again in a minute.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    void createSystemLog({
      userId: req.userId,
      source: 'ai',
      method: req.method,
      route: req.path,
      statusCode: 503,
      message: 'AI service is not configured',
      metadata: { reason: 'missing_api_key' },
    });
    res.status(503).json({ error: 'AI service not configured' });
    return;
  }

  const { prompt = '', systemInstruction, stream = false } = (req.body as AiRequestBody) || {};
  if (!prompt.trim()) {
    res.status(400).json({ error: 'prompt is required' });
    return;
  }

  try {
    if (!req.userId) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const quota = await claimAiInteraction(req.userId);
    setQuotaHeaders(res, quota);

    if (!quota.allowed) {
      void createSystemLog({
        userId: req.userId,
        level: 'warning',
        source: 'ai',
        method: req.method,
        route: req.path,
        statusCode: 429,
        message: 'AI quota limit reached',
        metadata: { usageKind: quota.usageKind },
      });
      res.status(429).json({
        error: 'Daily AI interaction limit reached. Please try again tomorrow.',
        quota: toQuotaResponse(quota),
      });
      return;
    }

    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      try {
        for await (const text of generateTextStream(apiKey, { prompt, systemInstruction })) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      } catch (err) {
        void createSystemLog({
          userId: req.userId,
          source: 'ai',
          method: req.method,
          route: req.path,
          statusCode: 500,
          message: getMessage(err),
          metadata: { mode: 'stream' },
        });
        res.write(`data: ${JSON.stringify({ error: getMessage(err) })}\n\n`);
      }

      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }

    const out = await generateText(apiKey, { prompt, systemInstruction });
    res.json(out);
  } catch (err) {
    void createSystemLog({
      userId: req.userId,
      source: 'ai',
      method: req.method,
      route: req.path,
      statusCode: 500,
      message: getMessage(err),
      metadata: { mode: stream ? 'stream' : 'text' },
    });
    res.status(500).json({ error: getMessage(err) });
  }
}
