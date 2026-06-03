import type { NextFunction, Request, Response } from 'express';
import { GeocodeTimeoutError, geocodeQuery } from '../services/geocodeService.js';

export async function geocodeAddress(req: Request, res: Response, _next: NextFunction) {
  const query = String(req.body?.query || '');
  if (!query.trim()) {
    res.status(400).json({ error: 'query is required' });
    return;
  }

  try {
    const result = await geocodeQuery(query);
    if (!result) {
      res.status(404).json({ error: 'Address not found' });
      return;
    }

    res.json(result);
  } catch (error) {
    if (error instanceof GeocodeTimeoutError) {
      console.error('Geocode provider timeout', { code: error.code, error });
      res.status(504).json({ error: 'Geocode provider timeout' });
      return;
    }
    console.error('Geocode request failed', {
      code: error instanceof Error && 'code' in error ? error.code : undefined,
      error,
    });
    res.status(502).json({ error: 'Geocode request failed' });
  }
}
