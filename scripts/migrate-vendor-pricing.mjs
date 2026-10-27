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

const fMas = "C:/Users/Darshan/.gemini/antigravity/brain/75ca1b04-9e0a-4f7f-97d1-62eab83b39b3/.user_uploaded/media_1793006844850_c4e41553.xlsx";

async function main() {
  console.log("Connecting to PostgreSQL...");
  await client.connect();

  console.log("Adding vendor and unit_price columns to tool_master...");
  await client.query(`
    ALTER TABLE tool_master 
    ADD COLUMN IF NOT EXISTS vendor TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS unit_price NUMERIC DEFAULT NULL;
  `);
  console.log("Columns added successfully!");

  console.log("Reading Excel master workbook...");
  const wbMas = XLSX.read(readFileSync(fMas), { type: "buffer" });
  const sheetMas = XLSX.utils.sheet_to_json(wbMas.Sheets["Tool Master"] || []);
  const sheetHolder = XLSX.utils.sheet_to_json(wbMas.Sheets["Holder"] || []);

  let updatedCount = 0;

  for (const r of sheetMas) {
    const toolId = String(r["Tool ID"] || "").trim();
    if (!toolId) continue;

    const vendor = String(r["Vendor Name"] || r["Supplier"] || r["Vendor"] || "").trim();
    const rawPrice = r["Purchase Price (INR)"];
    let unitPrice = null;
    if (rawPrice !== undefined && rawPrice !== null && rawPrice !== "") {
      const num = Number(String(rawPrice).replace(/[^0-9.]/g, ""));
      if (!isNaN(num) && num > 0) {
        unitPrice = num;
      }
    }

    if (vendor || unitPrice !== null) {
      const res = await client.query(`
        UPDATE tool_master 
        SET 
          vendor = CASE WHEN $2 <> '' THEN $2 ELSE vendor END,
          unit_price = CASE WHEN $3::numeric IS NOT NULL THEN $3::numeric ELSE unit_price END,
          updated_at = NOW()
        WHERE tool_id = $1
      `, [toolId, vendor, unitPrice]);

      if (res.rowCount > 0) {
        updatedCount++;
      }
    }
  }

  for (const r of sheetHolder) {
    const toolId = String(r["Tool ID"] || "").trim();
    if (!toolId) continue;

    const vendor = String(r["Vendor Name"] || r["Supplier"] || r["Brand"] || "").trim();
    const rawPrice = r["Purchase Price (INR)"];
    let unitPrice = null;
    if (rawPrice !== undefined && rawPrice !== null && rawPrice !== "") {
      const num = Number(String(rawPrice).replace(/[^0-9.]/g, ""));
      if (!isNaN(num) && num > 0) {
        unitPrice = num;
      }
    }

    if (vendor || unitPrice !== null) {
      const res = await client.query(`
        UPDATE tool_master 
        SET 
          vendor = CASE WHEN $2 <> '' THEN $2 ELSE vendor END,
          unit_price = CASE WHEN $3::numeric IS NOT NULL THEN $3::numeric ELSE unit_price END,
          updated_at = NOW()
        WHERE tool_id = $1
      `, [toolId, vendor, unitPrice]);

      if (res.rowCount > 0) {
        updatedCount++;
      }
    }
  }

  console.log(`Updated vendor/pricing for ${updatedCount} tools in tool_master.`);

  // Sample check
  const check = await client.query(`
    SELECT tool_id, name, vendor, unit_price 
    FROM tool_master 
    WHERE vendor <> '' OR unit_price IS NOT NULL 
    LIMIT 5;
  `);
  console.log("Sample updated records:");
  console.table(check.rows);

  await client.end();
}

main().catch(err => {
  console.error("Migration error:", err);
  process.exit(1);
});
