-- Customer profile extension
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "short_name" VARCHAR(64);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "credit_code" VARCHAR(18);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "legal_person" VARCHAR(64);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "reg_address" VARCHAR(256);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "business_address" TEXT;
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "customer_type" VARCHAR(32);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "industry" VARCHAR(64);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "customer_status" VARCHAR(32) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "contact_info" JSONB;
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "finance_info" JSONB;
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "contract_info" JSONB;
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "business_rules" JSONB;
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "compliance_info" JSONB;
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "customer_source" VARCHAR(32);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "customer_level" VARCHAR(32);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "estimated_orders" VARCHAR(64);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "estimated_fee" VARCHAR(64);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "remark" TEXT;
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "reg_capital" VARCHAR(64);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "establish_date" VARCHAR(32);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "business_scope" TEXT;
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "reg_status" VARCHAR(32);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "api_source" VARCHAR(32);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "api_fetched_at" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "company_api_cache" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lookup_key" VARCHAR(256) NOT NULL,
    "credit_code" VARCHAR(18),
    "raw_data" JSONB NOT NULL,
    "mapped_data" JSONB NOT NULL,
    "source" VARCHAR(32) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "company_api_cache_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "company_api_cache_lookup_key_key" ON "company_api_cache"("lookup_key");
