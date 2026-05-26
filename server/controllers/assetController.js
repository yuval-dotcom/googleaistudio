import * as assetService from '../services/assetService.js';
import * as financeService from '../services/financeService.js';

export async function list(req, res) {
  try {
    const assets = await assetService.getAllAssets(req.userId);
    res.json(assets);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function getOne(req, res) {
  try {
    const asset = await assetService.getAssetById(req.params.id, req.userId);
    if (!asset) return res.status(404).json({ error: 'Asset not found' });
    res.json(asset);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function projection(req, res) {
  try {
    const years = Math.min(Number(req.query.years) || 5, 20);
    const data = await financeService.getProjection(req.params.id, req.userId, years);
    if (!data) return res.status(404).json({ error: 'Asset not found' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function ownershipIncome(req, res) {
  try {
    const data = await financeService.getOwnershipIncome(req.params.id, req.userId);
    if (!data) return res.status(404).json({ error: 'Asset not found' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function create(req, res) {
  try {
    const {
      name,
      type,
      country,
      city,
      address,
      currency,
      purchaseYear,
      purchasePrice,
      purchasePriceNIS,
      purchaseExchangeRate,
      currentValue,
    } = req.body || {};
    if (!name || !type) return res.status(400).json({ error: 'name and type are required' });
    const asset = await assetService.createAsset(
      {
        name,
        type,
        country,
        city,
        address,
        currency,
        purchaseYear,
        purchasePrice,
        purchasePriceNIS,
        purchaseExchangeRate,
        currentValue,
      },
      req.userId
    );
    res.status(201).json(asset);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function update(req, res) {
  try {
    const asset = await assetService.getAssetById(req.params.id, req.userId);
    if (!asset) return res.status(404).json({ error: 'Asset not found' });
    const updated = await assetService.updateAsset(req.params.id, req.body || {}, req.userId);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function remove(req, res) {
  try {
    const asset = await assetService.getAssetById(req.params.id, req.userId);
    if (!asset) return res.status(404).json({ error: 'Asset not found' });
    await assetService.deleteAsset(req.params.id, req.userId);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
}
