import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

const dbPath = process.env.DATABASE_URL ?? "./data/musim.db";

const client = new Database(dbPath);
export const db = drizzle(client, { schema });
