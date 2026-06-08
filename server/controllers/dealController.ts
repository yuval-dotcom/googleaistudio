import type { NextFunction, Request, Response } from 'express';
import type { AuthRequest } from '../middleware/authMiddleware.js';
import * as dealService from '../services/dealService.js';
import { toQuotaResponse } from '../services/aiUsageService.js';

function getMessage(err: unknown, fallback = 'Server error') {
  return err instanceof Error ? err.message : fallback;
}

function getAccess(req: AuthRequest): dealService.DealAccess | null {
  if (!req.userId) return null;
  return { userId: req.userId, role: req.userRole };
}

export async function list(req: AuthRequest & Request, res: Response, next: NextFunction) {
  try {
    const access = getAccess(req);
    if (!access) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const deals = await dealService.listDeals(access);
    res.json(deals);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: AuthRequest & Request, res: Response, next: NextFunction) {
  try {
    const access = getAccess(req);
    if (!access) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const result = await dealService.getDealById(req.params.id, access);
    if (!result) {
      res.status(404).json({ error: 'Deal not found' });
      return;
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function create(req: AuthRequest & Request, res: Response, next: NextFunction) {
  try {
    if (!req.userId) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const result = await dealService.createDeal((req.body as dealService.DealInput) || {}, req.userId);
    res.status(201).json(result);
  } catch (err) {
    const message = getMessage(err);
    if (message.includes('required') || message.includes('valid number')) {
      res.status(400).json({ error: message });
      return;
    }
    next(err);
  }
}

export async function createReport(req: AuthRequest & Request, res: Response, next: NextFunction) {
  try {
    const access = getAccess(req);
    if (!access) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const result = await dealService.createDealReport(
      req.params.id,
      (req.body as dealService.DealReportInput) || {},
      access,
    );
    if (!result) {
      res.status(404).json({ error: 'Deal not found' });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    if (err instanceof dealService.DealQuotaExceededError) {
      res.status(429).json({
        error: 'Daily or monthly AI report limit reached.',
        quota: toQuotaResponse(err.quota),
      });
      return;
    }
    next(err);
  }
}
