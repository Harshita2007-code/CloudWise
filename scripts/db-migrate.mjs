#!/usr/bin/env node
// ============================================================================
// CloudWise — apply SQL migrations to Neon PostgreSQL
// ----------------------------------------------------------------------------
//   npm run db:migrate            apply every pending migration
//   npm run db:migrate:status     list applied / pending migrations only
//
// How it works
//   1. Reads DATABASE_URL from .env.local, then .env, then the real environment
//      (on Vercel the variable is already in process.env).
//   2. Ensures a `schema_migrations` table exists to remember what has run.
//   3. Applies each pending db/migrations/NNNN_*.sql in filename order, each
//      file inside ONE transaction (all statements or none).
//
// It never claims success unless the statements really executed — a failure
// prints the real PostgreSQL error and exits with code 1.
// ============================================================================

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, "..", "db", "migrations");
const statusOnly = process.argv.includes("--status");

dotenv.config({ path: ".env.local" });
dotenv.config(); // fallback: .env

/**
 * Split a SQL file into individual statements.
 * Understands single quotes, double quotes, dollar-quoted blocks ($$ … $$),
 * line comments (--) and block comments, so a semicolon inside any of those
 * does not split a statement in half.
 */
function splitStatements(sql) {
  const statements = [];
  let current = "";
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    // line comment
    if (ch === "-" && next === "-") {
      const end = sql.indexOf("\n", i);
      const stop = end === -1 ? sql.length : end;
      current += sql.slice(i, stop);
      i = stop;
      continue;
    }

    // block comment
    if (ch === "/" && next === "*") {
      const end = sql.indexOf("*/", i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      current += sql.slice(i, stop);
      i = stop;
      continue;
    }

    // quoted string / identifier / dollar-quoted block
    if (ch === "'" || ch === '"' || ch === "$") {
      if (ch === "$") {
        const tagMatch = /^\$[A-Za-z0-9_]*\$/.exec(sql.slice(i));
        if (tagMatch) {
          const tag = tagMatch[0];
          const end = sql.indexOf(tag, i + tag.length);
          const stop = end === -1 ? sql.length : end + tag.length;
          current += sql.slice(i, stop);
          i = stop;
          continue;
        }
      } else {
        let j = i + 1;
        while (j < sql.length) {
          if (sql[j] === ch) {
            if (sql[j + 1] === ch) {
              j += 2; // escaped quote ('')
              continue;
            }
            break;
          }
          j += 1;
        }
        const stop = Math.min(j + 1, sql.length);
        current += sql.slice(i, stop);
        i = stop;
        continue;
      }
    }

    if (ch === ";") {
      if (current.trim().length > 0) statements.push(current.trim());
      current = "";
      i += 1;
      continue;
    }

    current += ch;
    i += 1;
  }

  if (current.trim().length > 0) statements.push(current.trim());
  return statements;
}

function fail(message, error) {
  console.error(`\n❌ ${message}`);
  if (error) console.error(`   ${error.message}`);
  process.exit(1);
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url || !url.trim()) {
    console.error("❌ DATABASE_URL is not set — cannot run migrations.\n");
    console.error("   1. Create a free database at https://neon.tech");
    console.error("   2. cp .env.example .env.local");
    console.error("   3. Paste the connection string into .env.local as DATABASE_URL");
    console.error("   4. Run this command again\n");
    process.exit(1);
  }

  const sql = neon(url, { fullResults: true });

  // 0. Prove the connection before doing anything else.
  try {
    await sql.query("SELECT 1");
  } catch (error) {
    fail("Could not connect to the database. Real error from the driver:", error);
  }

  console.log("🔍 CloudWise — SQL migrations");
  console.log("   migrations folder:", path.relative(process.cwd(), MIGRATIONS_DIR));

  // 1. Bookkeeping table.
  await sql.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    text        PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const appliedRows = (await sql.query("SELECT version FROM schema_migrations")).rows;
  const applied = new Set(appliedRows.map((row) => row.version));

  // 2. Read migration files in filename order.
  const files = (await readdir(MIGRATIONS_DIR))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.log("\n   No .sql files found in db/migrations — nothing to do.");
    return;
  }

  const pending = files.filter((name) => !applied.has(name));

  if (statusOnly) {
    console.log("\n   Applied:");
    if (applied.size === 0) console.log("     (none)");
    for (const name of [...applied].sort()) console.log(`     ✓ ${name}`);
    console.log("\n   Pending:");
    if (pending.length === 0) console.log("     (none) — schema is up to date");
    for (const name of pending) console.log(`     • ${name}`);
    return;
  }

  if (pending.length === 0) {
    console.log("\n✅ Nothing to do — every migration is already applied.");
    return;
  }

  // 3. Apply each pending migration inside one transaction.
  for (const name of pending) {
    const fullPath = path.join(MIGRATIONS_DIR, name);
    const rawSql = await readFile(fullPath, "utf8");
    const statements = splitStatements(rawSql);

    if (statements.length === 0) {
      console.log(`   … ${name} is empty, skipping`);
      continue;
    }

    process.stdout.write(`   → applying ${name} (${statements.length} statement(s)) … `);
    try {
      await sql.transaction([...statements.map((text) => sql.query(text))]);
      await sql.query("INSERT INTO schema_migrations (version) VALUES ($1)", [name]);
      console.log("done");
    } catch (error) {
      console.log("FAILED");
      fail(`Migration ${name} failed and was rolled back. Real error:`, error);
    }
  }

  console.log("\n✅ Migrations applied. Check the schema with: npm run db:check");
}

main().catch((error) => fail("Migration run crashed:", error));
