import type { NextFunction, Request, Response } from 'express';
import { getMessage, isValidationError } from './controllerUtils.js';
import * as assetService from '../services/assetService.js';
import * as ownershipService from '../services/ownershipService.js';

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
    const ownerships = await ownershipService.getOwnershipsByAssetId(req.params.assetId);
    res.json(ownerships);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureAssetOwnership(req, res))) {
      return;
    }
    const ownership = await ownershipService.getOwnershipById(
      req.params.ownershipId,
      req.params.assetId,
    );
    if (!ownership) {
      res.status(404).json({ error: 'Ownership not found' });
      return;
    }
    res.json(ownership);
  } catch (err) {
    next(err);
  }
}

export async function create(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!(await ensureAssetOwnership(req, res))) {
      return;
    }
    const { entityName, percentage } = (req.body as ownershipService.OwnershipInput) || {};
    if (!entityName || percentage == null) {
      res.status(400).json({ error: 'entityName and percentage are required' });
      return;
    }
    const ownership = await ownershipService.createOwnership(req.params.assetId, {
      entityName,
      percentage,
    });
    res.status(201).json(ownership);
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
    const ownership = await ownershipService.getOwnershipById(
      req.params.ownershipId,
      req.params.assetId,
    );
    if (!ownership) {
      res.status(404).json({ error: 'Ownership not found' });
      return;
    }
    const updated = await ownershipService.updateOwnership(
      req.params.ownershipId,
      req.params.assetId,
      ((req.body as ownershipService.OwnershipInput) || {}),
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
    const ownership = await ownershipService.getOwnershipById(
      req.params.ownershipId,
      req.params.assetId,
    );
    if (!ownership) {
      res.status(404).json({ error: 'Ownership not found' });
      return;
    }
    await ownershipService.deleteOwnership(
      req.params.ownershipId,
      req.params.assetId,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
