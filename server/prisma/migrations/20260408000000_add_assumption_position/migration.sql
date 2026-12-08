-- AlterTable
ALTER TABLE "Assumption" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

-- Backfill existing rows with an incremental position per canvas section based on createdAt.
WITH ordered AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (PARTITION BY "canvasSectionId" ORDER BY "createdAt") - 1 AS "rowPosition"
  FROM "Assumption"
)
UPDATE "Assumption"
SET "position" = ordered."rowPosition"
FROM ordered
WHERE "Assumption"."id" = ordered."id";

-- CreateIndex
CREATE INDEX "Assumption_canvasSectionId_position_idx" ON "Assumption"("canvasSectionId", "position");
