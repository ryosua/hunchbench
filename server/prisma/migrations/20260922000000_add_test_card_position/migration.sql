-- AlterTable
ALTER TABLE "TestCard" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

-- Backfill existing rows with an incremental position per status based on creation time.
WITH ordered AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (PARTITION BY "status" ORDER BY "createdAt") - 1 AS "rowPosition"
  FROM "TestCard"
)
UPDATE "TestCard"
SET "position" = ordered."rowPosition"
FROM ordered
WHERE "TestCard"."id" = ordered."id";

-- CreateIndex
CREATE INDEX "TestCard_status_position_idx" ON "TestCard"("status", "position");
