-- CreateTable
CREATE TABLE "FivePmFramework" (
    "ideaId" TEXT NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FivePmFramework_pkey" PRIMARY KEY ("ideaId")
);

-- AddForeignKey
ALTER TABLE "FivePmFramework" ADD CONSTRAINT "FivePmFramework_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "Idea"("id") ON DELETE CASCADE ON UPDATE CASCADE;
