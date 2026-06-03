-- InboundOrder: optional ASN, PO fields, driver info, appointment link
ALTER TABLE "inbound_orders" ALTER COLUMN "asn_id" DROP NOT NULL;

ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "purchase_order_no" VARCHAR(64);
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "customer_order_no" VARCHAR(64);
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "delivery_note_no" VARCHAR(64);
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "supplier_id" UUID;
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "driver_phone" VARCHAR(32);
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "driver_name" VARCHAR(64);
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "expected_arrival_date" DATE;
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "appointment_id" UUID;
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "notify_sent_at" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "inbound_orders_appointment_id_key" ON "inbound_orders"("appointment_id");
CREATE INDEX IF NOT EXISTS "inbound_orders_delivery_note_no_idx" ON "inbound_orders"("delivery_note_no");
CREATE INDEX IF NOT EXISTS "inbound_orders_purchase_order_no_idx" ON "inbound_orders"("purchase_order_no");

-- InboundOrderLine: QC and batch dates
ALTER TABLE "inbound_order_lines" ADD COLUMN IF NOT EXISTS "requires_qc" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "inbound_order_lines" ADD COLUMN IF NOT EXISTS "production_date" DATE;
ALTER TABLE "inbound_order_lines" ADD COLUMN IF NOT EXISTS "expiry_date" DATE;

-- Dock berths
CREATE TABLE IF NOT EXISTS "dock_berths" (
    "id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "dock_berths_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "dock_berths_warehouse_id_code_key" ON "dock_berths"("warehouse_id", "code");

-- Driver appointments
CREATE TABLE IF NOT EXISTS "driver_appointments" (
    "id" UUID NOT NULL,
    "appointment_no" VARCHAR(64) NOT NULL,
    "owner_id" UUID,
    "inbound_order_id" UUID,
    "warehouse_id" UUID NOT NULL,
    "dock_berth_id" UUID,
    "driver_name" VARCHAR(64) NOT NULL,
    "driver_phone" VARCHAR(32) NOT NULL,
    "plate_number" VARCHAR(32) NOT NULL,
    "is_hazmat" BOOLEAN NOT NULL DEFAULT false,
    "slot_date" DATE NOT NULL,
    "slot_start" VARCHAR(8) NOT NULL,
    "slot_end" VARCHAR(8) NOT NULL,
    "busy_level" VARCHAR(16),
    "busy_score" DECIMAL(5,2),
    "confirmed_busy_warning" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    "po_order_no" VARCHAR(64),
    "delivery_note_no" VARCHAR(64),
    "id_card_url" VARCHAR(512),
    "driving_license_url" VARCHAR(512),
    "vehicle_license_url" VARCHAR(512),
    "transport_permit_url" VARCHAR(512),
    "escort_cert_url" VARCHAR(512),
    "order_photo_url" VARCHAR(512),
    "vehicle_inspection_status" VARCHAR(32),
    "geo_lat" DECIMAL(10,7),
    "geo_lng" DECIMAL(10,7),
    "geo_entered_at" TIMESTAMP(3),
    "gate_approved_at" TIMESTAMP(3),
    "gate_approved_by" UUID,
    "fee_paid" BOOLEAN NOT NULL DEFAULT false,
    "fee_approved" BOOLEAN NOT NULL DEFAULT false,
    "checked_in_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "driver_appointments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "driver_appointments_appointment_no_key" ON "driver_appointments"("appointment_no");
CREATE INDEX IF NOT EXISTS "driver_appointments_warehouse_id_slot_date_idx" ON "driver_appointments"("warehouse_id", "slot_date");
CREATE INDEX IF NOT EXISTS "driver_appointments_plate_number_idx" ON "driver_appointments"("plate_number");
CREATE INDEX IF NOT EXISTS "driver_appointments_driver_phone_idx" ON "driver_appointments"("driver_phone");
CREATE INDEX IF NOT EXISTS "driver_appointments_status_idx" ON "driver_appointments"("status");

ALTER TABLE "driver_appointments" ADD CONSTRAINT "driver_appointments_warehouse_id_fkey"
    FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "driver_appointments" ADD CONSTRAINT "driver_appointments_dock_berth_id_fkey"
    FOREIGN KEY ("dock_berth_id") REFERENCES "dock_berths"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "inbound_orders" ADD CONSTRAINT "inbound_orders_appointment_id_fkey"
    FOREIGN KEY ("appointment_id") REFERENCES "driver_appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Vehicle inspection photos
CREATE TABLE IF NOT EXISTS "vehicle_inspection_photos" (
    "id" UUID NOT NULL,
    "appointment_id" UUID NOT NULL,
    "photo_type" VARCHAR(32) NOT NULL,
    "photo_url" VARCHAR(512) NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_by" UUID,
    "review_status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "review_note" TEXT,
    CONSTRAINT "vehicle_inspection_photos_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "vehicle_inspection_photos_appointment_id_idx" ON "vehicle_inspection_photos"("appointment_id");

ALTER TABLE "vehicle_inspection_photos" ADD CONSTRAINT "vehicle_inspection_photos_appointment_id_fkey"
    FOREIGN KEY ("appointment_id") REFERENCES "driver_appointments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- WMS exceptions ledger
CREATE TABLE IF NOT EXISTS "wms_exceptions" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "ref_type" VARCHAR(32) NOT NULL,
    "ref_id" UUID NOT NULL,
    "ref_no" VARCHAR(64),
    "sku_id" UUID,
    "owner_material_no" VARCHAR(64),
    "exception_type" VARCHAR(64) NOT NULL,
    "exception_qty" DECIMAL(18,6),
    "description" TEXT,
    "operator_id" UUID,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handle_status" VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    "handle_result" VARCHAR(64),
    "handle_note" TEXT,
    "approved_by" UUID,
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "wms_exceptions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "wms_exceptions_owner_id_handle_status_idx" ON "wms_exceptions"("owner_id", "handle_status");
CREATE INDEX IF NOT EXISTS "wms_exceptions_ref_type_ref_id_idx" ON "wms_exceptions"("ref_type", "ref_id");

ALTER TABLE "wms_exceptions" ADD CONSTRAINT "wms_exceptions_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- IQC inspections
CREATE TABLE IF NOT EXISTS "iqc_inspections" (
    "id" UUID NOT NULL,
    "inbound_order_id" UUID NOT NULL,
    "line_id" UUID NOT NULL,
    "sku_id" UUID NOT NULL,
    "required_qty" DECIMAL(18,6) NOT NULL,
    "sample_qty" DECIMAL(18,6),
    "result" VARCHAR(32),
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "inspected_by" UUID,
    "inspected_at" TIMESTAMP(3),
    "remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "iqc_inspections_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "iqc_inspections_inbound_order_id_idx" ON "iqc_inspections"("inbound_order_id");

ALTER TABLE "iqc_inspections" ADD CONSTRAINT "iqc_inspections_inbound_order_id_fkey"
    FOREIGN KEY ("inbound_order_id") REFERENCES "inbound_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "iqc_inspections" ADD CONSTRAINT "iqc_inspections_line_id_fkey"
    FOREIGN KEY ("line_id") REFERENCES "inbound_order_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "iqc_inspections" ADD CONSTRAINT "iqc_inspections_sku_id_fkey"
    FOREIGN KEY ("sku_id") REFERENCES "skus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Pallet labels
CREATE TABLE IF NOT EXISTS "pallet_labels" (
    "id" UUID NOT NULL,
    "inbound_order_id" UUID NOT NULL,
    "line_id" UUID NOT NULL,
    "barcode" VARCHAR(128) NOT NULL,
    "qty" DECIMAL(18,6) NOT NULL,
    "printed_at" TIMESTAMP(3),
    "printed_by" UUID,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pallet_labels_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "pallet_labels_barcode_key" ON "pallet_labels"("barcode");
CREATE INDEX IF NOT EXISTS "pallet_labels_inbound_order_id_idx" ON "pallet_labels"("inbound_order_id");

ALTER TABLE "pallet_labels" ADD CONSTRAINT "pallet_labels_inbound_order_id_fkey"
    FOREIGN KEY ("inbound_order_id") REFERENCES "inbound_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pallet_labels" ADD CONSTRAINT "pallet_labels_line_id_fkey"
    FOREIGN KEY ("line_id") REFERENCES "inbound_order_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "dock_berths" ADD CONSTRAINT "dock_berths_warehouse_id_fkey"
    FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
