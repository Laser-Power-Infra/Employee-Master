-- Logins move to a "users" table and sign in by username. Written by hand: a generated diff would drop and recreate the table.
ALTER TABLE "User" RENAME TO "users";
ALTER TABLE "users" RENAME CONSTRAINT "User_pkey" TO "users_pkey";
ALTER INDEX "User_email_key" RENAME TO "users_email_key";

ALTER TABLE "users" ADD COLUMN "username" TEXT;
UPDATE "users" SET "username" = lower(split_part("email", '@', 1));
ALTER TABLE "users" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- Email is now only for Google sign-in.
ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;
