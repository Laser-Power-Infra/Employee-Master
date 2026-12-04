import { defineConfig } from "prisma/config";

// Prisma CLI does not load .env by itself; Node's own loader avoids a dotenv dependency.
try { process.loadEnvFile(); } catch {}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL },
});
