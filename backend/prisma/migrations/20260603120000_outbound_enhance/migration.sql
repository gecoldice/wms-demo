-- OutboundOrder: driver info, appointment link, customer order index
ALTER TABLE "outbound_orders" ADD COLUMN IF NOT EXISTS "driver_phone" VARCHAR(32);
ALTER TABLE "outbound_orders" ADD COLUMN IF NOT EXISTS "driver_name" VARCHAR(64);
ALTER TABLE "outbound_orders" ADD COLUMN IF NOT EXISTS "appointment_id" UUID;
ALTER TABLE "outbound_orders" ADD COLUMN IF NOT EXISTS "notify_sent_at" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "outbound_orders_appointment_id_key" ON "outbound_orders"("appointment_id");
CREATE INDEX IF NOT EXISTS "outbound_orders_customer_order_no_idx" ON "outbound_orders"("customer_order_no");

ALTER TABLE "outbound_orders" ADD CONSTRAINT "outbound_orders_appointment_id_fkey"
    FOREIGN KEY ("appointment_id") REFERENCES "driver_appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- DriverAppointment: optional outbound order link
ALTER TABLE "driver_appointments" ADD COLUMN IF NOT EXISTS "outbound_order_id" UUID;

CREATE UNIQUE INDEX IF NOT EXISTS "driver_appointments_outbound_order_id_key" ON "driver_appointments"("outbound_order_id");

ALTER TABLE "driver_appointments" ADD CONSTRAINT "driver_appointments_outbound_order_id_fkey"
    FOREIGN KEY ("outbound_order_id") REFERENCES "outbound_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
