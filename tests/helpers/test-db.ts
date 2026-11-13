import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { sql } from "drizzle-orm";

/**
 * Real Postgres semantics (PGlite = Postgres compiled to WASM) without requiring
 * a local server or touching the Neon production database in unit tests.
 */
const client = new PGlite();
export const testDb = drizzle({ client });

export const testPool = {
  async query(text: string, params?: unknown[]) {
    const result = await client.query(text, params as unknown[] | undefined);
    return {
      rows: result.rows as Array<Record<string, unknown>>,
      rowCount: result.affectedRows ?? result.rows.length,
    };
  },
};

let ready: Promise<void> | null = null;

export async function ensureTestDb(): Promise<void> {
  if (!ready) {
    ready = migrate(testDb, { migrationsFolder: "drizzle" }).then(() => undefined);
  }
  await ready;
}

export async function resetTestDb(): Promise<void> {
  await ensureTestDb();
  await testDb.execute(
    sql`truncate table "provider_snapshots", "weather_cache", "refresh_runs", "locations" restart identity cascade`
  );
}
