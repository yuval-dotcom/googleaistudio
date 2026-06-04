import type { NextFunction, Request, Response } from 'express';
import { getMessage, isValidationError } from './controllerUtils.js';
import * as contractService from '../services/contractService.js';
import * as unitService from '../services/unitService.js';

interface AuthRequest extends Request {
  userId?: string;
}

async function ensureUnitOwnership(req: AuthRequest, res: Response) {
  const unit = await unitService.getUnitWithAsset(req.params.unitId);
  if (!unit || unit.asset?.userId !== req.userId) {
    res.status(404).json({ error: 'Unit not found' });
    return null;
  }
  return unit;
}

export async function list(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureUnitOwnership(req, res))) {
      return;
    }
    const contracts = await contractService.getContractsByUnitId(req.params.unitId);
    res.json(contracts);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureUnitOwnership(req, res))) {
      return;
    }
    const contract = await contractService.getContractById(
      req.params.contractId,
      req.params.unitId,
    );
    if (!contract) {
      res.status(404).json({ error: 'Contract not found' });
      return;
    }
    res.json(contract);
  } catch (err) {
    next(err);
  }
}

export async function create(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureUnitOwnership(req, res))) {
      return;
    }
    const { tenantName, monthlyRent, startDate, endDate, fileUrl } =
      (req.body as contractService.ContractInput) || {};
    if (monthlyRent == null) {
      res.status(400).json({ error: 'monthlyRent is required' });
      return;
    }
    const contract = await contractService.createContract(req.params.unitId, {
      tenantName,
      monthlyRent,
      startDate,
      endDate,
      fileUrl,
    });
    res.status(201).json(contract);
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
    if (!(await ensureUnitOwnership(req, res))) {
      return;
    }
    const contract = await contractService.getContractById(
      req.params.contractId,
      req.params.unitId,
    );
    if (!contract) {
      res.status(404).json({ error: 'Contract not found' });
      return;
    }
    const updated = await contractService.updateContract(
      req.params.contractId,
      req.params.unitId,
      ((req.body as contractService.ContractInput) || {}),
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
    if (!(await ensureUnitOwnership(req, res))) {
      return;
    }
    const contract = await contractService.getContractById(
      req.params.contractId,
      req.params.unitId,
    );
    if (!contract) {
      res.status(404).json({ error: 'Contract not found' });
      return;
    }
    await contractService.deleteContract(req.params.contractId, req.params.unitId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
