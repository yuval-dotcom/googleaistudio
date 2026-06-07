-- Harden Supabase public schema access for the backend-owned data model.
-- The app reads and writes through the Node/Express API with Prisma, so anon/authenticated
-- Supabase API roles should not be able to query these tables directly.

DO $$
DECLARE
  table_name text;
  target_role text;
  app_tables text[] := ARRAY[
    '"User"',
    '"Asset"',
    '"Investor"',
    '"Ownership"',
    '"Unit"',
    '"Contract"',
    '"Loan"',
    '"Transaction"',
    '"BankAccount"',
    '"PotentialDeal"',
    '"AiUsage"',
    '"_prisma_migrations"'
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

      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', target_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', target_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM %I', target_role);
    END IF;
  END LOOP;
END $$;

-- Foreign-key indexes remove Supabase Advisor performance warnings and improve deletes/joins.
CREATE INDEX IF NOT EXISTS "Asset_userId_idx" ON public."Asset"("userId");
CREATE INDEX IF NOT EXISTS "Ownership_assetId_idx" ON public."Ownership"("assetId");
CREATE INDEX IF NOT EXISTS "Ownership_investorId_idx" ON public."Ownership"("investorId");
CREATE INDEX IF NOT EXISTS "Unit_assetId_idx" ON public."Unit"("assetId");
CREATE INDEX IF NOT EXISTS "Contract_unitId_idx" ON public."Contract"("unitId");
CREATE INDEX IF NOT EXISTS "Loan_assetId_idx" ON public."Loan"("assetId");
CREATE INDEX IF NOT EXISTS "Transaction_assetId_idx" ON public."Transaction"("assetId");
CREATE INDEX IF NOT EXISTS "BankAccount_assetId_idx" ON public."BankAccount"("assetId");
