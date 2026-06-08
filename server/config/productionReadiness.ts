const REQUIRED_ENV = ['DATABASE_URL', 'DIRECT_URL', 'JWT_SECRET'] as const;
const STORAGE_ENV = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_STORAGE_BUCKET'] as const;
const OPTIONAL_ENV = [
  'GEMINI_API_KEY',
  'AI_DAILY_LIMIT',
  'AI_CHAT_DAILY_LIMIT',
  'AI_CHAT_MONTHLY_LIMIT',
  'AI_REPORT_DAILY_LIMIT',
  'AI_REPORT_MONTHLY_LIMIT',
  'ADMIN_EMAILS',
] as const;

type EnvMap = NodeJS.ProcessEnv | Record<string, string | undefined>;

function hasUsableValue(value: unknown) {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  return Boolean(trimmed) && !/^(?:change-me|replace-me|your-)/i.test(trimmed) && !/[<>]/.test(trimmed);
}

function getMissing(keys: readonly string[], env: EnvMap) {
  return keys.filter((key) => !hasUsableValue(env[key]));
}

function getOptionalAiDailyLimit(env: EnvMap) {
  const raw = hasUsableValue(env.AI_CHAT_DAILY_LIMIT) ? env.AI_CHAT_DAILY_LIMIT : env.AI_DAILY_LIMIT;
  if (!hasUsableValue(raw)) return 20;
  const parsed = Number.parseInt(String(raw), 10);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 20;
}

export function getProductionReadiness(env: EnvMap = process.env) {
  const missingRequired = getMissing(REQUIRED_ENV, env);
  const missingStorage = getMissing(STORAGE_ENV, env);
  const weakJwtSecret =
    !hasUsableValue(env.JWT_SECRET) ||
    env.JWT_SECRET === 'dev-secret-change-in-production' ||
    String(env.JWT_SECRET).length < 32;

  const checks = {
    database: {
      configured: !missingRequired.includes('DATABASE_URL') && !missingRequired.includes('DIRECT_URL'),
      runtimeUrl: hasUsableValue(env.DATABASE_URL),
      directUrl: hasUsableValue(env.DIRECT_URL),
    },
    auth: {
      configured: hasUsableValue(env.JWT_SECRET),
      strongSecret: !weakJwtSecret,
      adminEmailsConfigured: hasUsableValue(env.ADMIN_EMAILS),
    },
    storage: {
      configured: missingStorage.length === 0,
      bucket: hasUsableValue(env.SUPABASE_STORAGE_BUCKET) ? env.SUPABASE_STORAGE_BUCKET : null,
    },
    ai: {
      configured: hasUsableValue(env.GEMINI_API_KEY),
      optional: true,
      dailyLimit: getOptionalAiDailyLimit(env),
      chatMonthlyLimit: hasUsableValue(env.AI_CHAT_MONTHLY_LIMIT) ? Number.parseInt(String(env.AI_CHAT_MONTHLY_LIMIT), 10) : 300,
      reportDailyLimit: hasUsableValue(env.AI_REPORT_DAILY_LIMIT) ? Number.parseInt(String(env.AI_REPORT_DAILY_LIMIT), 10) : 5,
      reportMonthlyLimit: hasUsableValue(env.AI_REPORT_MONTHLY_LIMIT) ? Number.parseInt(String(env.AI_REPORT_MONTHLY_LIMIT), 10) : 50,
    },
  };

  const missingForProduction = [
    ...missingRequired,
    ...(weakJwtSecret && !missingRequired.includes('JWT_SECRET') ? ['JWT_SECRET_STRONG_VALUE'] : []),
    ...missingStorage,
  ];

  return {
    status: missingForProduction.length === 0 ? 'ready' : 'needs_configuration',
    readyForProduction: missingForProduction.length === 0,
    runtime: {
      nodeEnv: env.NODE_ENV || 'development',
      vercel: Boolean(env.VERCEL),
    },
    checks,
    missingRequired,
    missingStorage,
    missingOptional: getMissing(OPTIONAL_ENV, env),
    missingForProduction,
  };
}

export const productionEnvGroups = {
  required: REQUIRED_ENV,
  storage: STORAGE_ENV,
  optional: OPTIONAL_ENV,
};
