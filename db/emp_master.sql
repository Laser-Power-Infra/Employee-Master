-- Upserts Oracle EMP_MASTER rows (SFG data API, /oracle_f0e2d745) into emp_master.
-- Run through scripts/load-emp-master.mjs, which pipes the rows in as CSV on stdin.
-- The table itself is defined in prisma/schema.prisma; emails, contacts and edited_at are app-owned and untouched here.
\set ON_ERROR_STOP on

begin;
create temp table incoming on commit drop as
select entity_code, emp_code, emp_name, cardno, cost_code, cost_name, dept_code, dept_name, grade_code, emp_catg,
       default_shift_code, off_day, join_date, desig_code, desig_name, mobile, category
from emp_master with no data;
\copy incoming from pstdin with (format csv)

-- Upsert only: employees who leave drop out of the source, and their rows stay here
-- with an old synced_at instead of being deleted.
insert into emp_master as e
  (entity_code, emp_code, emp_name, cardno, cost_code, cost_name, dept_code, dept_name, grade_code, emp_catg,
   default_shift_code, off_day, join_date, desig_code, desig_name, mobile, category, synced_at)
select *, now() from incoming
on conflict (entity_code, emp_code) do update set
  (emp_name, cardno, cost_code, cost_name, dept_code, dept_name, grade_code, emp_catg,
   default_shift_code, off_day, join_date, desig_code, desig_name, mobile, category, synced_at)
  = (excluded.emp_name, excluded.cardno, excluded.cost_code, excluded.cost_name, excluded.dept_code,
     excluded.dept_name, excluded.grade_code, excluded.emp_catg, excluded.default_shift_code,
     excluded.off_day, excluded.join_date, excluded.desig_code, excluded.desig_name, excluded.mobile,
     excluded.category, excluded.synced_at)
-- A row an admin has edited keeps the admin's values; the sync no longer touches it.
where e.edited_at is null;
commit;

select count(*) as rows, count(*) filter (where synced_at = (select max(synced_at) from emp_master)) as in_last_sync
from emp_master;
