// Fetches EMP_MASTER from the SFG data API and upserts it into Postgres via psql.
// usage: node --env-file=.env scripts/load-emp-master.mjs   (needs psql on PATH and DATABASE_URL)
import { spawnSync } from "node:child_process";
import assert from "node:assert";
import { fileURLToPath } from "node:url";

const API = process.env.SFG_API_URL ?? "http://192.168.1.190:8090";
const DB = process.env.DATABASE_URL;
assert(DB, "DATABASE_URL is not set (run with --env-file=.env)");
// column order must match db/emp_master.sql (minus synced_at)
const COLS = ["ENTITY_CODE", "EMP_CODE", "EMP_NAME", "CARDNO", "COST_CODE", "COST_NAME", "DEPT_CODE", "DEPT_NAME",
  "GRADE_CODE", "EMP_CATG", "DEFAULT_SHIFT_CODE", "OFF_DAY", "JOIN_DATE", "DESIG_CODE", "DESIG_NAME", "MOBILE", "CATEGORY"];

// limit=100000 because the API silently caps at 1000 rows by default
const res = await fetch(`${API}/oracle_f0e2d745?limit=100000`);
assert(res.ok, `API returned ${res.status}`);
const rows = await res.json();
// refuse an empty or truncated snapshot rather than load it
assert(Array.isArray(rows) && rows.length > 1000 && rows.length < 100000, `unexpected row count: ${rows.length}`);
assert(rows.every(r => r.ENTITY_CODE && r.EMP_CODE && r.EMP_NAME), "row missing entity, code or name");
// the table has no unique key on (entity, code), so a duplicate here would be inserted twice
const keys = new Set(rows.map(r => `${String(r.ENTITY_CODE).trim()}|${String(r.EMP_CODE).trim()}`));
assert(keys.size === rows.length, `${rows.length - keys.size} duplicate entity/code rows in the API response`);

const cell = v => {
  const s = v == null ? "" : String(v).trim();
  return s === "" ? "" : `"${s.replaceAll('"', '""')}"`; // unquoted empty = NULL in csv copy
};
const csv = rows.map(r => COLS.map(c => cell(r[c])).join(",")).join("\n") + "\n";

const out = spawnSync("psql", [DB, "-w", "-f", fileURLToPath(new URL("../db/emp_master.sql", import.meta.url))],
  { input: csv, stdio: ["pipe", "inherit", "inherit"] });
process.exit(out.status ?? 1);
