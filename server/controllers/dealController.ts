import type { NextFunction, Request, Response } from 'express';
import * as dealService from '../services/dealService.js';

function getMessage(err: unknown, fallback = 'Server error') {
  return err instanceof Error ? err.message : fallback;
}

export async function list(_req: Request, res: Response, next: NextFunction) {
  try {
    const deals = await dealService.listDeals();
    res.json(deals);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await dealService.getDealById(req.params.id);
    if (!result) {
      res.status(404).json({ error: 'Deal not found' });
      return;
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await dealService.createDeal((req.body as dealService.DealInput) || {});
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
