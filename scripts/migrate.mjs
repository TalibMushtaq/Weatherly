// Production migration runner: plain Node so `pnpm install --prod` does not
// need tsx or the TypeScript source tree.
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/musim";

const pool = new Pool({
  connectionString,
  max: 1,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 10_000,
});

try {
  // Idempotent: drizzle records applied migration hashes, so this is safe to run
  // on every deploy and against a fresh Neon database.
  await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" });
  console.log("[db] migrations applied");
} finally {
  await pool.end();
}
