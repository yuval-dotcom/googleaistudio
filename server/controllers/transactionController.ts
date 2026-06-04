import type { NextFunction, Request, Response } from 'express';
import { getMessage, isValidationError } from './controllerUtils.js';
import * as transactionService from '../services/transactionService.js';

interface AuthRequest extends Request {
  userId?: string;
}

export async function list(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const assetId = Array.isArray(req.query.assetId)
      ? req.query.assetId[0]
      : req.query.assetId;
    const transactions = await transactionService.getTransactions(
      typeof assetId === 'string' && assetId ? assetId : null,
      req.userId ?? null,
    );
    res.json(transactions);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const transaction = await transactionService.getTransactionById(
      req.params.id,
      req.userId ?? null,
    );
    if (!transaction) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    res.json(transaction);
  } catch (err) {
    next(err);
  }
}

export async function create(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const transaction = await transactionService.createTransaction(
      (req.body as transactionService.TransactionInput) || {},
      req.userId ?? null,
    );
    res.status(201).json(transaction);
  } catch (err) {
    const message = getMessage(err);
    if (isValidationError(message)) {
      res.status(400).json({ error: message });
      return;
    }
    if (message === 'Asset not found') {
      res.status(404).json({ error: message });
      return;
    }
    next(err);
  }
}

export async function update(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const updated = await transactionService.updateTransaction(
      req.params.id,
      (req.body as transactionService.TransactionInput) || {},
      req.userId ?? null,
    );
    if (!updated) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    res.json(updated);
  } catch (err) {
    const message = getMessage(err);
    if (isValidationError(message)) {
      res.status(400).json({ error: message });
      return;
    }
    if (message === 'Asset not found') {
      res.status(404).json({ error: message });
      return;
    }
    next(err);
  }
}

export async function remove(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const deleted = await transactionService.deleteTransaction(
      req.params.id,
      req.userId ?? null,
    );
    if (!deleted) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
