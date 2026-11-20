import pg from 'pg';
import * as XLSX from 'xlsx';
import path from 'path';

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DATABASE_HOST || '34.93.139.131',
  port: parseInt(process.env.DATABASE_PORT || '5432'),
  database: process.env.DATABASE_NAME || 'ai_tms',
  user: process.env.DATABASE_USER || 'postgres',
  password: process.env.DATABASE_PASSWORD || 'ZdLh4BmHtp9CjG4n78Ecxvks',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    const targetMonth = process.argv[2] || '2026-10';
    console.log(`Generating Monthly Tool Register for ${targetMonth}...`);

    // 1. Fetch live inventory
    const invRes = await pool.query(`
      SELECT 
        m.tool_id,
        m.name,
        m.type,
        m.storage_location,
        m.vendor,
        COALESCE(i.avail, 0) as avail,
        COALESCE(i.inuse, 0) as inuse,
        COALESCE(i.wregr, 0) as wregr,
        COALESCE(i.atregr, 0) as atregr,
        COALESCE(i.scrap, 0) as scrap,
        COALESCE(i.owned, 0) as owned,
        i.status
      FROM tool_master m
      LEFT JOIN tool_inventory i ON m.tool_id = i.tool_id
      ORDER BY m.tool_id ASC
    `);

    // 2. Fetch monthly movements
    const ledgerRes = await pool.query(`
      SELECT 
        tool_id,
        txn_type,
        condition,
        qty
      FROM tool_ledger
      WHERE TO_CHAR(ts, 'YYYY-MM') = $1
    `, [targetMonth]);

    const actMap = new Map();
    for (const r of ledgerRes.rows) {
      if (!actMap.has(r.tool_id)) {
        actMap.set(r.tool_id, { issued: 0, returned: 0, broken: 0, regrind: 0, inward: 0 });
      }
      const agg = actMap.get(r.tool_id);
      const q = Number(r.qty) || 0;
      const cond = (r.condition || '').toLowerCase();

      if (r.txn_type === 'ISSUE') agg.issued += q;
      else if (r.txn_type === 'RECEIVE' || r.txn_type === 'RETURN') agg.returned += q;
      else if (r.txn_type === 'INWARD') agg.inward += q;

      if (r.txn_type === 'CHIPOFF' && cond.includes('broken')) agg.broken += q;
      else if (r.txn_type === 'DISPATCH' || (r.txn_type === 'CHIPOFF' && !cond.includes('broken'))) agg.regrind += q;
    }

    let totAvail = 0;
    let totInUse = 0;
    let totBroken = 0;
    let totRegrind = 0;
    let totIssued = 0;
    let totReturned = 0;
    let totInward = 0;

    const dataRows = invRes.rows.map(inv => {
      const act = actMap.get(inv.tool_id) || { issued: 0, returned: 0, broken: 0, regrind: 0, inward: 0 };
      const avail = Number(inv.avail) || 0;
      const inuse = Number(inv.inuse) || 0;

      totAvail += avail;
      totInUse += inuse;
      totBroken += act.broken;
      totRegrind += act.regrind;
      totIssued += act.issued;
      totReturned += act.returned;
      totInward += act.inward;

      return {
        "Month": targetMonth,
        "Tool ID": inv.tool_id,
        "Tool Name": inv.name || "—",
        "Category": inv.type || "—",
        "Status": inv.status || (avail > 0 ? "Available" : inuse > 0 ? "In Use" : "Scrapped"),
        "Available in Store": avail,
        "Currently In Use": inuse,
        "Broken / Chipped (This Month)": act.broken,
        "Sent to Regrind (This Month)": act.regrind,
        "Issued to Shop Floor (This Month)": act.issued,
        "Returned to Store (This Month)": act.returned,
        "Inwarded (New Stock This Month)": act.inward,
        "Waiting Regrind Balance": Number(inv.wregr) || 0,
        "Scrapped Total": Number(inv.scrap) || 0,
        "Total Physical Owned": Number(inv.owned) || (avail + inuse + (Number(inv.wregr) || 0) + (Number(inv.scrap) || 0))
      };
    });

    const wb = XLSX.utils.book_new();

    // Summary Sheet
    const summary = [
      { "Monthly Metric": "Report Period (Month)", "Value": targetMonth },
      { "Monthly Metric": "Total Tools in Catalog", "Value": invRes.rows.length },
      { "Monthly Metric": "Total Available in Store (Ready to Use)", "Value": totAvail },
      { "Monthly Metric": "Total Currently In Use on Shop Floor", "Value": totInUse },
      { "Monthly Metric": "Total Tools Broken / Chipped (This Month)", "Value": totBroken },
      { "Monthly Metric": "Total Tools Sent to Regrind (This Month)", "Value": totRegrind },
      { "Monthly Metric": "Total Qty Issued to Shop Floor (This Month)", "Value": totIssued },
      { "Monthly Metric": "Total Qty Returned to Store (This Month)", "Value": totReturned },
      { "Monthly Metric": "Total New Tools Inwarded (This Month)", "Value": totInward },
      { "Monthly Metric": "Report Generated Date", "Value": new Date().toLocaleString() }
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), `Summary_${targetMonth}`);

    // All Tools Register Sheet
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataRows), "All Tools Monthly Register");

    // Specific focus sheets
    const inUseOnly = dataRows.filter(r => r["Currently In Use"] > 0);
    const brokenOnly = dataRows.filter(r => r["Broken / Chipped (This Month)"] > 0);
    const regrindOnly = dataRows.filter(r => r["Sent to Regrind (This Month)"] > 0);
    const availableOnly = dataRows.filter(r => r["Available in Store"] > 0);

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(inUseOnly), "Tools In Use");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(availableOnly), "Tools Available");
    if (brokenOnly.length > 0) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brokenOnly), "Broken Tools (Month)");
    if (regrindOnly.length > 0) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(regrindOnly), "Sent to Regrind (Month)");

    const filename = `AI_TMS_Monthly_Register_${targetMonth}.xlsx`;
    const downloadsPath = path.resolve('C:\\Users\\Darshan\\Downloads', filename);
    XLSX.writeFile(wb, downloadsPath);
    console.log(`Excel file saved to Downloads: ${downloadsPath}`);

    await pool.end();
  } catch (err) {
    console.error('Error generating Monthly Excel:', err);
    process.exit(1);
  }
}

run();
