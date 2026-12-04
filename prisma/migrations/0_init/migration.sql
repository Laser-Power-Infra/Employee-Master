-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "emp_master" (
    "entity_code" TEXT NOT NULL,
    "emp_code" TEXT NOT NULL,
    "emp_name" TEXT NOT NULL,
    "cardno" TEXT,
    "cost_code" TEXT,
    "cost_name" TEXT,
    "dept_code" TEXT,
    "dept_name" TEXT,
    "grade_code" TEXT,
    "emp_catg" TEXT,
    "default_shift_code" TEXT,
    "off_day" TEXT,
    "join_date" DATE,
    "desig_code" TEXT,
    "desig_name" TEXT,
    "mobile" TEXT,
    "category" TEXT,
    "synced_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "emp_master_pkey" PRIMARY KEY ("entity_code","emp_code")
);

