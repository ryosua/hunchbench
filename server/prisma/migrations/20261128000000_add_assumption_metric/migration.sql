-- CreateTable
CREATE TABLE "AssumptionMetric" (
    "assumptionId" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "query" JSONB NOT NULL,
    "aggregation" TEXT NOT NULL,
    "rangeDays" INTEGER NOT NULL DEFAULT 28,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssumptionMetric_pkey" PRIMARY KEY ("assumptionId")
);

-- CreateIndex
CREATE INDEX "AssumptionMetric_connectionId_idx" ON "AssumptionMetric"("connectionId");

-- AddForeignKey
ALTER TABLE "AssumptionMetric" ADD CONSTRAINT "AssumptionMetric_assumptionId_fkey" FOREIGN KEY ("assumptionId") REFERENCES "Assumption"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssumptionMetric" ADD CONSTRAINT "AssumptionMetric_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "AnalyticsConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
