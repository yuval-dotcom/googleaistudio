import type { NextFunction, Request, Response } from 'express';
import { getAlertsForUser } from '../services/alertService.js';

interface AuthRequest extends Request {
  userId?: string;
}

export async function list(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const alerts = await getAlertsForUser(req.userId ?? '');
    res.json(alerts);
  } catch (err) {
    next(err);
  }
}
