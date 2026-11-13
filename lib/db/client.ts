import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { getConfig } from "@/lib/config/env";

function openDatabase() {
  const dbPath = getConfig().databaseUrl;
  // A fresh checkout has no data/ directory because it is gitignored; SQLite
  // cannot create the file inside a missing directory and would throw CANTOPEN.
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const client = new Database(dbPath);
  // WAL lets the web process read while the worker writes. NORMAL trades a
  // negligible crash window for far fewer fsyncs than the default FULL mode.
  client.pragma("journal_mode = WAL");
  client.pragma("synchronous = NORMAL");
  client.pragma("busy_timeout = 5000");
  client.pragma("foreign_keys = ON");

  return drizzle({ client });
}

type AppDatabase = ReturnType<typeof openDatabase>;

// Next.js dev reloads modules on every edit. Reusing the connection keeps
// SQLite handles/WAL locks from piling up during a long dev session. Production
// and tests get a fresh module instance anyway.
const globalForDb = globalThis as unknown as { musimDb?: AppDatabase };
export const db = globalForDb.musimDb ?? openDatabase();
if (getConfig().nodeEnv === "development") {
  globalForDb.musimDb = db;
}
