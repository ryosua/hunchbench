/*
  Step-by-step migration to safely add Canvas model and handle existing data:
  1. Create Canvas table
  2. Insert default canvas
  3. Add nullable canvasId column
  4. Update existing records to reference default canvas
  5. Make canvasId non-nullable
  6. Add constraints and indexes
*/

-- Step 1: Create Canvas table
CREATE TABLE "Canvas" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Canvas_pkey" PRIMARY KEY ("id")
);

-- Step 2: Insert default canvas for existing data
INSERT INTO "Canvas" ("id", "name", "description", "createdAt", "updatedAt") 
VALUES ('default-canvas', 'Default Canvas', 'Default lean canvas for existing sections', NOW(), NOW());

-- Step 3: Add nullable canvasId column first
ALTER TABLE "CanvasSection" ADD COLUMN "canvasId" TEXT;

-- Step 4: Update all existing CanvasSection records to reference the default canvas
UPDATE "CanvasSection" SET "canvasId" = 'default-canvas' WHERE "canvasId" IS NULL;

-- Step 5: Make canvasId non-nullable now that all records have a value
ALTER TABLE "CanvasSection" ALTER COLUMN "canvasId" SET NOT NULL;

-- Step 6: Drop the old unique index on name only
DROP INDEX "CanvasSection_name_key";

-- Step 7: Add foreign key constraint
ALTER TABLE "CanvasSection" ADD CONSTRAINT "CanvasSection_canvasId_fkey" FOREIGN KEY ("canvasId") REFERENCES "Canvas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Step 8: Create new unique index on canvasId and name combination
CREATE UNIQUE INDEX "CanvasSection_canvasId_name_key" ON "CanvasSection"("canvasId", "name");
