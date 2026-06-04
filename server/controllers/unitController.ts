import type { NextFunction, Request, Response } from 'express';
import { getMessage, isValidationError } from './controllerUtils.js';
import * as assetService from '../services/assetService.js';
import * as unitService from '../services/unitService.js';

interface AuthRequest extends Request {
  userId?: string;
}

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
    const units = await unitService.getUnitsByAssetId(req.params.assetId);
    res.json(units);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureAssetOwnership(req, res))) {
      return;
    }
    const unit = await unitService.getUnitById(
      req.params.unitId,
      req.params.assetId,
    );
    if (!unit) {
      res.status(404).json({ error: 'Unit not found' });
      return;
    }
    res.json(unit);
  } catch (err) {
    next(err);
  }
}

export async function create(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureAssetOwnership(req, res))) {
      return;
    }
    const { description, sizeSqm, status } = (req.body as unitService.UnitInput) || {};
    if (!description) {
      res.status(400).json({ error: 'description is required' });
      return;
    }
    const unit = await unitService.createUnit(req.params.assetId, {
      description,
      sizeSqm,
      status,
    });
    res.status(201).json(unit);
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
    const unit = await unitService.getUnitById(
      req.params.unitId,
      req.params.assetId,
    );
    if (!unit) {
      res.status(404).json({ error: 'Unit not found' });
      return;
    }
    const updated = await unitService.updateUnit(
      req.params.unitId,
      req.params.assetId,
      ((req.body as unitService.UnitInput) || {}),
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
    const unit = await unitService.getUnitById(
      req.params.unitId,
      req.params.assetId,
    );
    if (!unit) {
      res.status(404).json({ error: 'Unit not found' });
      return;
    }
    await unitService.deleteUnit(req.params.unitId, req.params.assetId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
