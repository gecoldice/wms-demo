-- Supplier profile extension
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "short_name" VARCHAR(64);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "credit_code" VARCHAR(18);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "legal_person" VARCHAR(64);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "reg_address" VARCHAR(256);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "business_address" TEXT;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "supplier_type" VARCHAR(32);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "industry" VARCHAR(64);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "supplier_status" VARCHAR(32) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "contact_info" JSONB;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "procurement_rules" JSONB;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "finance_info" JSONB;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "compliance_info" JSONB;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "remark" TEXT;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "reg_capital" VARCHAR(64);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "establish_date" VARCHAR(32);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "business_scope" TEXT;
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "reg_status" VARCHAR(32);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "api_source" VARCHAR(32);
ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "api_fetched_at" TIMESTAMP(3);

-- Material categories
CREATE TABLE IF NOT EXISTS "material_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "parent_id" UUID,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "material_categories_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "material_categories_owner_id_code_key" ON "material_categories"("owner_id", "code");
CREATE INDEX IF NOT EXISTS "material_categories_owner_id_parent_id_idx" ON "material_categories"("owner_id", "parent_id");

ALTER TABLE "material_categories" ADD CONSTRAINT "material_categories_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_categories" ADD CONSTRAINT "material_categories_parent_id_fkey"
    FOREIGN KEY ("parent_id") REFERENCES "material_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Procurement materials
CREATE TABLE IF NOT EXISTS "procurement_materials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "category_id" UUID,
    "spec" VARCHAR(128),
    "unit" VARCHAR(32) NOT NULL,
    "stock_policy" VARCHAR(16) NOT NULL DEFAULT 'STOCKED',
    "safety_stock_qty" DECIMAL(18,6),
    "max_stock_qty" DECIMAL(18,6),
    "default_supplier_id" UUID,
    "unit_price" DECIMAL(18,4),
    "warehouse_id" UUID,
    "location_id" UUID,
    "remark" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "procurement_materials_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "procurement_materials_owner_id_code_key" ON "procurement_materials"("owner_id", "code");
CREATE INDEX IF NOT EXISTS "procurement_materials_category_id_idx" ON "procurement_materials"("category_id");

ALTER TABLE "procurement_materials" ADD CONSTRAINT "procurement_materials_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "procurement_materials" ADD CONSTRAINT "procurement_materials_category_id_fkey"
    FOREIGN KEY ("category_id") REFERENCES "material_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "procurement_materials" ADD CONSTRAINT "procurement_materials_default_supplier_id_fkey"
    FOREIGN KEY ("default_supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "procurement_materials" ADD CONSTRAINT "procurement_materials_warehouse_id_fkey"
    FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "procurement_materials" ADD CONSTRAINT "procurement_materials_location_id_fkey"
    FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Material inventory
CREATE TABLE IF NOT EXISTS "material_inventory" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "material_id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "location_id" UUID,
    "qty_on_hand" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "qty_reserved" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "material_inventory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "material_inventory_owner_id_material_id_warehouse_id_location_id_key"
    ON "material_inventory"("owner_id", "material_id", "warehouse_id", "location_id");
CREATE INDEX IF NOT EXISTS "material_inventory_material_id_idx" ON "material_inventory"("material_id");

ALTER TABLE "material_inventory" ADD CONSTRAINT "material_inventory_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_inventory" ADD CONSTRAINT "material_inventory_material_id_fkey"
    FOREIGN KEY ("material_id") REFERENCES "procurement_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_inventory" ADD CONSTRAINT "material_inventory_warehouse_id_fkey"
    FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_inventory" ADD CONSTRAINT "material_inventory_location_id_fkey"
    FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Material inventory transactions
CREATE TABLE IF NOT EXISTS "material_inventory_transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "material_id" UUID NOT NULL,
    "txn_type" VARCHAR(32) NOT NULL,
    "qty_delta" DECIMAL(18,6) NOT NULL,
    "ref_type" VARCHAR(32),
    "ref_id" UUID,
    "remark" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "material_inventory_transactions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "material_inventory_transactions_material_id_created_at_idx"
    ON "material_inventory_transactions"("material_id", "created_at");

ALTER TABLE "material_inventory_transactions" ADD CONSTRAINT "material_inventory_transactions_material_id_fkey"
    FOREIGN KEY ("material_id") REFERENCES "procurement_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Material receipts
CREATE TABLE IF NOT EXISTS "material_receipts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "receipt_no" VARCHAR(64) NOT NULL,
    "supplier_id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "received_at" TIMESTAMP(3),
    "remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "material_receipts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "material_receipts_receipt_no_key" ON "material_receipts"("receipt_no");
CREATE INDEX IF NOT EXISTS "material_receipts_supplier_id_idx" ON "material_receipts"("supplier_id");

ALTER TABLE "material_receipts" ADD CONSTRAINT "material_receipts_supplier_id_fkey"
    FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_receipts" ADD CONSTRAINT "material_receipts_warehouse_id_fkey"
    FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "material_receipt_lines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "receipt_id" UUID NOT NULL,
    "material_id" UUID NOT NULL,
    "expected_qty" DECIMAL(18,6) NOT NULL,
    "received_qty" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "unit_price" DECIMAL(18,4),
    "batch_no" VARCHAR(64),
    CONSTRAINT "material_receipt_lines_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "material_receipt_lines_receipt_id_idx" ON "material_receipt_lines"("receipt_id");

ALTER TABLE "material_receipt_lines" ADD CONSTRAINT "material_receipt_lines_receipt_id_fkey"
    FOREIGN KEY ("receipt_id") REFERENCES "material_receipts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "material_receipt_lines" ADD CONSTRAINT "material_receipt_lines_material_id_fkey"
    FOREIGN KEY ("material_id") REFERENCES "procurement_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Material approvals
CREATE TABLE IF NOT EXISTS "material_approvals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "batch_no" VARCHAR(64) NOT NULL,
    "ref_type" VARCHAR(16) NOT NULL,
    "ref_id" UUID NOT NULL,
    "applicant_id" UUID,
    "approver_id" UUID,
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMP(3),
    "comment" TEXT,
    CONSTRAINT "material_approvals_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "material_approvals_batch_no_key" ON "material_approvals"("batch_no");
CREATE INDEX IF NOT EXISTS "material_approvals_ref_type_ref_id_idx" ON "material_approvals"("ref_type", "ref_id");
CREATE INDEX IF NOT EXISTS "material_approvals_status_idx" ON "material_approvals"("status");

-- Material purchase requests
CREATE TABLE IF NOT EXISTS "material_purchase_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "request_no" VARCHAR(64) NOT NULL,
    "material_id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "shortage_qty" DECIMAL(18,6) NOT NULL,
    "ref_type" VARCHAR(16),
    "ref_id" UUID,
    "status" VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    "email_to" VARCHAR(256),
    "email_subject" VARCHAR(256),
    "email_body" TEXT,
    "emailed_at" TIMESTAMP(3),
    "expected_delivery_date" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "material_purchase_requests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "material_purchase_requests_request_no_key" ON "material_purchase_requests"("request_no");
CREATE INDEX IF NOT EXISTS "material_purchase_requests_status_idx" ON "material_purchase_requests"("status");

ALTER TABLE "material_purchase_requests" ADD CONSTRAINT "material_purchase_requests_material_id_fkey"
    FOREIGN KEY ("material_id") REFERENCES "procurement_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_purchase_requests" ADD CONSTRAINT "material_purchase_requests_supplier_id_fkey"
    FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Order material lines
CREATE TABLE IF NOT EXISTS "order_material_lines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ref_type" VARCHAR(16) NOT NULL,
    "ref_id" UUID NOT NULL,
    "material_id" UUID NOT NULL,
    "requested_qty" DECIMAL(18,6) NOT NULL,
    "fulfilled_qty" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "unit" VARCHAR(32) NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "shortage_qty" DECIMAL(18,6),
    "material_request_id" UUID,
    "approval_id" UUID,
    "remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "order_material_lines_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "order_material_lines_ref_type_ref_id_idx" ON "order_material_lines"("ref_type", "ref_id");

ALTER TABLE "order_material_lines" ADD CONSTRAINT "order_material_lines_material_id_fkey"
    FOREIGN KEY ("material_id") REFERENCES "procurement_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_material_lines" ADD CONSTRAINT "order_material_lines_material_request_id_fkey"
    FOREIGN KEY ("material_request_id") REFERENCES "material_purchase_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "order_material_lines" ADD CONSTRAINT "order_material_lines_approval_id_fkey"
    FOREIGN KEY ("approval_id") REFERENCES "material_approvals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
