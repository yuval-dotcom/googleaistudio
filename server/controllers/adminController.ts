import type { NextFunction, Request, Response } from 'express';
import {
  getAdminUserSummaries,
  listAdminLogs,
  type AdminLogType,
} from '../services/adminLogService.js';

function firstQueryValue(value: unknown): string | null {
  if (Array.isArray(value)) {
    return typeof value[0] === 'string' ? value[0] : null;
  }
  return typeof value === 'string' ? value : null;
}

export async function listUserSummaries(_req: Request, res: Response, next: NextFunction) {
  try {
    const summaries = await getAdminUserSummaries();
    res.json(summaries);
  } catch (error) {
    next(error);
  }
}

export async function listLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const logs = await listAdminLogs({
      type: (firstQueryValue(req.query.type) as AdminLogType | null) ?? undefined,
      userId: firstQueryValue(req.query.userId),
      limit: firstQueryValue(req.query.limit),
      cursor: firstQueryValue(req.query.cursor),
    });
    res.json(logs);
  } catch (error) {
    next(error);
  }
}
