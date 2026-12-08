-- CreateTable
CREATE TABLE "Idea" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Idea_pkey" PRIMARY KEY ("id")
);

-- Every existing canvas becomes an idea with the same id, so existing links keep working
INSERT INTO "Idea" ("id", "name", "description", "isDefault", "createdAt", "updatedAt")
SELECT "id", "name", "description", "isDefault", "createdAt", "updatedAt" FROM "Canvas";

-- AlterTable
ALTER TABLE "Canvas" ADD COLUMN "ideaId" TEXT;
UPDATE "Canvas" SET "ideaId" = "id";
ALTER TABLE "Canvas" ALTER COLUMN "ideaId" SET NOT NULL;
ALTER TABLE "Canvas" DROP COLUMN "description",
DROP COLUMN "isDefault",
DROP COLUMN "name";

-- CreateIndex
CREATE UNIQUE INDEX "Canvas_ideaId_key" ON "Canvas"("ideaId");

-- AddForeignKey
ALTER TABLE "Canvas" ADD CONSTRAINT "Canvas_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "Idea"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Dashboards and data sources move from the canvas to its idea
ALTER TABLE "Dashboard" DROP CONSTRAINT "Dashboard_canvasId_fkey";
ALTER TABLE "AnalyticsConnection" DROP CONSTRAINT "AnalyticsConnection_canvasId_fkey";
DROP INDEX "Dashboard_canvasId_key";
DROP INDEX "AnalyticsConnection_canvasId_idx";

ALTER TABLE "Dashboard" ADD COLUMN "ideaId" TEXT;
UPDATE "Dashboard" SET "ideaId" = "Canvas"."ideaId" FROM "Canvas" WHERE "Canvas"."id" = "Dashboard"."canvasId";
ALTER TABLE "Dashboard" ALTER COLUMN "ideaId" SET NOT NULL;
ALTER TABLE "Dashboard" DROP COLUMN "canvasId";

ALTER TABLE "AnalyticsConnection" ADD COLUMN "ideaId" TEXT;
UPDATE "AnalyticsConnection" SET "ideaId" = "Canvas"."ideaId" FROM "Canvas" WHERE "Canvas"."id" = "AnalyticsConnection"."canvasId";
ALTER TABLE "AnalyticsConnection" ALTER COLUMN "ideaId" SET NOT NULL;
ALTER TABLE "AnalyticsConnection" DROP COLUMN "canvasId";

-- CreateIndex
CREATE UNIQUE INDEX "Dashboard_ideaId_key" ON "Dashboard"("ideaId");
CREATE INDEX "AnalyticsConnection_ideaId_idx" ON "AnalyticsConnection"("ideaId");

-- AddForeignKey
ALTER TABLE "Dashboard" ADD CONSTRAINT "Dashboard_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "Idea"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AnalyticsConnection" ADD CONSTRAINT "AnalyticsConnection_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "Idea"("id") ON DELETE CASCADE ON UPDATE CASCADE;
