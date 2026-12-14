# Employee Master Dashboard

A searchable employee table backed by PostgreSQL. Employee records are copied from the Oracle `EMP_MASTER`
table (through the SFG data API) and shown behind a login.

- **user** role: reads name, code, email, contact, department, post and company.
- **admin** role: sees every column and can edit an employee. An edited row is no longer overwritten by the sync.

Stack: Next.js 16 (App Router), React 19, TypeScript, Prisma 7, PostgreSQL, Auth.js (next-auth v5), Tailwind 4.

## Setup

Needs Node 22+, pnpm, and `psql` on PATH (used by the sync script).

```bash
pnpm install
cp .env.example .env      # then fill in DATABASE_URL and AUTH_SECRET
pnpm prisma migrate deploy
pnpm dev                  # http://localhost:3140
```

## Environment

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `AUTH_SECRET` | yes | Session signing secret (`openssl rand -base64 32`) |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | no | Enables "Sign in with Google". Redirect URI: `<app-url>/api/auth/callback/google` |
| `AUTH_URL` | server, with Google | The public https address of the app, no path. Google sign-in only works there; on the LAN IP the button sends people to it, and email/password keeps working on both. Leave unset in local dev |
| `SFG_API_URL` | no | Source API for the sync. Defaults to `http://192.168.1.190:8090` |

## Users

Logins live in the `users` table: a username (shown in the app), the email people sign in with, a bcrypt hash of
the password (never the password itself), and a role. Accounts are created by hand:

```bash
USER_PASSWORD='...' node --env-file=.env scripts/create-user.mjs someone admin someone@example.com
```

The role is `admin` or `user`. Google sign-in works for the same email; Google never creates an account by itself.
Leave `USER_PASSWORD` unset to create a Google-only login. Running it again for the same username updates the role,
email or password.

On the server, run it inside the container (the image ships the script; `DATABASE_URL` is already set there):

```bash
docker exec -e USER_PASSWORD='...' employee-master-dashboard node scripts/create-user.mjs someone user someone@example.com
```

## Syncing employee data

```bash
node --env-file=.env scripts/load-emp-master.mjs
```

This fetches the full Oracle table and upserts it into `emp_master`. It never deletes: employees who have left
keep their row with an older `synced_at`. Rows an admin has edited are skipped.

In production it runs at 08:12 and 14:12 IST: ofelia (`infrastructure/ofelia/config.ini`, job `employee-master-sync`)
runs the same script inside the `employee-master-dashboard` container, whose image includes `psql`. By hand:

```bash
docker exec employee-master-dashboard node scripts/load-emp-master.mjs
```

## Database changes

The schema lives in `prisma/schema.prisma`. Migrations are plain SQL under `prisma/migrations` and are applied with
`pnpm prisma migrate deploy`.

## Deployment

A push to `main` runs `.github/workflows/deploy.yml`: it builds the Docker image, pushes it to GHCR, and restarts
the container on the server with `docker-compose.yml`. The app listens on port 3140.

The server needs `D:/employee-master-dashboard/.env.production` with the variables above. Migrations are not run
by the deploy; apply them with `pnpm prisma migrate deploy` against the production database first.

`GET /api/health` returns 200 when the database is reachable and 503 when it is not.
