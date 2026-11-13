import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { db } from "@/lib/db/client";

// Run before `next start` and before the worker timers. Migrations are
// idempotent (drizzle records applied hashes), so it is safe to invoke on every
// deploy and on a fresh checkout.
migrate(db, { migrationsFolder: "drizzle" });
console.log("[db] migrations applied");
