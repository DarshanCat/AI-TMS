/**
 * Restore AI-TMS complete schema and data into Google Cloud SQL PostgreSQL.
 *
 * Usage:
 *   node scripts/migrate-to-cloudsql.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import pg from "pg";

const { Client } = pg;

// Load environment variables from .env.local
if (existsSync(".env.local")) {
  const envContent = readFileSync(".env.local", "utf8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const idx = trimmed.indexOf("=");
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
        if (!process.env[key]) process.env[key] = val;
      }
    }
  }
}

const host = process.env.PGHOST || "127.0.0.1";
const port = Number(process.env.PGPORT) || 5432;
const user = process.env.PGUSER || "postgres";
const password = process.env.PGPASSWORD;
const database = process.env.PGDATABASE || "postgres";

const client = new Client({
  host,
  port,
  user,
  password,
  database,
  ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : false,
});

async function main() {
  console.log(`Connecting to Cloud SQL PostgreSQL at ${host}:${port}/${database}...`);
  await client.connect();
  console.log("Connected successfully!");

  // 1. Run Schema DDL
  console.log("\nExecuting schema DDL and stored procedures...");
  const schemaSql = readFileSync("scripts/cloudsql-schema.sql", "utf8");
  await client.query(schemaSql);
  console.log("Schema created successfully (tables, indexes, apply_transaction function).");

  // 2. Load Inventory Snapshot from backup/tool_inventory_backup.json
  if (existsSync("backup/tool_inventory_backup.json")) {
    console.log("\nLoading tool_master & tool_inventory from backup...");
    const invJson = JSON.parse(readFileSync("backup/tool_inventory_backup.json", "utf8"));
    console.log(`Found ${invJson.length} tool rows in backup.`);

    let insertedMaster = 0;
    let insertedInv = 0;

    for (const r of invJson) {
      const toolId = (r.tool_id || "").trim();
      if (!toolId) continue;

      const name = (r.name || toolId).trim();
      const type = (r.type || "Solid Carbide").trim();
      const loc = (r.loc || "VSPL store").trim();

      // Upsert master
      await client.query(`
        INSERT INTO tool_master (tool_id, name, type, storage_location, created_at, updated_at)
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        ON CONFLICT (tool_id) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type
      `, [toolId, name, type, loc]);
      insertedMaster++;

      // Upsert inventory
      await client.query(`
        INSERT INTO tool_inventory (
          tool_id, name, type, loc, status,
          avail, inuse, wregr, atregr, wscrap, scrap, owned, life, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())
        ON CONFLICT (tool_id) DO UPDATE SET
          avail = EXCLUDED.avail,
          inuse = EXCLUDED.inuse,
          wregr = EXCLUDED.wregr,
          atregr = EXCLUDED.atregr,
          wscrap = EXCLUDED.wscrap,
          scrap = EXCLUDED.scrap,
          owned = EXCLUDED.owned,
          status = EXCLUDED.status,
          loc = EXCLUDED.loc,
          life = EXCLUDED.life,
          updated_at = NOW()
      `, [
        toolId, name, type, loc, r.status || "Available",
        r.avail || 0, r.inuse || 0, r.wregr || 0, r.atregr || 0,
        r.wscrap || 0, r.scrap || 0, r.owned || 0, r.life || null,
      ]);
      insertedInv++;
    }
    console.log(`Seeded ${insertedMaster} tools into tool_master and ${insertedInv} rows into tool_inventory.`);
  }

  // 3. Load Tool Ledger from backup/tool_ledger_backup.json
  if (existsSync("backup/tool_ledger_backup.json")) {
    console.log("\nLoading tool_ledger from backup...");
    const ledJson = JSON.parse(readFileSync("backup/tool_ledger_backup.json", "utf8"));
    console.log(`Found ${ledJson.length} transactions in backup.`);

    // Sort chronologically
    ledJson.sort((a, b) => (a.id || 0) - (b.id || 0));

    // Batch insert ledger rows
    const BATCH = 500;
    let done = 0;
    for (let i = 0; i < ledJson.length; i += BATCH) {
      const batch = ledJson.slice(i, i + BATCH);
      for (const t of batch) {
        await client.query(`
          INSERT INTO tool_ledger (
            ts, tool_id, txn_type, qty, person, machine, tofrom, dc,
            condition, life, remarks, part_no, work_order, po_no,
            brand, unit_price, regrind_cost, issued_by
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
        `, [
          t.ts || new Date().toISOString(),
          t.tool_id,
          t.txn_type,
          t.qty || 1,
          t.person || "",
          t.machine || "",
          t.tofrom || "",
          t.dc || "",
          t.condition || "",
          t.life || null,
          t.remarks || "",
          t.part_no || "",
          t.work_order || "",
          t.po_no || "",
          t.brand || "",
          t.unit_price || null,
          t.regrind_cost || null,
          t.issued_by || "",
        ]);
        done++;
      }
      console.log(`  Imported ${done} / ${ledJson.length} transactions`);
    }
  }

  // 4. Create company admin user
  await client.query(`
    INSERT INTO app_users (email, name, role, is_active)
    VALUES ('data.analyst@vijayspheroidals.com', 'Admin / Data Analyst', 'admin', TRUE)
    ON CONFLICT (email) DO NOTHING
  `);
  console.log("\nAdmin user data.analyst@vijayspheroidals.com configured.");

  console.log("\n=== CLOUD SQL MIGRATION COMPLETE! ===");
  await client.end();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
