-- Upserts Oracle EMP_MASTER rows (SFG data API, /oracle_f0e2d745) into emp_master.
-- Run through scripts/load-emp-master.mjs, which pipes the rows in as CSV on stdin.
-- The table itself is defined in prisma/schema.prisma; emails, contacts and edited_at are app-owned and untouched here.
-- (entity_code, emp_code) has no unique constraint, so this updates matches, then inserts the rest. id and
-- updated_at have only Prisma-side defaults, so they are filled in here.
\set ON_ERROR_STOP on

begin;
-- Blocks a second sync (and app edits, for the second this takes) so no key is inserted twice.
lock table emp_master in share row exclusive mode;

create temp table incoming on commit drop as
select entity_code, emp_code, emp_name, cardno, cost_code, cost_name, dept_code, dept_name, grade_code, emp_catg,
       default_shift_code, off_day, join_date, desig_code, desig_name, mobile, category
from emp_master with no data;
\copy incoming from pstdin with (format csv)

-- A row an admin has edited keeps the admin's values; the sync no longer touches it.
update emp_master e set
  (emp_name, cardno, cost_code, cost_name, dept_code, dept_name, grade_code, emp_catg,
   default_shift_code, off_day, join_date, desig_code, desig_name, mobile, category, synced_at, updated_at)
  = (i.emp_name, i.cardno, i.cost_code, i.cost_name, i.dept_code, i.dept_name, i.grade_code, i.emp_catg,
     i.default_shift_code, i.off_day, i.join_date, i.desig_code, i.desig_name, i.mobile, i.category, now(), now())
from incoming i
where e.entity_code = i.entity_code and e.emp_code = i.emp_code and e.edited_at is null;

-- Insert only: employees who leave drop out of the source, and their rows stay here
-- with an old synced_at instead of being deleted.
insert into emp_master
  (id, entity_code, emp_code, emp_name, cardno, cost_code, cost_name, dept_code, dept_name, grade_code, emp_catg,
   default_shift_code, off_day, join_date, desig_code, desig_name, mobile, category, synced_at, updated_at)
select gen_random_uuid()::text, i.*, now(), now() from incoming i
where not exists (select 1 from emp_master e where e.entity_code = i.entity_code and e.emp_code = i.emp_code);
commit;

select count(*) as rows, count(*) filter (where synced_at = (select max(synced_at) from emp_master)) as in_last_sync
from emp_master;
