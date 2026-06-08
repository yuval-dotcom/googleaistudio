-- Add scoped potential deals, full deal reports, and daily/monthly AI usage windows.

ALTER TABLE "AiUsage"
ADD COLUMN IF NOT EXISTS "usageKind" TEXT NOT NULL DEFAULT 'chat',
ADD COLUMN IF NOT EXISTS "periodType" TEXT NOT NULL DEFAULT 'day';

DROP INDEX IF EXISTS "AiUsage_userId_periodStart_key";
CREATE UNIQUE INDEX IF NOT EXISTS "AiUsage_userId_usageKind_periodType_periodStart_key"
ON "AiUsage"("userId", "usageKind", "periodType", "periodStart");
CREATE INDEX IF NOT EXISTS "AiUsage_userId_usageKind_periodType_idx"
ON "AiUsage"("userId", "usageKind", "periodType");

ALTER TABLE "PotentialDeal"
ADD COLUMN IF NOT EXISTS "userId" TEXT,
ADD COLUMN IF NOT EXISTS "country" TEXT DEFAULT 'IL',
ADD COLUMN IF NOT EXISTS "city" TEXT,
ADD COLUMN IF NOT EXISTS "address" TEXT,
ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'NIS',
ADD COLUMN IF NOT EXISTS "amortizationYears" INTEGER,
ADD COLUMN IF NOT EXISTS "annualDebtService" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "acquisitionCosts" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "saleCosts" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "capexReserve" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "rentGrowthRate" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "expenseGrowthRate" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "exitCapRate" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "terminalValue" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "incomeTaxRate" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "purchaseExchangeRate" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "currentExchangeRate" DOUBLE PRECISION;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'PotentialDeal_userId_fkey'
  ) THEN
    ALTER TABLE "PotentialDeal"
    ADD CONSTRAINT "PotentialDeal_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "PotentialDeal_userId_idx" ON "PotentialDeal"("userId");
CREATE INDEX IF NOT EXISTS "PotentialDeal_country_assetType_idx" ON "PotentialDeal"("country", "assetType");

CREATE TABLE IF NOT EXISTS "DealReport" (
  "id" TEXT NOT NULL,
  "dealId" TEXT NOT NULL,
  "userId" TEXT,
  "privacyMode" TEXT NOT NULL,
  "includeMarketResearch" BOOLEAN NOT NULL DEFAULT false,
  "numericMetrics" JSONB NOT NULL,
  "portfolioComparison" JSONB NOT NULL,
  "marketResearch" JSONB NOT NULL,
  "sources" JSONB NOT NULL,
  "usageQuota" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DealReport_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'DealReport_dealId_fkey'
  ) THEN
    ALTER TABLE "DealReport"
    ADD CONSTRAINT "DealReport_dealId_fkey"
    FOREIGN KEY ("dealId") REFERENCES "PotentialDeal"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'DealReport_userId_fkey'
  ) THEN
    ALTER TABLE "DealReport"
    ADD CONSTRAINT "DealReport_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "DealReport_dealId_idx" ON "DealReport"("dealId");
CREATE INDEX IF NOT EXISTS "DealReport_userId_idx" ON "DealReport"("userId");

-- Defense in depth for Supabase projects where the public schema is exposed
-- through REST/GraphQL. This app uses Prisma from the backend, so client API
-- roles should not be able to read/write these internal tables directly.
DO $$
DECLARE
  table_name text;
  target_role text;
  app_tables text[] := ARRAY[
    '"PotentialDeal"',
    '"DealReport"',
    '"AiUsage"'
  ];
BEGIN
  FOREACH table_name IN ARRAY app_tables LOOP
    IF to_regclass(format('public.%s', table_name)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%s ENABLE ROW LEVEL SECURITY', table_name);
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%s FROM PUBLIC', table_name);
    END IF;
  END LOOP;

  FOREACH target_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = target_role) THEN
      FOREACH table_name IN ARRAY app_tables LOOP
        IF to_regclass(format('public.%s', table_name)) IS NOT NULL THEN
          EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%s FROM %I', table_name, target_role);
        END IF;
      END LOOP;
    END IF;
  END LOOP;
END $$;

ALTER TABLE IF EXISTS "PotentialDeal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "DealReport" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "AiUsage" ENABLE ROW LEVEL SECURITY;
