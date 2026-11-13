import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Keep migrations pointed at the same database the app and workers use.
    url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/musim",
  },
});
