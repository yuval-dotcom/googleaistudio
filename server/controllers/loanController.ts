import type { NextFunction, Request, Response } from 'express';
import { getMessage, isValidationError } from './controllerUtils.js';
import * as assetService from '../services/assetService.js';
import * as loanService from '../services/loanService.js';

interface AuthRequest extends Request {
  userId?: string;
}

const REQUIRED_LOAN_FIELDS = [
  'originalAmount',
  'currentBalance',
  'monthlyPayment',
  'principalPayment',
  'interestPayment',
] as const;

async function ensureAssetOwnership(req: AuthRequest, res: Response) {
  const asset = await assetService.getAssetById(
    req.params.assetId,
    req.userId ?? null,
  );
  if (!asset) {
    res.status(404).json({ error: 'Asset not found' });
    return null;
  }
  return asset;
}

export async function list(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureAssetOwnership(req, res))) {
      return;
    }
    const loans = await loanService.getLoansByAssetId(req.params.assetId);
    res.json(loans);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureAssetOwnership(req, res))) {
      return;
    }
    const loan = await loanService.getLoanById(req.params.loanId, req.params.assetId);
    if (!loan) {
      res.status(404).json({ error: 'Loan not found' });
      return;
    }
    res.json(loan);
  } catch (err) {
    next(err);
  }
}

export async function create(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureAssetOwnership(req, res))) {
      return;
    }
    const body = ((req.body as loanService.LoanInput) || {});
    for (const key of REQUIRED_LOAN_FIELDS) {
      if (body[key] == null) {
        res.status(400).json({ error: `${key} is required` });
        return;
      }
    }
    const loan = await loanService.createLoan(req.params.assetId, body);
    res.status(201).json(loan);
  } catch (err) {
    const message = getMessage(err);
    if (isValidationError(message)) {
      res.status(400).json({ error: message });
      return;
    }
    next(err);
  }
}

export async function update(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureAssetOwnership(req, res))) {
      return;
    }
    const loan = await loanService.getLoanById(req.params.loanId, req.params.assetId);
    if (!loan) {
      res.status(404).json({ error: 'Loan not found' });
      return;
    }
    const updated = await loanService.updateLoan(
      req.params.loanId,
      req.params.assetId,
      ((req.body as loanService.LoanInput) || {}),
    );
    res.json(updated);
  } catch (err) {
    const message = getMessage(err);
    if (isValidationError(message)) {
      res.status(400).json({ error: message });
      return;
    }
    next(err);
  }
}

export async function remove(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureAssetOwnership(req, res))) {
      return;
    }
    const loan = await loanService.getLoanById(req.params.loanId, req.params.assetId);
    if (!loan) {
      res.status(404).json({ error: 'Loan not found' });
      return;
    }
    await loanService.deleteLoan(req.params.loanId, req.params.assetId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
