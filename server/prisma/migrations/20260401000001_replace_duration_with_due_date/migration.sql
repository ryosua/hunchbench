-- AlterTable: Replace duration (String) with dueDate (Date) on TestCard
ALTER TABLE "TestCard" DROP COLUMN "duration";
ALTER TABLE "TestCard" ADD COLUMN "dueDate" DATE;
