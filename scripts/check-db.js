// ============================================================================
// CloudWise — Database connection test
// ============================================================================
// Run with:  npm run db:check
//
// This script HONESTLY reports whether the Neon PostgreSQL database is
// reachable. It does NOT fake a success:
//   - If DATABASE_URL is missing  -> prints setup instructions, exits 1.
//   - If the connection fails     -> prints the real error, exits 1.
//   - If it succeeds              -> prints "connected", exits 0.
//
// It reads variables from .env.local (falling back to .env).
// ============================================================================

require("dotenv").config({ path: ".env.local" });
require("dotenv").config(); // fallback: .env

const { PrismaClient } = require("@prisma/client");

async function main() {
  console.log("🔍 CloudWise — checking database connection...\n");

  if (!process.env.DATABASE_URL) {
    console.log("❌ DATABASE_URL is NOT configured.");
    console.log("");
    console.log("   To configure it:");
    console.log("   1. Create a free database at https://neon.tech");
    console.log("   2. Copy the connection string shown there.");
    console.log("   3. Run:  cp .env.example .env.local");
    console.log("   4. Paste your connection string into .env.local:");
    console.log('        DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"');
    console.log("   5. Run this script again:  npm run db:check");
    process.exit(1);
  }

  console.log("✅ DATABASE_URL is set. Attempting to connect...");

  const prisma = new PrismaClient();
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log("✅ Connected to Neon PostgreSQL successfully!");
    console.log("   (No tables exist yet — that is expected in Phase 1.)");
  } catch (err) {
    console.log("❌ Connection FAILED. Real error from Prisma:");
    console.log(`   ${err.message}`);
    console.log("");
    console.log("   Common causes:");
    console.log("   - Wrong connection string in .env.local");
    console.log("   - Database paused on Neon (free tier pauses when idle — wake it from the Neon dashboard)");
    console.log("   - No internet connection");
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
