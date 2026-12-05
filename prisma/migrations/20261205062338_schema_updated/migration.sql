/*
  Warnings:

  - The primary key for the `emp_master` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The required column `id` was added to the `emp_master` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - Added the required column `updated_at` to the `emp_master` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "emp_master" DROP CONSTRAINT "emp_master_pkey",
ADD COLUMN     "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "id" TEXT NOT NULL,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL,
ADD CONSTRAINT "emp_master_pkey" PRIMARY KEY ("id");

-- CreateIndex
CREATE INDEX "emp_master_emp_code_idx" ON "emp_master"("emp_code");

-- CreateIndex
CREATE INDEX "emp_master_emails_idx" ON "emp_master"("emails");
