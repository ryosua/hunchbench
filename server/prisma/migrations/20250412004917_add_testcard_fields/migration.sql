/*
  Warnings:

  - Added the required column `criteria` to the `TestCard` table without a default value. This is not possible if the table is not empty.
  - Added the required column `hypothesis` to the `TestCard` table without a default value. This is not possible if the table is not empty.
  - Added the required column `method` to the `TestCard` table without a default value. This is not possible if the table is not empty.
  - Added the required column `status` to the `TestCard` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "TestCard" ADD COLUMN     "cost" DOUBLE PRECISION,
ADD COLUMN     "criteria" TEXT NOT NULL,
ADD COLUMN     "duration" TEXT,
ADD COLUMN     "hypothesis" TEXT NOT NULL,
ADD COLUMN     "method" TEXT NOT NULL,
ADD COLUMN     "status" TEXT NOT NULL,
ADD COLUMN     "targetAudience" TEXT;
