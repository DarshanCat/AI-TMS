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

const fInv = "C:/Users/Darshan/.gemini/antigravity/brain/75ca1b04-9e0a-4f7f-97d1-62eab83b39b3/.user_uploaded/media_1793006844850_690c0b6a.xlsx";
const fLed = "C:/Users/Darshan/.gemini/antigravity/brain/75ca1b04-9e0a-4f7f-97d1-62eab83b39b3/.user_uploaded/media_1793006844850_3ed9d0e4.xlsx";
const fMas = "C:/Users/Darshan/.gemini/antigravity/brain/75ca1b04-9e0a-4f7f-97d1-62eab83b39b3/.user_uploaded/media_1793006844850_c4e41553.xlsx";

function parseDate(v) {
  if (!v) return new Date().toISOString();
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "number") {
    const ms = Math.round((v - 25569) * 86400 * 1000);
    return new Date(ms).toISOString();
  }
  const d = new Date(v);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function parseDateOnly(v) {
  if (!v) return null;
  const iso = parseDate(v);
  return iso.slice(0, 10);
}

async function main() {
  console.log("=== AI-TMS CLOUD SQL DATA DUMP ===");
  console.log("Connecting to Cloud SQL (ai_tms)...");
  await client.connect();
  console.log("Connected successfully!");

  console.log("Reading workbooks...");
  const wbInv = XLSX.read(readFileSync(fInv), { type: "buffer" });
  const wbLed = XLSX.read(readFileSync(fLed), { type: "buffer", cellDates: true });
  const wbMas = XLSX.read(readFileSync(fMas), { type: "buffer", cellDates: true });

  const sheetInv = XLSX.utils.sheet_to_json(wbInv.Sheets["Tool Inventory"] || []);
  const sheetRegr = XLSX.utils.sheet_to_json(wbInv.Sheets["Regrinding"] || []);
  const sheetBroken = XLSX.utils.sheet_to_json(wbInv.Sheets["Broken"] || []);
  const sheetScrap = XLSX.utils.sheet_to_json(wbInv.Sheets["Scrap"] || []);

  const sheetMas = XLSX.utils.sheet_to_json(wbMas.Sheets["Tool Master"] || []);
  const sheetHolder = XLSX.utils.sheet_to_json(wbMas.Sheets["Holder"] || []);
  const sheetAuditRemoved = XLSX.utils.sheet_to_json(wbMas.Sheets["Audit Removed"] || []);
  const sheetSentRegr = XLSX.utils.sheet_to_json(wbMas.Sheets["Sent to Regrinding"] || []);
  const sheetScrapHist = XLSX.utils.sheet_to_json(wbMas.Sheets["Scrap History"] || []);

  const sheetLed = XLSX.utils.sheet_to_json(wbLed.Sheets["Tool Ledger"] || []);

  console.log(`Loaded rows:`);
  console.log(`  Tool Master: ${sheetMas.length}`);
  console.log(`  Holder: ${sheetHolder.length}`);
  console.log(`  Tool Inventory: ${sheetInv.length}`);
  console.log(`  Regrinding: ${sheetRegr.length}`);
  console.log(`  Broken: ${sheetBroken.length}`);
  console.log(`  Scrap: ${sheetScrap.length}`);
  console.log(`  Audit Removed: ${sheetAuditRemoved.length}`);
  console.log(`  Tool Ledger: ${sheetLed.length}`);
  console.log(`  Sent to Regrinding: ${sheetSentRegr.length}`);
  console.log(`  Scrap History: ${sheetScrapHist.length}`);

  // 1. Build Master Catalog
  const masterMap = new Map();
  function addMaster(id, name, type, loc) {
    if (!id) return;
    id = String(id).trim();
    if (!masterMap.has(id)) {
      masterMap.set(id, {
        tool_id: id,
        name: (name || id).trim(),
        type: (type || "Solid Carbide").trim(),
        storage_location: (loc || "VSPL store").trim(),
      });
    } else {
      const existing = masterMap.get(id);
      if (name && (!existing.name || existing.name === id)) existing.name = String(name).trim();
      if (type && existing.type === "Solid Carbide") existing.type = String(type).trim();
      if (loc && existing.storage_location === "VSPL store") existing.storage_location = String(loc).trim();
    }
  }

  for (const r of sheetMas) addMaster(r["Tool ID"], r["Tool Name"], r["Tool Type"], r["Storage Location"] || r["Home Location"]);
  for (const r of sheetHolder) addMaster(r["Tool ID"], r["Tool Name"], r["Tool Type"], r["Storage Location"]);
  for (const r of sheetInv) addMaster(r["Tool ID"], r["Tool Name"], "", r["Current Location"]);
  for (const r of sheetRegr) addMaster(r["Tool ID"], r["Tool Name"], "", r["Current Location"]);
  for (const r of sheetBroken) addMaster(r["Tool ID"], r["Tool Name"], "", r["Current Location"]);
  for (const r of sheetScrap) addMaster(r["Tool ID"], r["Tool Name"], "", r["Current Location"]);
  for (const r of sheetAuditRemoved) addMaster(r["Tool ID"], "", "", "Scrap Store");
  for (const r of sheetLed) addMaster(r["Tool ID"], "", "", "");

  console.log(`Total Master Tools: ${masterMap.size}`);

  // 2. Build Inventory State
  const invMap = new Map();
  for (const [id, m] of masterMap.entries()) {
    invMap.set(id, {
      tool_id: id,
      name: m.name,
      type: m.type,
      loc: m.storage_location || "VSPL store",
      status: "Available",
      avail: 0,
      inuse: 0,
      wregr: 0,
      atregr: 0,
      wscrap: 0,
      scrap: 0,
      owned: 0,
      life: null,
    });
  }

  for (const r of [...sheetMas, ...sheetHolder]) {
    const id = String(r["Tool ID"] || "").trim();
    if (!id || !invMap.has(id)) continue;
    const inv = invMap.get(id);
    const stock = Number(r["Current Stock"]);
    if (!isNaN(stock) && stock >= 0) {
      inv.avail = stock;
      inv.owned = stock;
      inv.status = stock > 0 ? "Available" : "None/Scrapped";
    }
    const life = Number(r["Current Tool Life"]);
    if (!isNaN(life)) inv.life = life;
    if (r["Storage Location"]) inv.loc = String(r["Storage Location"]).trim();
  }

  for (const r of sheetInv) {
    const id = String(r["Tool ID"] || "").trim();
    if (!id || !invMap.has(id)) continue;
    const inv = invMap.get(id);
    inv.avail = Math.max(0, Number(r["Available"]) || 0);
    inv.inuse = Math.max(0, Number(r["In Use"]) || 0);
    inv.owned = Math.max(0, Number(r["Owned"]) || 0);
    if (r["Status"]) inv.status = String(r["Status"]).trim();
    if (r["Current Location"]) inv.loc = String(r["Current Location"]).trim();
  }

  for (const r of sheetRegr) {
    const id = String(r["Tool ID"] || "").trim();
    if (!id || !invMap.has(id)) continue;
    const inv = invMap.get(id);
    inv.wregr = Math.max(0, Number(r["Waiting Regrind"]) || 0);
    inv.atregr = Math.max(0, Number(r["At Regrind"]) || 0);
    if (r["Status"]) inv.status = String(r["Status"]).trim();
    if (r["Current Location"]) inv.loc = String(r["Current Location"]).trim();
    if (inv.owned === 0) inv.owned = Math.max(0, Number(r["Owned"]) || (inv.wregr + inv.atregr));
  }

  for (const r of sheetBroken) {
    const id = String(r["Tool ID"] || "").trim();
    if (!id || !invMap.has(id)) continue;
    const inv = invMap.get(id);
    inv.wscrap = Math.max(0, Number(r["Waiting Scrap (not yet dispatched)"]) || 0);
    if (inv.avail === 0 && inv.inuse === 0 && inv.wregr === 0 && inv.atregr === 0) {
      if (r["Status"]) inv.status = String(r["Status"]).trim();
      if (r["Current Location"]) inv.loc = String(r["Current Location"]).trim();
    }
  }

  for (const r of sheetScrap) {
    const id = String(r["Tool ID"] || "").trim();
    if (!id || !invMap.has(id)) continue;
    const inv = invMap.get(id);
    inv.scrap = Math.max(0, Number(r["Scrapped (cumulative)"]) || 0);
  }

  for (const r of sheetAuditRemoved) {
    const id = String(r["Tool ID"] || "").trim();
    if (!id || !invMap.has(id)) continue;
    const inv = invMap.get(id);
    inv.avail = 0;
    inv.inuse = 0;
    inv.wregr = 0;
    inv.atregr = 0;
    inv.wscrap = 0;
    inv.owned = 0;
    inv.status = "None/Scrapped";
    inv.loc = "Scrap Store";
  }

  // 3. Clear existing tool data (preserving app_users)
  console.log("Truncating existing tool tables...");
  await client.query("BEGIN");
  await client.query("TRUNCATE tool_ledger, broken_tools_log, regrind_dispatch_log, scrap_history_log, tool_inventory, tool_master CASCADE");
  await client.query("COMMIT");
  console.log("Tables truncated.");

  // 4. Batch Insert Tool Master
  console.log("Inserting into tool_master...");
  const BATCH_SIZE = 250;
  const masterArr = Array.from(masterMap.values());
  for (let i = 0; i < masterArr.length; i += BATCH_SIZE) {
    const chunk = masterArr.slice(i, i + BATCH_SIZE);
    await client.query("BEGIN");
    for (const m of chunk) {
      await client.query(
        `INSERT INTO tool_master (tool_id, name, type, storage_location, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NOW(), NOW())
         ON CONFLICT (tool_id) DO UPDATE SET
           name = EXCLUDED.name,
           type = EXCLUDED.type,
           storage_location = EXCLUDED.storage_location,
           updated_at = NOW()`,
        [m.tool_id, m.name, m.type, m.storage_location]
      );
    }
    await client.query("COMMIT");
  }
  console.log(`tool_master inserted (${masterArr.length} rows).`);

  // 5. Batch Insert Tool Inventory
  console.log("Inserting into tool_inventory...");
  const invArr = Array.from(invMap.values());
  for (let i = 0; i < invArr.length; i += BATCH_SIZE) {
    const chunk = invArr.slice(i, i + BATCH_SIZE);
    await client.query("BEGIN");
    for (const inv of chunk) {
      await client.query(
        `INSERT INTO tool_inventory (
           tool_id, name, type, status, loc,
           avail, inuse, wregr, atregr, wscrap, scrap, owned, life, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())
         ON CONFLICT (tool_id) DO UPDATE SET
           name = EXCLUDED.name,
           type = EXCLUDED.type,
           status = EXCLUDED.status,
           loc = EXCLUDED.loc,
           avail = EXCLUDED.avail,
           inuse = EXCLUDED.inuse,
           wregr = EXCLUDED.wregr,
           atregr = EXCLUDED.atregr,
           wscrap = EXCLUDED.wscrap,
           scrap = EXCLUDED.scrap,
           owned = EXCLUDED.owned,
           life = EXCLUDED.life,
           updated_at = NOW()`,
        [
          inv.tool_id, inv.name, inv.type, inv.status, inv.loc,
          inv.avail, inv.inuse, inv.wregr, inv.atregr, inv.wscrap, inv.scrap, inv.owned, inv.life
        ]
      );
    }
    await client.query("COMMIT");
  }
  console.log(`tool_inventory inserted (${invArr.length} rows).`);

  // 6. Batch Insert Tool Ledger
  console.log("Inserting into tool_ledger...");
  // Sort ledger rows by Txn ID order (e.g. TX00001 -> 1)
  const sortedLed = sheetLed.slice().sort((a, b) => {
    const numA = Number(String(a["Txn ID"] || "").replace(/\D/g, "")) || 0;
    const numB = Number(String(b["Txn ID"] || "").replace(/\D/g, "")) || 0;
    return numA - numB;
  });

  for (let i = 0; i < sortedLed.length; i += BATCH_SIZE) {
    const chunk = sortedLed.slice(i, i + BATCH_SIZE);
    await client.query("BEGIN");
    for (const r of chunk) {
      const toolId = String(r["Tool ID"] || "").trim();
      if (!toolId) continue;

      const ts = parseDate(r["Timestamp"] || r["Date"]);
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
      const workOrder = String(r["Work Order No"] || "").trim();
      const poNo = String(r["PO No"] || "").trim();
      const brand = String(r["Brand"] || "").trim();
      const issuedBy = String(r["Store Person"] || "").trim();

      await client.query(
        `INSERT INTO tool_ledger (
           ts, tool_id, txn_type, qty, person, machine, tofrom,
           dc, condition, life, remarks, part_no, work_order, po_no, brand, issued_by
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          ts, toolId, txnType, qty, person, machine, tofrom,
          dc, condition, life, remarks, partNo, workOrder, poNo, brand, issuedBy
        ]
      );
    }
    await client.query("COMMIT");
  }
  console.log(`tool_ledger inserted (${sortedLed.length} rows).`);

  // 7. Insert Regrind Dispatch Log
  console.log("Inserting into regrind_dispatch_log...");
  await client.query("BEGIN");
  for (const r of sheetSentRegr) {
    const toolId = String(r["Tool ID"] || "").trim();
    if (!toolId) continue;
    await client.query(
      `INSERT INTO regrind_dispatch_log (tool_id, event_date, qty, vendor, dc_no, sent_by, remarks)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        toolId,
        parseDateOnly(r["Date"]),
        Number(r["Qty"]) || 1,
        String(r["Regrind Vendor"] || "").trim(),
        String(r["DC No"] || "").trim(),
        String(r["Sent By"] || "").trim(),
        String(r["Remarks"] || "").trim(),
      ]
    );
  }
  await client.query("COMMIT");
  console.log(`regrind_dispatch_log inserted (${sheetSentRegr.length} rows).`);

  // 8. Insert Scrap History Log
  console.log("Inserting into scrap_history_log...");
  await client.query("BEGIN");
  for (const r of sheetScrapHist) {
    const toolId = String(r["Tool ID"] || "").trim();
    if (!toolId) continue;
    await client.query(
      `INSERT INTO scrap_history_log (tool_id, event_date, qty, status, condition_vendor, dc_no, person, remarks)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        toolId,
        parseDateOnly(r["Date"]),
        Number(r["Qty"]) || 1,
        String(r["Status"] || "Scrapped").trim(),
        String(r["Condition/Vendor"] || "").trim(),
        String(r["DC No"] || "").trim(),
        String(r["Person"] || "").trim(),
        String(r["Remarks"] || "").trim(),
      ]
    );
  }
  await client.query("COMMIT");
  console.log(`scrap_history_log inserted (${sheetScrapHist.length} rows).`);

  // 9. Insert Broken Tools Log (from Ledger CHIPOFF transactions)
  console.log("Inserting into broken_tools_log...");
  const chipoffs = sheetLed.filter((r) => String(r["Txn Type"] || "").trim().toUpperCase() === "CHIPOFF");
  await client.query("BEGIN");
  for (const r of chipoffs) {
    const toolId = String(r["Tool ID"] || "").trim();
    if (!toolId) continue;
    await client.query(
      `INSERT INTO broken_tools_log (tool_id, event_date, qty, condition, machine, reported_by, received_by, remarks)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        toolId,
        parseDateOnly(r["Date"] || r["Timestamp"]),
        Math.abs(Number(r["Qty (+/-)"]) || 1),
        String(r["Condition"] || "Chip-off").trim(),
        String(r["Machine"] || "").trim(),
        String(r["Person"] || "").trim(),
        String(r["Store Person"] || "").trim(),
        String(r["Remarks"] || "").trim(),
      ]
    );
  }
  await client.query("COMMIT");
  console.log(`broken_tools_log inserted (${chipoffs.length} rows).`);

  // 10. Verification
  console.log("\n=== POST-SEED VERIFICATION ===");
  const counts = await client.query(`
    SELECT
      (SELECT count(*) FROM tool_master) AS master_count,
      (SELECT count(*) FROM tool_inventory) AS inventory_count,
      (SELECT count(*) FROM tool_ledger) AS ledger_count,
      (SELECT count(*) FROM regrind_dispatch_log) AS regrind_count,
      (SELECT count(*) FROM scrap_history_log) AS scrap_count,
      (SELECT count(*) FROM broken_tools_log) AS broken_count,
      (SELECT count(*) FROM app_users) AS users_count
  `);
  console.log(counts.rows[0]);

  const kpis = await client.query(`
    SELECT
      SUM(avail) AS total_avail,
      SUM(inuse) AS total_inuse,
      SUM(wregr) AS total_wregr,
      SUM(atregr) AS total_atregr,
      SUM(wscrap) AS total_wscrap,
      SUM(scrap) AS total_scrap,
      SUM(owned) AS total_owned
    FROM tool_inventory
  `);
  console.log("Live KPIs:", kpis.rows[0]);

  await client.end();
  console.log("All done successfully!");
}

main().catch((err) => {
  console.error("FATAL ERROR:", err);
  client.end().finally(() => process.exit(1));
});
