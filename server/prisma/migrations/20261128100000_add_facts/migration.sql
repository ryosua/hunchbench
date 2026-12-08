-- CreateTable
CREATE TABLE "Fact" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "supports" BOOLEAN NOT NULL DEFAULT true,
    "sources" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "assumptionId" TEXT NOT NULL,

    CONSTRAINT "Fact_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Fact_assumptionId_idx" ON "Fact"("assumptionId");

-- AddForeignKey
ALTER TABLE "Fact" ADD CONSTRAINT "Fact_assumptionId_fkey" FOREIGN KEY ("assumptionId") REFERENCES "Assumption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
