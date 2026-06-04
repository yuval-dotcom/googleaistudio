import type { Request, Response } from 'express';
import { isRateLimitAllowed } from '../services/rateLimiterService.js';
import { generateText, generateTextStream } from '../services/aiService.js';

type AiRequestBody = {
  prompt?: string;
  systemInstruction?: string;
  stream?: boolean;
};

function getMessage(err: unknown, fallback = 'Server error') {
  return err instanceof Error ? err.message : fallback;
}

export async function handleAiRequest(req: Request, res: Response) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';

  if (!isRateLimitAllowed(ip)) {
    res.status(429).json({ error: 'Too many requests. Please try again in a minute.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    res.status(503).json({ error: 'AI service not configured' });
    return;
  }

  const { prompt = '', systemInstruction, stream = false } = (req.body as AiRequestBody) || {};
  if (!prompt.trim()) {
    res.status(400).json({ error: 'prompt is required' });
    return;
  }

  try {
    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      try {
        for await (const text of generateTextStream(apiKey, { prompt, systemInstruction })) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      } catch (err) {
        res.write(`data: ${JSON.stringify({ error: getMessage(err) })}\n\n`);
      }

      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }

    const out = await generateText(apiKey, { prompt, systemInstruction });
    res.json(out);
  } catch (err) {
    res.status(500).json({ error: getMessage(err) });
  }
}
