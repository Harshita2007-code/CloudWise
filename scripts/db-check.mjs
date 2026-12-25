#!/usr/bin/env node
// ============================================================================
// CloudWise — Database connection test
// ----------------------------------------------------------------------------
// Run with:  npm run db:check
//
// This script HONESTLY reports whether the Neon PostgreSQL database is reachable
// and whether the scenarios table exists. It does NOT fake a success:
//
//   • DATABASE_URL missing      → setup instructions, exit 1
//   • connection fails          → real driver error, exit 1
//   • connected but no table    → explains `npm run db:migrate`, exit 1
//   • connected with the table  → prints row count + server version, exit 0
//
// It reads DATABASE_URL from .env.local, then .env, then the real environment.
// ============================================================================

import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config(); // fallback: .env

function fail(lines) {
  for (const line of lines) console.log(line);
  process.exit(1);
}

async function main() {
  console.log("🔍 CloudWise — checking the Neon PostgreSQL connection…\n");

  const url = process.env.DATABASE_URL;
  if (!url || !url.trim()) {
    fail([
      "❌ DATABASE_URL is NOT configured.",
      "",
      "   To configure it:",
      "   1. Create a free database at https://neon.tech",
      "   2. Copy the connection string shown there.",
      "   3. Run:  cp .env.example .env.local",
      "   4. Paste your connection string into .env.local:",
      '        DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"',
      "   5. Run this script again:  npm run db:check",
    ]);
  }

  // Never print the connection string itself — it contains the password.
  let host = "(unparsable)";
  try {
    host = new URL(url).host;
  } catch {
    /* ignore */
  }
  console.log(`✅ DATABASE_URL is set (host: ${host}). Running SELECT 1 …`);

  const sql = neon(url, { fullResults: true });

  let version;
  try {
    const result = await sql.query("SELECT 1 AS ok, current_setting('server_version') AS version");
    const row = result.rows?.[0];
    if (!row || Number(row.ok) !== 1) {
      fail(["❌ The database answered, but the test query returned an unexpected result."]);
    }
    version = row.version;
  } catch (error) {
    fail([
      "❌ Connection FAILED. Real error from the Neon driver:",
      `   ${error.message}`,
      "",
      "   Common causes:",
      "   - Wrong connection string in .env.local",
      "   - Database paused on Neon (free tier pauses when idle — wake it in the Neon dashboard)",
      "   - No internet connection / firewall blocking the host",
    ]);
  }

  console.log(`✅ Connected. PostgreSQL server version: ${version}`);

  // Does the schema exist?
  const tableCheck = await sql.query("SELECT to_regclass('public.scenarios') AS table_name");
  const tableName = tableCheck.rows?.[0]?.table_name;

  if (!tableName) {
    fail([
      "",
      "⚠️  Connected, but the `scenarios` table does not exist yet.",
      "   Create it with:  npm run db:migrate",
    ]);
  }

  const countResult = await sql.query("SELECT count(*)::int AS total FROM scenarios");
  const total = countResult.rows?.[0]?.total ?? 0;

  const migrations = await sql.query(
    "SELECT count(*)::int AS total FROM schema_migrations"
  ).catch(() => ({ rows: [{ total: null }] }));

  console.log(`✅ Table "scenarios" exists — ${total} saved scenario(s).`);
  if (migrations.rows?.[0]?.total !== null) {
    console.log(`✅ Applied migrations: ${migrations.rows[0].total}`);
  }
  console.log("\n🎉 Saved scenarios are ready to use.");
}

main().catch((error) => {
  console.error("❌ Unexpected failure:", error.message);
  process.exit(1);
});
