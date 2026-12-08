-- CreateTable
CREATE TABLE "AssumptionNote" (
    "id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "assumptionId" TEXT NOT NULL,

    CONSTRAINT "AssumptionNote_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "AssumptionNote" ADD CONSTRAINT "AssumptionNote_assumptionId_fkey" FOREIGN KEY ("assumptionId") REFERENCES "Assumption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
