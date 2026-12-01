#!/usr/bin/env node
/**
 * Safe verification & runner script for supabase/migrations/005_delivery_partners.sql
 *
 * Usage:
 *   node scripts/run-migration.mjs
 *   DATABASE_URL="postgresql://..." node scripts/run-migration.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const MIGRATION_PATH = path.join(ROOT, "supabase", "migrations", "005_delivery_partners.sql");
const ENV_PATH = path.join(ROOT, ".env.local");

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnv(ENV_PATH);

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const dbUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;

async function checkSchemaStatus() {
  if (!supabaseUrl || !serviceRoleKey) {
    console.log("Skipping schema probe: missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    return;
  }

  try {
    const dpRes = await fetch(
      `${supabaseUrl}/rest/v1/delivery_partners?select=id&limit=1`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      }
    );

    const ordersRes = await fetch(
      `${supabaseUrl}/rest/v1/orders?select=id,delivery_partner_id,delivery_status,delivery_fee,pickup_otp,delivery_otp,picked_up_at,delivered_at,partner_lat,partner_lng,payment_collected&limit=1`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      }
    );

    const withdrawalsRes = await fetch(
      `${supabaseUrl}/rest/v1/partner_withdrawals?select=id&limit=1`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      }
    );

    const trackingRes = await fetch(
      `${supabaseUrl}/rest/v1/order_tracking_events?select=id&limit=1`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      }
    );

    const dpReady = dpRes.ok;
    const ordersReady = ordersRes.ok;
    const withdrawalsReady = withdrawalsRes.ok;
    const trackingReady = trackingRes.ok;

    console.log(`Schema check against ${supabaseUrl}:`);
    console.log(`  - public.delivery_partners table (005): ${dpReady ? "READY" : `MISSING (${dpRes.status})`}`);
    console.log(`  - public.orders delivery & payment columns (005/006): ${ordersReady ? "READY" : `MISSING (${ordersRes.status})`}`);
    console.log(`  - public.partner_withdrawals table (006): ${withdrawalsReady ? "READY" : `MISSING (${withdrawalsRes.status})`}`);
    console.log(`  - public.order_tracking_events table (006): ${trackingReady ? "READY" : `MISSING (${trackingRes.status})`}`);

    if (dpReady && ordersReady && withdrawalsReady && trackingReady) {
      console.log("\nMigrations 005 & 006 are already applied and verified!");
      process.exit(0);
    }
  } catch (err) {
    console.log("Could not reach Supabase REST endpoint:", err.message);
  }
}

function tryPsqlMigration() {
  if (!dbUrl) return false;
  const result = spawnSync("psql", [dbUrl, "-v", "ON_ERROR_STOP=1", "-f", MIGRATION_PATH], {
    stdio: "inherit",
  });
  if (result.error) {
    console.error("Failed to invoke psql:", result.error.message);
    return false;
  }
  return result.status === 0;
}

async function main() {
  if (!fs.existsSync(MIGRATION_PATH)) {
    console.error(`Migration file not found at ${MIGRATION_PATH}`);
    process.exit(1);
  }

  if (dbUrl) {
    console.log("Running 005_delivery_partners.sql via psql...");
    const ok = tryPsqlMigration();
    if (!ok) {
      process.exit(1);
    }
    await checkSchemaStatus();
    return;
  }

  await checkSchemaStatus();

  const projectRef = supabaseUrl?.match(/^https:\/\/([^.]+)\.supabase\.co/)?.[1] || "<project-ref>";
  console.log("\nTo apply the migration safely without touching existing MeKisan OS tables:");
  console.log(`  Option A (Supabase Dashboard SQL Editor):`);
  console.log(`    1. Open https://supabase.com/dashboard/project/${projectRef}/sql/new`);
  console.log(`    2. Paste the contents of supabase/migrations/005_delivery_partners.sql`);
  console.log(`    3. Click Run.`);
  console.log(`\n  Option B (Direct Postgres connection via psql):`);
  console.log(`    DATABASE_URL="postgresql://postgres:<DB_PASSWORD>@db.${projectRef}.supabase.co:5432/postgres" node scripts/run-migration.mjs`);
}

main();
