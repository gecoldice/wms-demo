-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "regions" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouses" (
    "id" UUID NOT NULL,
    "region_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "address" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compartments" (
    "id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "category" VARCHAR(64),
    "billing_mode" VARCHAR(64),
    "pallet_capacity" INTEGER,
    "max_storage_tons" DECIMAL(12,3),
    "area_sqm" DECIMAL(12,2),
    "temperature_type" VARCHAR(64),
    "required_temperature" DECIMAL(5,2),
    "hazard_storage_type" VARCHAR(64),
    "storage_type" VARCHAR(64),
    "fire_risk" VARCHAR(64),
    "fire_fighting_measures" TEXT,
    "ghs_category" VARCHAR(128),
    "qualifications" JSONB,
    "manager_name" VARCHAR(64),
    "manager_phone" VARCHAR(32),
    "manager_email" VARCHAR(128),
    "operation_team" VARCHAR(128),
    "equipment" TEXT,
    "market_nature" VARCHAR(64),
    "market_position" VARCHAR(64),
    "is_yard" BOOLEAN NOT NULL DEFAULT false,
    "warehouse_area_sqm" DECIMAL(12,2),
    "yard_area_sqm" DECIMAL(12,2),
    "special_services" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compartments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zones" (
    "id" UUID NOT NULL,
    "compartment_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "zone_type" VARCHAR(32) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "locations" (
    "id" UUID NOT NULL,
    "zone_id" UUID NOT NULL,
    "compartment_id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "aisle" VARCHAR(16),
    "bay" VARCHAR(16),
    "level" VARCHAR(16),
    "max_weight_kg" DECIMAL(12,3),
    "max_volume_cbm" DECIMAL(12,3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owners" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "default_goods_status" VARCHAR(32) NOT NULL DEFAULT 'PENDING_QC',
    "billing_config" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "contact" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "contact" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dict_packaging_types" (
    "code" VARCHAR(32) NOT NULL,
    "name_cn" VARCHAR(64) NOT NULL,
    "name_en" VARCHAR(64) NOT NULL,

    CONSTRAINT "dict_packaging_types_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "dict_cargo_types" (
    "code" VARCHAR(8) NOT NULL,
    "name" VARCHAR(64) NOT NULL,

    CONSTRAINT "dict_cargo_types_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "dict_goods_status" (
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "allocatable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "dict_goods_status_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "skus" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "material_no" VARCHAR(64) NOT NULL,
    "barcode" VARCHAR(128) NOT NULL,
    "name_cn" VARCHAR(256) NOT NULL,
    "name_en" VARCHAR(256) NOT NULL,
    "spec" VARCHAR(128),
    "unit" VARCHAR(32) NOT NULL,
    "cargo_type_code" VARCHAR(8) NOT NULL,
    "packaging_type_code" VARCHAR(32),
    "batch_managed" BOOLEAN NOT NULL DEFAULT false,
    "expiry_managed" BOOLEAN NOT NULL DEFAULT false,
    "temperature_control_type" VARCHAR(64),
    "shelf_life_days" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "skus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sku_dg_attributes" (
    "sku_id" UUID NOT NULL,
    "un_no" VARCHAR(16),
    "cas_no" VARCHAR(32),
    "flash_point" VARCHAR(32),
    "pg" VARCHAR(8),
    "dg_class" VARCHAR(32),
    "owner_class" VARCHAR(32),
    "subsidiary_risk" VARCHAR(32),
    "acid_base_type" VARCHAR(32),
    "fire_risk" VARCHAR(64),
    "fire_fighting_measures" TEXT,
    "ghs_category" VARCHAR(128),
    "psn" VARCHAR(256),
    "marine_pollutant" VARCHAR(32),
    "organic_inorganic" VARCHAR(32),
    "report_threshold" DECIMAL(18,6),
    "shanghai_restrict" VARCHAR(64),
    "density" DECIMAL(18,6),
    "density_unit" VARCHAR(16),
    "concentration" VARCHAR(64),
    "tank_type" VARCHAR(64),
    "sadt_sapt" VARCHAR(64),
    "item_2828" VARCHAR(32),
    "mixing_taboo" TEXT,
    "physical_form" VARCHAR(64),
    "other_attrs" TEXT,
    "monitored_chemical" BOOLEAN NOT NULL DEFAULT false,
    "special_controlled" BOOLEAN NOT NULL DEFAULT false,
    "key_supervised" BOOLEAN NOT NULL DEFAULT false,
    "is_mixture" BOOLEAN NOT NULL DEFAULT false,
    "explosive_precursor" BOOLEAN NOT NULL DEFAULT false,
    "drug_precursor" BOOLEAN NOT NULL DEFAULT false,
    "highly_toxic" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "sku_dg_attributes_pkey" PRIMARY KEY ("sku_id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "username" VARCHAR(64) NOT NULL,
    "password_hash" VARCHAR(256) NOT NULL,
    "display_name" VARCHAR(128) NOT NULL,
    "warehouse_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(64) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role_id")
);

-- CreateTable
CREATE TABLE "owner_data_scope" (
    "user_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,

    CONSTRAINT "owner_data_scope_pkey" PRIMARY KEY ("user_id","owner_id")
);

-- CreateTable
CREATE TABLE "inventory" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "sku_id" UUID NOT NULL,
    "qty" DECIMAL(18,6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "inventory_key_hash" VARCHAR(64) NOT NULL,
    "customer_order_no" VARCHAR(64),
    "owner_material_no" VARCHAR(64) NOT NULL,
    "batch_no" VARCHAR(64),
    "name_cn" VARCHAR(256),
    "name_en" VARCHAR(256),
    "inbound_date" DATE,
    "warehouse_id" UUID,
    "zone_id" UUID,
    "cargo_category" VARCHAR(64),
    "dg_class" VARCHAR(32),
    "goods_status_code" VARCHAR(32) NOT NULL,
    "sbu" VARCHAR(32),
    "ub" VARCHAR(32),
    "purchase_order_no" VARCHAR(64),
    "factory_code" VARCHAR(64),
    "pid_no" VARCHAR(64),
    "bonded_type" VARCHAR(32),
    "pallet_slip_no" VARCHAR(64),
    "pallet_barcode" VARCHAR(128),
    "carton_no" VARCHAR(128),
    "accounting_no" VARCHAR(64),
    "expiry_date" DATE,
    "control_type" VARCHAR(32),
    "customs_declaration_no" VARCHAR(64),
    "un_no" VARCHAR(16),
    "owner_biz_type" VARCHAR(32),
    "owner_cargo_type" VARCHAR(32),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_transactions" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "inventory_id" UUID,
    "txn_type" VARCHAR(32) NOT NULL,
    "qty_delta" DECIMAL(18,6) NOT NULL,
    "qty_before" DECIMAL(18,6),
    "qty_after" DECIMAL(18,6),
    "location_id_from" UUID,
    "location_id_to" UUID,
    "ref_type" VARCHAR(32),
    "ref_id" UUID,
    "ref_line_id" UUID,
    "goods_status_before" VARCHAR(32),
    "goods_status_after" VARCHAR(32),
    "idempotency_key" VARCHAR(128),
    "operator_id" UUID,
    "remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbound_asn" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "asn_no" VARCHAR(64) NOT NULL,
    "supplier_id" UUID,
    "expected_arrival_date" DATE,
    "purchase_order_no" VARCHAR(64),
    "factory_code" VARCHAR(64),
    "status" VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inbound_asn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbound_orders" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "order_no" VARCHAR(64) NOT NULL,
    "asn_id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "locked_by" UUID,
    "locked_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inbound_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbound_order_lines" (
    "id" UUID NOT NULL,
    "inbound_order_id" UUID NOT NULL,
    "sku_id" UUID NOT NULL,
    "owner_material_no" VARCHAR(64) NOT NULL,
    "batch_no" VARCHAR(64),
    "expected_qty" DECIMAL(18,6) NOT NULL,
    "received_qty" DECIMAL(18,6) NOT NULL DEFAULT 0,

    CONSTRAINT "inbound_order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "receive_lines" (
    "id" UUID NOT NULL,
    "inbound_order_id" UUID NOT NULL,
    "line_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "qty" DECIMAL(18,6) NOT NULL,
    "goods_status_code" VARCHAR(32) NOT NULL,
    "pallet_barcode" VARCHAR(128),
    "carton_no" VARCHAR(128),
    "idempotency_key" VARCHAR(128) NOT NULL,
    "operator_id" UUID,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "receive_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "putaway_tasks" (
    "id" UUID NOT NULL,
    "inbound_order_id" UUID NOT NULL,
    "receive_line_id" UUID NOT NULL,
    "from_location_id" UUID NOT NULL,
    "to_location_id" UUID NOT NULL,
    "qty" DECIMAL(18,6) NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "confirmed_at" TIMESTAMP(3),
    "operator_id" UUID,

    CONSTRAINT "putaway_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbound_orders" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "order_no" VARCHAR(64) NOT NULL,
    "customer_id" UUID,
    "customer_order_no" VARCHAR(64),
    "warehouse_id" UUID NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "locked_by" UUID,
    "locked_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outbound_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbound_order_lines" (
    "id" UUID NOT NULL,
    "outbound_order_id" UUID NOT NULL,
    "sku_id" UUID NOT NULL,
    "owner_material_no" VARCHAR(64) NOT NULL,
    "batch_no" VARCHAR(64),
    "ordered_qty" DECIMAL(18,6) NOT NULL,
    "allocated_qty" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "picked_qty" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "verified_qty" DECIMAL(18,6) NOT NULL DEFAULT 0,

    CONSTRAINT "outbound_order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pick_tasks" (
    "id" UUID NOT NULL,
    "outbound_order_id" UUID NOT NULL,
    "line_id" UUID NOT NULL,
    "inventory_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "qty" DECIMAL(18,6) NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "idempotency_key" VARCHAR(128),
    "picked_at" TIMESTAMP(3),
    "operator_id" UUID,

    CONSTRAINT "pick_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verify_records" (
    "id" UUID NOT NULL,
    "outbound_order_id" UUID NOT NULL,
    "pick_task_id" UUID NOT NULL,
    "verified_qty" DECIMAL(18,6) NOT NULL,
    "idempotency_key" VARCHAR(128),
    "operator_id" UUID,
    "verified_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verify_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stocktakes" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "stocktake_no" VARCHAR(64) NOT NULL,
    "type" VARCHAR(32) NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "freeze_allocation" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stocktakes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stocktake_lines" (
    "id" UUID NOT NULL,
    "stocktake_id" UUID NOT NULL,
    "inventory_id" UUID,
    "location_id" UUID,
    "system_qty" DECIMAL(18,6) NOT NULL,
    "counted_qty" DECIMAL(18,6),
    "is_locked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "stocktake_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_adjustments" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "stocktake_id" UUID,
    "reason_code" VARCHAR(32) NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "approved_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operation_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "action" VARCHAR(64) NOT NULL,
    "entity_type" VARCHAR(64) NOT NULL,
    "entity_id" UUID,
    "payload" JSONB,
    "ip" VARCHAR(64),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "operation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing_snapshots" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "compartment_id" UUID NOT NULL,
    "snapshot_date" DATE NOT NULL,
    "pallet_days" DECIMAL(18,6),
    "area_sqm_days" DECIMAL(18,6),
    "ton_days" DECIMAL(18,6),
    "ref_doc" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "regions_code_key" ON "regions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_region_id_code_key" ON "warehouses"("region_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "compartments_warehouse_id_code_key" ON "compartments"("warehouse_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "zones_compartment_id_code_key" ON "zones"("compartment_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "locations_code_key" ON "locations"("code");

-- CreateIndex
CREATE INDEX "locations_zone_id_idx" ON "locations"("zone_id");

-- CreateIndex
CREATE INDEX "locations_compartment_id_idx" ON "locations"("compartment_id");

-- CreateIndex
CREATE UNIQUE INDEX "owners_code_key" ON "owners"("code");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_owner_id_code_key" ON "suppliers"("owner_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "customers_owner_id_code_key" ON "customers"("owner_id", "code");

-- CreateIndex
CREATE INDEX "skus_owner_id_barcode_idx" ON "skus"("owner_id", "barcode");

-- CreateIndex
CREATE UNIQUE INDEX "skus_owner_id_material_no_key" ON "skus"("owner_id", "material_no");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_inventory_key_hash_key" ON "inventory"("inventory_key_hash");

-- CreateIndex
CREATE INDEX "inventory_owner_id_location_id_idx" ON "inventory"("owner_id", "location_id");

-- CreateIndex
CREATE INDEX "inventory_owner_id_owner_material_no_batch_no_idx" ON "inventory"("owner_id", "owner_material_no", "batch_no");

-- CreateIndex
CREATE INDEX "inventory_owner_id_goods_status_code_idx" ON "inventory"("owner_id", "goods_status_code");

-- CreateIndex
CREATE INDEX "inventory_owner_id_customer_order_no_idx" ON "inventory"("owner_id", "customer_order_no");

-- CreateIndex
CREATE INDEX "inventory_location_id_idx" ON "inventory"("location_id");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_transactions_idempotency_key_key" ON "inventory_transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "inventory_transactions_owner_id_created_at_idx" ON "inventory_transactions"("owner_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "inventory_transactions_ref_type_ref_id_idx" ON "inventory_transactions"("ref_type", "ref_id");

-- CreateIndex
CREATE UNIQUE INDEX "inbound_asn_asn_no_key" ON "inbound_asn"("asn_no");

-- CreateIndex
CREATE INDEX "inbound_asn_owner_id_idx" ON "inbound_asn"("owner_id");

-- CreateIndex
CREATE UNIQUE INDEX "inbound_orders_order_no_key" ON "inbound_orders"("order_no");

-- CreateIndex
CREATE INDEX "inbound_orders_owner_id_status_idx" ON "inbound_orders"("owner_id", "status");

-- CreateIndex
CREATE INDEX "inbound_order_lines_inbound_order_id_idx" ON "inbound_order_lines"("inbound_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "receive_lines_idempotency_key_key" ON "receive_lines"("idempotency_key");

-- CreateIndex
CREATE INDEX "receive_lines_inbound_order_id_idx" ON "receive_lines"("inbound_order_id");

-- CreateIndex
CREATE INDEX "putaway_tasks_inbound_order_id_idx" ON "putaway_tasks"("inbound_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "outbound_orders_order_no_key" ON "outbound_orders"("order_no");

-- CreateIndex
CREATE INDEX "outbound_orders_owner_id_status_idx" ON "outbound_orders"("owner_id", "status");

-- CreateIndex
CREATE INDEX "outbound_order_lines_outbound_order_id_idx" ON "outbound_order_lines"("outbound_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "pick_tasks_idempotency_key_key" ON "pick_tasks"("idempotency_key");

-- CreateIndex
CREATE INDEX "pick_tasks_outbound_order_id_idx" ON "pick_tasks"("outbound_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "verify_records_idempotency_key_key" ON "verify_records"("idempotency_key");

-- CreateIndex
CREATE INDEX "verify_records_outbound_order_id_idx" ON "verify_records"("outbound_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "stocktakes_stocktake_no_key" ON "stocktakes"("stocktake_no");

-- CreateIndex
CREATE INDEX "stocktakes_owner_id_idx" ON "stocktakes"("owner_id");

-- CreateIndex
CREATE INDEX "stocktake_lines_stocktake_id_idx" ON "stocktake_lines"("stocktake_id");

-- CreateIndex
CREATE INDEX "inventory_adjustments_owner_id_idx" ON "inventory_adjustments"("owner_id");

-- CreateIndex
CREATE INDEX "operation_logs_entity_type_entity_id_idx" ON "operation_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "operation_logs_created_at_idx" ON "operation_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "billing_snapshots_owner_id_snapshot_date_idx" ON "billing_snapshots"("owner_id", "snapshot_date");

-- AddForeignKey
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compartments" ADD CONSTRAINT "compartments_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zones" ADD CONSTRAINT "zones_compartment_id_fkey" FOREIGN KEY ("compartment_id") REFERENCES "compartments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "locations" ADD CONSTRAINT "locations_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "locations" ADD CONSTRAINT "locations_compartment_id_fkey" FOREIGN KEY ("compartment_id") REFERENCES "compartments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skus" ADD CONSTRAINT "skus_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skus" ADD CONSTRAINT "skus_cargo_type_code_fkey" FOREIGN KEY ("cargo_type_code") REFERENCES "dict_cargo_types"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skus" ADD CONSTRAINT "skus_packaging_type_code_fkey" FOREIGN KEY ("packaging_type_code") REFERENCES "dict_packaging_types"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sku_dg_attributes" ADD CONSTRAINT "sku_dg_attributes_sku_id_fkey" FOREIGN KEY ("sku_id") REFERENCES "skus"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_data_scope" ADD CONSTRAINT "owner_data_scope_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_data_scope" ADD CONSTRAINT "owner_data_scope_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_sku_id_fkey" FOREIGN KEY ("sku_id") REFERENCES "skus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_goods_status_code_fkey" FOREIGN KEY ("goods_status_code") REFERENCES "dict_goods_status"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transactions" ADD CONSTRAINT "inventory_transactions_inventory_id_fkey" FOREIGN KEY ("inventory_id") REFERENCES "inventory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbound_asn" ADD CONSTRAINT "inbound_asn_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbound_orders" ADD CONSTRAINT "inbound_orders_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbound_orders" ADD CONSTRAINT "inbound_orders_asn_id_fkey" FOREIGN KEY ("asn_id") REFERENCES "inbound_asn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbound_order_lines" ADD CONSTRAINT "inbound_order_lines_inbound_order_id_fkey" FOREIGN KEY ("inbound_order_id") REFERENCES "inbound_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbound_order_lines" ADD CONSTRAINT "inbound_order_lines_sku_id_fkey" FOREIGN KEY ("sku_id") REFERENCES "skus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receive_lines" ADD CONSTRAINT "receive_lines_inbound_order_id_fkey" FOREIGN KEY ("inbound_order_id") REFERENCES "inbound_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receive_lines" ADD CONSTRAINT "receive_lines_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "inbound_order_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "putaway_tasks" ADD CONSTRAINT "putaway_tasks_inbound_order_id_fkey" FOREIGN KEY ("inbound_order_id") REFERENCES "inbound_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "putaway_tasks" ADD CONSTRAINT "putaway_tasks_receive_line_id_fkey" FOREIGN KEY ("receive_line_id") REFERENCES "receive_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outbound_orders" ADD CONSTRAINT "outbound_orders_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outbound_orders" ADD CONSTRAINT "outbound_orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outbound_order_lines" ADD CONSTRAINT "outbound_order_lines_outbound_order_id_fkey" FOREIGN KEY ("outbound_order_id") REFERENCES "outbound_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outbound_order_lines" ADD CONSTRAINT "outbound_order_lines_sku_id_fkey" FOREIGN KEY ("sku_id") REFERENCES "skus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pick_tasks" ADD CONSTRAINT "pick_tasks_outbound_order_id_fkey" FOREIGN KEY ("outbound_order_id") REFERENCES "outbound_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pick_tasks" ADD CONSTRAINT "pick_tasks_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "outbound_order_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pick_tasks" ADD CONSTRAINT "pick_tasks_inventory_id_fkey" FOREIGN KEY ("inventory_id") REFERENCES "inventory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verify_records" ADD CONSTRAINT "verify_records_outbound_order_id_fkey" FOREIGN KEY ("outbound_order_id") REFERENCES "outbound_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verify_records" ADD CONSTRAINT "verify_records_pick_task_id_fkey" FOREIGN KEY ("pick_task_id") REFERENCES "pick_tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stocktake_lines" ADD CONSTRAINT "stocktake_lines_stocktake_id_fkey" FOREIGN KEY ("stocktake_id") REFERENCES "stocktakes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_adjustments" ADD CONSTRAINT "inventory_adjustments_stocktake_id_fkey" FOREIGN KEY ("stocktake_id") REFERENCES "stocktakes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_logs" ADD CONSTRAINT "operation_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

