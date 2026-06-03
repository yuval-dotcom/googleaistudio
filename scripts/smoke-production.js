#!/usr/bin/env node
const baseUrl = (process.argv[2] || process.env.PRODUCTION_URL || '').replace(/\/+$/, '');

if (!baseUrl) {
  console.error('Usage: npm run smoke:prod -- https://your-app.vercel.app');
  process.exit(1);
}

async function getJson(path) {
  const response = await fetch(`${baseUrl}${path}`);
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`${path} did not return JSON. Status: ${response.status}. Body: ${text.slice(0, 160)}`);
  }
  if (!response.ok) {
    throw new Error(`${path} failed with ${response.status}: ${JSON.stringify(body)}`);
  }
  return body;
}

try {
  const api = await getJson('/api');
  const health = await getJson('/api/health');

  const requiredGroups = ['auth', 'assets', 'upload', 'alerts'];
  const missingGroups = requiredGroups.filter((group) => !api.endpoints?.[group]);
  if (missingGroups.length > 0) {
    throw new Error(`Missing endpoint groups from /api: ${missingGroups.join(', ')}`);
  }

  console.log(`Smoke test target: ${baseUrl}`);
  console.log(`API message: ${api.message}`);
  console.log(`Health status: ${health.status}`);
  console.log(`Ready for production: ${health.readyForProduction ? 'yes' : 'no'}`);

  if (!health.readyForProduction) {
    console.log('Production readiness is false. Open /api/health/details while authenticated for diagnostics.');
    process.exit(1);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
