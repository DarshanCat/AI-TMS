import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import pg from "pg";
const { Client } = pg;

const client = new Client({
  host: "34.93.139.131",
  port: 5432,
  user: "postgres",
  password: "ZdLh4BmHtp9CjG4n78Ecxvks",
  database: "ai_tms",
  ssl: { rejectUnauthorized: false },
});

function parseExcelDate(serial) {
  if (!serial) return new Date().toISOString();
  if (typeof serial === "string") {
    const d = new Date(serial);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  if (typeof serial === "number") {
    // Excel base date 1899-12-30
    const ms = Math.round((serial - 25569) * 86400 * 1000);
    return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

async function main() {
  console.log("Connecting to Cloud SQL (ai_tms)...");
  await client.connect();
  console.log("Connected successfully!");

  // 1. Run Schema
  console.log("Applying schema DDL...");
  const schemaSql = readFileSync("scripts/cloudsql-schema.sql", "utf8");
  await client.query(schemaSql);
  console.log("Schema applied successfully.");

  // 2. Read Tool Inventory Excel
  const invPath = "C:/Users/Darshan/Downloads/Tool_Inventory_2026-09-26.xlsx";
  const bInv = readFileSync(invPath);
  const wbInv = XLSX.read(bInv, { type: "buffer" });
  const rowsInv = XLSX.utils.sheet_to_json(wbInv.Sheets[wbInv.SheetNames[0]]);
  console.log(`Loaded ${rowsInv.length} tools from Inventory Excel.`);

  // 3. Read Tool Ledger Excel
  const ledPath = "C:/Users/Darshan/Downloads/Tool_Ledger_2026-09-26.xlsx";
  const bLed = readFileSync(ledPath);
  const wbLed = XLSX.read(bLed, { type: "buffer" });
  const rowsLed = XLSX.utils.sheet_to_json(wbLed.Sheets[wbLed.SheetNames[0]]);
  console.log(`Loaded ${rowsLed.length} transactions from Ledger Excel.`);

  // 4. Collect all tools from Ledger that might be missing from Inventory
  const toolMasterMap = new Map();

  for (const r of rowsInv) {
    const toolId = String(r["Tool ID"] || "").trim();
    if (!toolId) continue;
    const name = String(r["Tool Name"] || toolId).trim();
    const loc = String(r["Current Location"] || "VSPL store").trim();
    toolMasterMap.set(toolId, {
      tool_id: toolId,
      name,
      type: "Solid Carbide",
      storage_location: loc,
      avail: Number(r["Available"]) || 0,
      inuse: Number(r["In Use"]) || 0,
      owned: Number(r["Owned"]) || 0,
      status: String(r["Status"] || "Available").trim(),
    });
  }

  for (const r of rowsLed) {
    const toolId = String(r["Tool ID"] || "").trim();
    if (!toolId) continue;
    if (!toolMasterMap.has(toolId)) {
      toolMasterMap.set(toolId, {
        tool_id: toolId,
        name: toolId,
        type: "Solid Carbide",
        storage_location: "VSPL store",
        avail: 0,
        inuse: 0,
        owned: 0,
        status: "Available",
      });
    }
  }

  console.log(`Total unique tools to insert into tool_master: ${toolMasterMap.size}`);

  // Insert tool_master and tool_inventory
  console.log("Seeding tool_master and tool_inventory in batches...");
  const allTools = Array.from(toolMasterMap.values());
  const BATCH_SIZE = 200;

  for (let i = 0; i < allTools.length; i += BATCH_SIZE) {
    const chunk = allTools.slice(i, i + BATCH_SIZE);
    await client.query("BEGIN");
    for (const t of chunk) {
      await client.query(`
        INSERT INTO tool_master (tool_id, name, type, storage_location, created_at, updated_at)
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        ON CONFLICT (tool_id) DO UPDATE SET
          name = EXCLUDED.name,
          storage_location = EXCLUDED.storage_location,
          updated_at = NOW()
      `, [t.tool_id, t.name, t.type, t.storage_location]);

      await client.query(`
        INSERT INTO tool_inventory (
          tool_id, name, type, loc, status,
          avail, inuse, wregr, atregr, wscrap, scrap, owned, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 0, 0, 0, 0, $8, NOW())
        ON CONFLICT (tool_id) DO UPDATE SET
          name = EXCLUDED.name,
          loc = EXCLUDED.loc,
          avail = EXCLUDED.avail,
          inuse = EXCLUDED.inuse,
          owned = EXCLUDED.owned,
          status = EXCLUDED.status,
          updated_at = NOW()
      `, [t.tool_id, t.name, t.type, t.storage_location, t.status, t.avail, t.inuse, t.owned]);
    }
    await client.query("COMMIT");
  }
  console.log("tool_master & tool_inventory seeding complete!");

  // 5. Seed tool_ledger
  console.log("Seeding tool_ledger in batches...");
  // Sort ledger rows if needed
  for (let i = 0; i < rowsLed.length; i += BATCH_SIZE) {
    const chunk = rowsLed.slice(i, i + BATCH_SIZE);
    await client.query("BEGIN");
    for (const r of chunk) {
      const toolId = String(r["Tool ID"] || "").trim();
      if (!toolId) continue;

      const ts = parseExcelDate(r["Timestamp"] || r["Date"]);
      const txnType = String(r["Txn Type"] || "ISSUE").trim().toUpperCase();
      const qty = Math.abs(Number(r["Qty (+/-)"]) || 1);
      const person = String(r["Person"] || "").trim();
      const machine = String(r["Machine"] || "").trim();
      const tofrom = String(r["Issued To / From"] || r["Supplier"] || r["Location After"] || "").trim();
      const dc = String(r["DC No"] || "").trim();
      const condition = String(r["Condition"] || "").trim();
      const life = Number(r["Tool Life"] || r["Life Used"]) || null;
      const remarks = String(r["Remarks"] || r["Source File"] || "").trim();
      const partNo = String(r["Part No"] || "").trim();
      const poNo = String(r["PO No"] || "").trim();
      const issuedBy = String(r["Store Person"] || "").trim();

      await client.query(`
        INSERT INTO tool_ledger (
          ts, tool_id, txn_type, qty, person, machine, tofrom, dc,
          condition, life, remarks, part_no, po_no, issued_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      `, [ts, toolId, txnType, qty, person, machine, tofrom, dc, condition, life, remarks, partNo, poNo, issuedBy]);
    }
    await client.query("COMMIT");
  }
  console.log("tool_ledger seeding complete!");

  // 6. Ensure default admin user
  await client.query(`
    INSERT INTO app_users (email, name, role, is_active)
    VALUES ('data.analyst@vijayspheroidals.com', 'Admin / Data Analyst', 'admin', TRUE)
    ON CONFLICT (email) DO NOTHING
  `);
  console.log("Default admin account registered in app_users.");

  // 7. Verify counts
  const mCount = await client.query("SELECT COUNT(*) FROM tool_master");
  const iCount = await client.query("SELECT COUNT(*) FROM tool_inventory");
  const lCount = await client.query("SELECT COUNT(*) FROM tool_ledger");
  const uCount = await client.query("SELECT COUNT(*) FROM app_users");

  console.log("\n================ VERIFICATION SUMMARY ================");
  console.log(`tool_master count:    ${mCount.rows[0].count}`);
  console.log(`tool_inventory count: ${iCount.rows[0].count}`);
  console.log(`tool_ledger count:    ${lCount.rows[0].count}`);
  console.log(`app_users count:      ${uCount.rows[0].count}`);
  console.log("======================================================");

  await client.end();
}

main().catch((err) => {
  console.error("Migration/Seed failed:", err);
  process.exit(1);
});
