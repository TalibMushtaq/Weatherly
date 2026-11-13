import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { getConfig } from "@/lib/config/env";

function createPool() {
  const config = getConfig();
  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: config.pgPoolMax,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
    application_name: "musim",
  });

  // A pool-level error must be logged, otherwise an unexpected backend disconnect
  // becomes an unhandled rejection and can take down the process.
  pool.on("error", (err) => {
    console.error("[db] idle client error:", err.message);
  });

  return pool;
}

type AppPool = ReturnType<typeof createPool>;
type AppDatabase = ReturnType<typeof drizzle>;

// Next.js dev reloads modules on every edit. Reusing the pool keeps Neon from
// accumulating connections during a long dev session. Production and tests get
// a fresh module instance.
const globalForDb = globalThis as unknown as { musimPool?: AppPool; musimDb?: AppDatabase };
export const pool = globalForDb.musimPool ?? createPool();
export const db = globalForDb.musimDb ?? drizzle({ client: pool });

if (getConfig().nodeEnv === "development") {
  globalForDb.musimPool = pool;
  globalForDb.musimDb = db;
}
