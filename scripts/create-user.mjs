// Creates or updates an app login.
// usage: USER_PASSWORD=... node --env-file=.env scripts/create-user.mjs <email> <admin|user> [name]
// Leave USER_PASSWORD unset for a Google-only account (or to keep an existing password).
import assert from "node:assert";
import bcrypt from "bcryptjs";
import pg from "pg";

const [email, role, name] = process.argv.slice(2);
assert(email?.includes("@"), "email is required");
assert(["admin", "user"].includes(role), "role must be admin or user");
assert(process.env.DATABASE_URL, "DATABASE_URL is not set (run with --env-file=.env)");
const hash = process.env.USER_PASSWORD ? await bcrypt.hash(process.env.USER_PASSWORD, 10) : null;

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows } = await db.query(
  `insert into "User" (id, email, role, name, "passwordHash") values (gen_random_uuid(), $1, $2, $3, $4)
   on conflict (email) do update set role = excluded.role, name = coalesce(excluded.name, "User".name),
     "passwordHash" = coalesce(excluded."passwordHash", "User"."passwordHash")
   returning email, role, "passwordHash" is not null as has_password`,
  [email.trim().toLowerCase(), role, name ?? null, hash],
);
console.log(rows[0]);
await db.end();
