-- AlterTable
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'user';

-- AlterTable
ALTER TABLE "emp_master" ADD COLUMN     "edited_at" TIMESTAMPTZ(6);


-- Two tiers only: the earlier "viewer" and "full" roles become "user".
UPDATE "User" SET "role" = 'user' WHERE "role" NOT IN ('admin', 'user');
