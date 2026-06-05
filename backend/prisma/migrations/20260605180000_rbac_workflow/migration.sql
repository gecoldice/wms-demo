-- RBAC + Workflow Engine

ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "description" VARCHAR(256);
ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "client_types" TEXT[] DEFAULT ARRAY['PC']::TEXT[];

CREATE TABLE IF NOT EXISTS "permissions" (
    "id" UUID NOT NULL,
    "code" VARCHAR(128) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "module" VARCHAR(64) NOT NULL,
    "action" VARCHAR(32) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "permissions_code_key" ON "permissions"("code");
CREATE INDEX IF NOT EXISTS "permissions_module_idx" ON "permissions"("module");

CREATE TABLE IF NOT EXISTS "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

ALTER TABLE "role_permissions" DROP CONSTRAINT IF EXISTS "role_permissions_role_id_fkey";
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permissions" DROP CONSTRAINT IF EXISTS "role_permissions_permission_id_fkey";
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "role_data_scope" (
    "id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "scope_type" VARCHAR(16) NOT NULL,
    "warehouse_id" UUID,
    "owner_id" UUID,
    CONSTRAINT "role_data_scope_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "role_data_scope_role_id_idx" ON "role_data_scope"("role_id");
ALTER TABLE "role_data_scope" DROP CONSTRAINT IF EXISTS "role_data_scope_role_id_fkey";
ALTER TABLE "role_data_scope" ADD CONSTRAINT "role_data_scope_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_data_scope" DROP CONSTRAINT IF EXISTS "role_data_scope_warehouse_id_fkey";
ALTER TABLE "role_data_scope" ADD CONSTRAINT "role_data_scope_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "role_data_scope" DROP CONSTRAINT IF EXISTS "role_data_scope_owner_id_fkey";
ALTER TABLE "role_data_scope" ADD CONSTRAINT "role_data_scope_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "menus" (
    "id" UUID NOT NULL,
    "parent_id" UUID,
    "name" VARCHAR(64) NOT NULL,
    "path" VARCHAR(256),
    "permission_code" VARCHAR(128),
    "client_type" VARCHAR(16) NOT NULL DEFAULT 'PC',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "icon" VARCHAR(64),
    CONSTRAINT "menus_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "menus_parent_id_idx" ON "menus"("parent_id");
ALTER TABLE "menus" DROP CONSTRAINT IF EXISTS "menus_parent_id_fkey";
ALTER TABLE "menus" ADD CONSTRAINT "menus_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "menus"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "role_menus" (
    "role_id" UUID NOT NULL,
    "menu_id" UUID NOT NULL,
    CONSTRAINT "role_menus_pkey" PRIMARY KEY ("role_id","menu_id")
);

ALTER TABLE "role_menus" DROP CONSTRAINT IF EXISTS "role_menus_role_id_fkey";
ALTER TABLE "role_menus" ADD CONSTRAINT "role_menus_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_menus" DROP CONSTRAINT IF EXISTS "role_menus_menu_id_fkey";
ALTER TABLE "role_menus" ADD CONSTRAINT "role_menus_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "menus"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "wf_definitions" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "module" VARCHAR(64) NOT NULL,
    "description" TEXT,
    "trigger_condition" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "on_approve" JSONB,
    "on_reject" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "wf_definitions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "wf_definitions_code_key" ON "wf_definitions"("code");

CREATE TABLE IF NOT EXISTS "wf_nodes" (
    "id" UUID NOT NULL,
    "definition_id" UUID NOT NULL,
    "node_key" VARCHAR(32) NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "node_type" VARCHAR(16) NOT NULL DEFAULT 'sequential',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "assignee_rule" VARCHAR(256) NOT NULL,
    "condition" TEXT,
    "sla_hours" INTEGER,
    "on_timeout" VARCHAR(128),
    CONSTRAINT "wf_nodes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "wf_nodes_definition_id_node_key_key" ON "wf_nodes"("definition_id", "node_key");
ALTER TABLE "wf_nodes" DROP CONSTRAINT IF EXISTS "wf_nodes_definition_id_fkey";
ALTER TABLE "wf_nodes" ADD CONSTRAINT "wf_nodes_definition_id_fkey" FOREIGN KEY ("definition_id") REFERENCES "wf_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "wf_instances" (
    "id" UUID NOT NULL,
    "definition_id" UUID NOT NULL,
    "business_type" VARCHAR(64) NOT NULL,
    "business_id" UUID NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "warehouse_id" UUID,
    "creator_id" UUID,
    "context" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "wf_instances_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "wf_instances_business_type_business_id_idx" ON "wf_instances"("business_type", "business_id");
CREATE INDEX IF NOT EXISTS "wf_instances_status_idx" ON "wf_instances"("status");
ALTER TABLE "wf_instances" DROP CONSTRAINT IF EXISTS "wf_instances_definition_id_fkey";
ALTER TABLE "wf_instances" ADD CONSTRAINT "wf_instances_definition_id_fkey" FOREIGN KEY ("definition_id") REFERENCES "wf_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "wf_tasks" (
    "id" UUID NOT NULL,
    "instance_id" UUID NOT NULL,
    "node_id" UUID NOT NULL,
    "assignee_id" UUID,
    "assignee_role" VARCHAR(32),
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "comment" TEXT,
    "due_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "wf_tasks_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "wf_tasks_assignee_id_status_idx" ON "wf_tasks"("assignee_id", "status");
CREATE INDEX IF NOT EXISTS "wf_tasks_instance_id_idx" ON "wf_tasks"("instance_id");
ALTER TABLE "wf_tasks" DROP CONSTRAINT IF EXISTS "wf_tasks_instance_id_fkey";
ALTER TABLE "wf_tasks" ADD CONSTRAINT "wf_tasks_instance_id_fkey" FOREIGN KEY ("instance_id") REFERENCES "wf_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wf_tasks" DROP CONSTRAINT IF EXISTS "wf_tasks_node_id_fkey";
ALTER TABLE "wf_tasks" ADD CONSTRAINT "wf_tasks_node_id_fkey" FOREIGN KEY ("node_id") REFERENCES "wf_nodes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wf_tasks" DROP CONSTRAINT IF EXISTS "wf_tasks_assignee_id_fkey";
ALTER TABLE "wf_tasks" ADD CONSTRAINT "wf_tasks_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "wf_history" (
    "id" UUID NOT NULL,
    "instance_id" UUID NOT NULL,
    "task_id" UUID,
    "actor_id" UUID,
    "action" VARCHAR(32) NOT NULL,
    "from_status" VARCHAR(32),
    "to_status" VARCHAR(32),
    "comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "wf_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "wf_history_instance_id_idx" ON "wf_history"("instance_id");
ALTER TABLE "wf_history" DROP CONSTRAINT IF EXISTS "wf_history_instance_id_fkey";
ALTER TABLE "wf_history" ADD CONSTRAINT "wf_history_instance_id_fkey" FOREIGN KEY ("instance_id") REFERENCES "wf_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wf_history" DROP CONSTRAINT IF EXISTS "wf_history_actor_id_fkey";
ALTER TABLE "wf_history" ADD CONSTRAINT "wf_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "inv_freeze_log" (
    "id" UUID NOT NULL,
    "inventory_id" UUID,
    "owner_id" UUID,
    "warehouse_id" UUID,
    "reason" VARCHAR(128) NOT NULL,
    "source_type" VARCHAR(64) NOT NULL,
    "source_id" UUID,
    "action" VARCHAR(16) NOT NULL,
    "operator_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "inv_freeze_log_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "inv_freeze_log_inventory_id_idx" ON "inv_freeze_log"("inventory_id");
CREATE INDEX IF NOT EXISTS "inv_freeze_log_source_type_source_id_idx" ON "inv_freeze_log"("source_type", "source_id");
