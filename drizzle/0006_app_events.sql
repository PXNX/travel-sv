-- Telemetry for the admin view: notable requests, errors and upstream
-- failures. Rows are pruned by retention from the admin page, so the table
-- stays small; indexes match the aggregate queries it runs.
CREATE TABLE IF NOT EXISTS "app_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"status" integer,
	"duration_ms" integer,
	"path" text,
	"request_id" text,
	"meta" text,
	"created_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_app_events_created_at" ON "app_events"("created_at");
CREATE INDEX IF NOT EXISTS "idx_app_events_kind_created_at" ON "app_events"("kind", "created_at");
CREATE INDEX IF NOT EXISTS "idx_app_events_name_created_at" ON "app_events"("name", "created_at");
