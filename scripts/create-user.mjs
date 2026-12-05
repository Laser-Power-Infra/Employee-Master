// Creates or updates an app login.
// usage: USER_PASSWORD=... node --env-file=.env scripts/create-user.mjs <username> <admin|user> <email>
// The password is stored only as a bcrypt hash. Leave USER_PASSWORD unset to keep an existing password.
// People sign in with the email (password or Google); the username is the name shown in the app.
import assert from "node:assert";
import bcrypt from "bcryptjs";
import pg from "pg";

const [username, role, email] = process.argv.slice(2);
assert(/^[a-z0-9._-]{2,40}$/i.test(username ?? ""), "username is required (letters, digits, . _ -)");
assert(["admin", "user"].includes(role), "role must be admin or user");
assert(email?.includes("@"), "email is required and must contain @");
assert(process.env.DATABASE_URL, "DATABASE_URL is not set (run with --env-file=.env)");
const hash = process.env.USER_PASSWORD ? await bcrypt.hash(process.env.USER_PASSWORD, 10) : null;

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows } = await db.query(
  `insert into users (id, username, role, email, "passwordHash") values (gen_random_uuid(), $1, $2, $3, $4)
   on conflict (username) do update set role = excluded.role, email = coalesce(excluded.email, users.email),
     "passwordHash" = coalesce(excluded."passwordHash", users."passwordHash")
   returning username, role, email, "passwordHash" is not null as has_password`,
  [username.toLowerCase(), role, email.trim().toLowerCase(), hash],
);
console.log(rows[0]);
await db.end();
