-- Performance indexes for the hot lookups.
--
-- Segments are looked up by their stop pair on every segment computation.
-- Drop duplicate pair rows first (keep the newest) so the unique index applies;
-- the app upserts by pair, so duplicates are stale copies, not distinct data.
DELETE FROM "segments" a
USING "segments" b
WHERE a.id > b.id
	AND a.from_stop_id = b.from_stop_id
	AND a.to_stop_id = b.to_stop_id;
CREATE UNIQUE INDEX IF NOT EXISTS "idx_segments_stop_pair" ON "segments"("from_stop_id", "to_stop_id");

-- Stops are always read per journey, ordered by position.
CREATE INDEX IF NOT EXISTS "idx_stops_journey_order" ON "stops"("journey_id", "order_index");

-- Registers filter by owner + completion state and sort by date.
CREATE INDEX IF NOT EXISTS "idx_journeys_owner_completed_created" ON "journeys"("owner_id", "is_completed", "created_at");
CREATE INDEX IF NOT EXISTS "idx_journeys_owner_completed_updated" ON "journeys"("owner_id", "is_completed", "updated_at");

-- Share links are looked up by token; a partial unique index covers that and
-- replaces the plain one.
DROP INDEX IF EXISTS "idx_journeys_share_token";
CREATE UNIQUE INDEX IF NOT EXISTS "idx_journeys_share_token_unique" ON "journeys"("share_token") WHERE "share_token" IS NOT NULL;
