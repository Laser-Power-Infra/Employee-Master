-- AlterTable
ALTER TABLE "emp_master" ADD COLUMN     "contacts" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "emails" TEXT[] DEFAULT ARRAY[]::TEXT[];

