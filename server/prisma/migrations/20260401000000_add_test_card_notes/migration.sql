-- CreateTable
CREATE TABLE "TestCardNote" (
    "id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "testCardId" TEXT NOT NULL,

    CONSTRAINT "TestCardNote_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "TestCardNote" ADD CONSTRAINT "TestCardNote_testCardId_fkey" FOREIGN KEY ("testCardId") REFERENCES "TestCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
