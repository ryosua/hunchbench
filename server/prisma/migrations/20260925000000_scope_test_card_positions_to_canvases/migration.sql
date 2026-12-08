WITH ordered AS (
  SELECT
    "TestCard"."id",
    ROW_NUMBER() OVER (
      PARTITION BY "TestCard"."status", "CanvasSection"."canvasId"
      ORDER BY "TestCard"."position", "TestCard"."createdAt"
    ) - 1 AS "rowPosition"
  FROM "TestCard"
  JOIN "Assumption" ON "Assumption"."id" = "TestCard"."assumptionId"
  JOIN "CanvasSection" ON "CanvasSection"."id" = "Assumption"."canvasSectionId"
)
UPDATE "TestCard"
SET "position" = ordered."rowPosition"
FROM ordered
WHERE "TestCard"."id" = ordered."id";
