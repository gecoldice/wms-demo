-- CreateTable
CREATE TABLE "master_config_entries" (
    "key" VARCHAR(128) NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "master_config_entries_pkey" PRIMARY KEY ("key")
);
