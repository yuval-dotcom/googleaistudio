#!/usr/bin/env node
import 'dotenv/config';
import { getProductionReadiness, productionEnvGroups } from '../server/config/productionReadiness.js';

function maskConnection(value) {
  if (!value) return '';
  return String(value)
    .replace(/\/\/([^:@]+):([^@]+)@/, '//***:***@')
    .replace(/((?:apikey|password|token|secret)=)[^&]+/gi, '$1***');
}

function printList(title, values) {
  if (values.length === 0) return;
  console.log(`${title}:`);
  values.forEach((value) => console.log(`  - ${value}`));
}

const readiness = getProductionReadiness();
const warnings = [];

if (process.env.DATABASE_URL && !/:6543\b|pooler|pgbouncer=true/i.test(process.env.DATABASE_URL)) {
  warnings.push('DATABASE_URL does not look like the Supabase pooled/runtime URL (usually port 6543).');
}

if (process.env.DIRECT_URL && !/:5432\b|db\./i.test(process.env.DIRECT_URL)) {
  warnings.push('DIRECT_URL does not look like the Supabase direct migration URL (usually port 5432).');
}

if (process.env.SUPABASE_URL && !/^https:\/\/[^/]+\.supabase\.co\/?$/i.test(process.env.SUPABASE_URL)) {
  warnings.push('SUPABASE_URL should look like https://<project-ref>.supabase.co.');
}

console.log(`Production readiness: ${readiness.status}`);
console.log(`Ready for production: ${readiness.readyForProduction ? 'yes' : 'no'}`);
console.log('');
console.log('Expected variables:');
console.log(`  Required: ${productionEnvGroups.required.join(', ')}`);
console.log(`  Storage:  ${productionEnvGroups.storage.join(', ')}`);
console.log(`  Optional: ${productionEnvGroups.optional.join(', ')}`);
console.log('');

printList('Missing required', readiness.missingRequired);
printList('Missing storage', readiness.missingStorage);
printList('Optional not set', readiness.missingOptional);
printList('Warnings', warnings);

if (process.env.DATABASE_URL || process.env.DIRECT_URL) {
  console.log('');
  console.log('Connection sanity check:');
  if (process.env.DATABASE_URL) console.log(`  DATABASE_URL: ${maskConnection(process.env.DATABASE_URL)}`);
  if (process.env.DIRECT_URL) console.log(`  DIRECT_URL:   ${maskConnection(process.env.DIRECT_URL)}`);
}

if (!readiness.readyForProduction || warnings.length > 0) {
  process.exitCode = 1;
}
