import type { NextFunction, Request, Response } from 'express';
import * as bankAccountService from '../services/bankAccountService.js';

interface AuthRequest extends Request {
  userId?: string;
}

function getMessage(err: unknown, fallback = 'Server error') {
  return err instanceof Error ? err.message : fallback;
}

export async function list(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const rawAssetId = Array.isArray(req.query.assetId)
      ? req.query.assetId[0]
      : req.query.assetId;
    const assetId = typeof rawAssetId === 'string' && rawAssetId ? rawAssetId : null;
    const accounts = await bankAccountService.listBankAccounts(assetId, req.userId ?? null);
    res.json(accounts);
  } catch (err) {
    next(err);
  }
}

export async function create(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const account = await bankAccountService.createBankAccount(
      ((req.body as bankAccountService.BankAccountInput) || {}),
      req.userId ?? null,
    );
    res.status(201).json(account);
  } catch (err) {
    const message = getMessage(err);
    if (message === 'Asset not found') {
      res.status(404).json({ error: message });
      return;
    }
    next(err);
  }
}

export async function remove(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const deleted = await bankAccountService.deleteBankAccount(
      req.params.id,
      req.userId ?? null,
    );
    if (!deleted) {
      res.status(404).json({ error: 'BankAccount not found' });
      return;
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
