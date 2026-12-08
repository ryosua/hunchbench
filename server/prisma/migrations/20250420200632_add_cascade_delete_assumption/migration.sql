-- DropForeignKey
ALTER TABLE "TestCard" DROP CONSTRAINT "TestCard_assumptionId_fkey";

-- AddForeignKey
ALTER TABLE "TestCard" ADD CONSTRAINT "TestCard_assumptionId_fkey" FOREIGN KEY ("assumptionId") REFERENCES "Assumption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
