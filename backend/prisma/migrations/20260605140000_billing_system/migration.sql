-- Billing system tables

CREATE TABLE "billing_fee_catalog" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "category" VARCHAR(64) NOT NULL,
    "billing_unit" VARCHAR(64) NOT NULL,
    "service_item" VARCHAR(128),
    "trigger_event" VARCHAR(64),
    "data_source" VARCHAR(64),
    "formula_type" VARCHAR(32) NOT NULL DEFAULT 'UNIT_TIMES_QTY',
    "is_chemical_only" BOOLEAN NOT NULL DEFAULT false,
    "default_cost" DECIMAL(18,6),
    "default_quote" DECIMAL(18,6),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "billing_fee_catalog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "billing_fee_catalog_code_key" ON "billing_fee_catalog"("code");
CREATE INDEX "billing_fee_catalog_category_idx" ON "billing_fee_catalog"("category");

CREATE TABLE "service_cost_prices" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "fee_code" VARCHAR(32),
    "fee_name" VARCHAR(128) NOT NULL,
    "category" VARCHAR(64) NOT NULL,
    "billing_unit" VARCHAR(64) NOT NULL,
    "service_item" VARCHAR(128),
    "cargo_class" VARCHAR(32) NOT NULL DEFAULT '普货',
    "unit_price" DECIMAL(18,6) NOT NULL,
    "price_min" DECIMAL(18,6),
    "price_max" DECIMAL(18,6),
    "temp_coeff" DECIMAL(8,4) NOT NULL DEFAULT 1,
    "effective_from" DATE,
    "effective_to" DATE,
    "remark" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_cost_prices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "service_cost_prices_code_key" ON "service_cost_prices"("code");
CREATE INDEX "service_cost_prices_fee_name_billing_unit_cargo_class_idx" ON "service_cost_prices"("fee_name", "billing_unit", "cargo_class");

CREATE TABLE "customer_service_quotes" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "customer_id" UUID NOT NULL,
    "fee_code" VARCHAR(32),
    "fee_name" VARCHAR(128) NOT NULL,
    "category" VARCHAR(64) NOT NULL,
    "billing_unit" VARCHAR(64) NOT NULL,
    "service_item" VARCHAR(128),
    "cargo_class" VARCHAR(32) NOT NULL DEFAULT '普货',
    "unit_price" DECIMAL(18,6) NOT NULL,
    "temp_coeff" DECIMAL(8,4) NOT NULL DEFAULT 1,
    "effective_from" DATE,
    "effective_to" DATE,
    "remark" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_service_quotes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "customer_service_quotes_code_key" ON "customer_service_quotes"("code");
CREATE INDEX "customer_service_quotes_customer_id_idx" ON "customer_service_quotes"("customer_id");
CREATE INDEX "customer_service_quotes_fee_name_billing_unit_cargo_class_idx" ON "customer_service_quotes"("fee_name", "billing_unit", "cargo_class");

ALTER TABLE "customer_service_quotes" ADD CONSTRAINT "customer_service_quotes_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "billing_statements" (
    "id" UUID NOT NULL,
    "statement_no" VARCHAR(64) NOT NULL,
    "owner_id" UUID NOT NULL,
    "customer_id" UUID,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "period_start" DATE,
    "period_end" DATE,
    "billing_mode" VARCHAR(16) DEFAULT 'T+0',
    "total_amount" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "total_cost" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "order_count" INTEGER NOT NULL DEFAULT 0,
    "calculated_at" TIMESTAMP(3),
    "confirmed_at" TIMESTAMP(3),
    "remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "billing_statements_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "billing_statements_statement_no_key" ON "billing_statements"("statement_no");
CREATE INDEX "billing_statements_owner_id_status_idx" ON "billing_statements"("owner_id", "status");
CREATE INDEX "billing_statements_customer_id_idx" ON "billing_statements"("customer_id");

CREATE TABLE "billing_statement_orders" (
    "id" UUID NOT NULL,
    "statement_id" UUID NOT NULL,
    "order_type" VARCHAR(16) NOT NULL,
    "order_id" UUID NOT NULL,
    "order_no" VARCHAR(64) NOT NULL,
    "order_status" VARCHAR(32),
    "cargo_class" VARCHAR(32),
    "temp_zone" VARCHAR(32),
    "elements" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_statement_orders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "billing_statement_orders_statement_id_order_type_order_id_key" ON "billing_statement_orders"("statement_id", "order_type", "order_id");
CREATE INDEX "billing_statement_orders_order_no_idx" ON "billing_statement_orders"("order_no");

ALTER TABLE "billing_statement_orders" ADD CONSTRAINT "billing_statement_orders_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "billing_statements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "billing_statement_lines" (
    "id" UUID NOT NULL,
    "statement_id" UUID NOT NULL,
    "order_binding_id" UUID,
    "fee_name" VARCHAR(128) NOT NULL,
    "category" VARCHAR(64),
    "billing_unit" VARCHAR(64) NOT NULL,
    "cargo_class" VARCHAR(32),
    "quantity" DECIMAL(18,6) NOT NULL,
    "unit_price" DECIMAL(18,6) NOT NULL,
    "cost_unit_price" DECIMAL(18,6),
    "temp_coeff" DECIMAL(8,4) NOT NULL DEFAULT 1,
    "amount" DECIMAL(18,6) NOT NULL,
    "cost_amount" DECIMAL(18,6),
    "formula" VARCHAR(256),
    "elements" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_statement_lines_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "billing_statement_lines_statement_id_idx" ON "billing_statement_lines"("statement_id");

ALTER TABLE "billing_statement_lines" ADD CONSTRAINT "billing_statement_lines_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "billing_statements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "billing_statement_lines" ADD CONSTRAINT "billing_statement_lines_order_binding_id_fkey" FOREIGN KEY ("order_binding_id") REFERENCES "billing_statement_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
