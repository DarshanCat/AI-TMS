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
    console.log('Connecting to database...');
    const res = await pool.query(`
      SELECT 
        m.tool_id,
        m.name,
        m.type,
        m.storage_location,
        m.vendor,
        m.unit_price,
        COALESCE(i.avail, 0) AS avail,
        COALESCE(i.inuse, 0) AS inuse,
        COALESCE(i.wregr, 0) AS wregr,
        COALESCE(i.atregr, 0) AS atregr,
        COALESCE(i.wscrap, 0) AS wscrap,
        COALESCE(i.scrap, 0) AS scrap,
        COALESCE(i.owned, 0) AS owned,
        i.status,
        i.life
      FROM tool_master m
      LEFT JOIN tool_inventory i ON m.tool_id = i.tool_id
      ORDER BY m.tool_id ASC
    `);

    console.log(`Fetched ${res.rows.length} tools.`);

    let sumAvailable = 0;
    let sumInUse = 0;
    let sumWaitingRegrind = 0;
    let sumAtRegrind = 0;
    let sumWaitingScrap = 0;
    let sumScrapped = 0;
    let sumTotalStock = 0;

    const dataRows = res.rows.map(r => {
      const avail = Number(r.avail) || 0;
      const inUse = Number(r.inuse) || 0;
      const wRegr = Number(r.wregr) || 0;
      const atRegr = Number(r.atregr) || 0;
      const wScrap = Number(r.wscrap) || 0;
      const scrap = Number(r.scrap) || 0;
      const total = Number(r.owned) || (avail + inUse + wRegr + atRegr + wScrap + scrap);

      sumAvailable += avail;
      sumInUse += inUse;
      sumWaitingRegrind += wRegr;
      sumAtRegrind += atRegr;
      sumWaitingScrap += wScrap;
      sumScrapped += scrap;
      sumTotalStock += total;

      return {
        "Tool ID": r.tool_id,
        "Tool Name": r.name || "—",
        "Tool Type / Category": r.type || "—",
        "Storage Location": r.storage_location || "VSPL store",
        "Vendor / Supplier": r.vendor || "—",
        "Unit Price (INR)": r.unit_price ?? "—",
        "Status": r.status || (avail > 0 ? "Available" : inUse > 0 ? "In Use" : "Scrapped"),
        "Available in Store": avail,
        "In Use on Shop Floor": inUse,
        "Waiting Regrind": wRegr,
        "At Regrind Vendor": atRegr,
        "Waiting Scrap": wScrap,
        "Scrapped": scrap,
        "Total Owned Stock": total,
        "Tool Life Run": r.life ?? "—"
      };
    });

    console.log('Summary Stats:');
    console.log('Available in Store:', sumAvailable);
    console.log('In Use:', sumInUse);
    console.log('Waiting Regrind:', sumWaitingRegrind);
    console.log('At Regrind Vendor:', sumAtRegrind);
    console.log('Scrapped:', sumScrapped);
    console.log('Total Stock:', sumTotalStock);

    // Filter sheets
    const inUseOnly = dataRows.filter(r => r["In Use on Shop Floor"] > 0);
    const availableOnly = dataRows.filter(r => r["Available in Store"] > 0);

    const wb = XLSX.utils.book_new();

    // Summary Sheet
    const summaryData = [
      { "Metric": "Total Unique Tools in Master", "Count": res.rows.length },
      { "Metric": "Total Available in Store (Ready to Use)", "Count": sumAvailable },
      { "Metric": "Total In Use on Shop Floor (Running)", "Count": sumInUse },
      { "Metric": "Total in Regrind Loop (Waiting + Vendor)", "Count": sumWaitingRegrind + sumAtRegrind },
      { "Metric": "Total Waiting Scrap", "Count": sumWaitingScrap },
      { "Metric": "Total Scrapped Quantity", "Count": sumScrapped },
      { "Metric": "Total Stock (All Tools)", "Count": sumTotalStock },
      { "Metric": "Report Generated Date", "Count": new Date().toLocaleString() }
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, "Summary Overview");

    // All Inventory Sheet
    const wsAll = XLSX.utils.json_to_sheet(dataRows);
    XLSX.utils.book_append_sheet(wb, wsAll, "All Tools Inventory");

    // In Use Sheet
    const wsInUse = XLSX.utils.json_to_sheet(inUseOnly);
    XLSX.utils.book_append_sheet(wb, wsInUse, "Tools In Use");

    // Available Sheet
    const wsAvailable = XLSX.utils.json_to_sheet(availableOnly);
    XLSX.utils.book_append_sheet(wb, wsAvailable, "Tools Available");

    // Write file to current dir and downloads
    const filename = `AI_TMS_Tools_Available_and_InUse_${new Date().toISOString().slice(0, 10)}.xlsx`;
    const outputPath = path.resolve(filename);
    XLSX.writeFile(wb, outputPath);
    console.log(`Excel file written successfully to: ${outputPath}`);

    // Also copy to Downloads if possible
    const downloadsPath = path.resolve('C:\\Users\\Darshan\\Downloads', filename);
    XLSX.writeFile(wb, downloadsPath);
    console.log(`Excel file also copied directly to Downloads: ${downloadsPath}`);

    // Also copy to public/ so users can download it directly from browser
    const publicPath = path.resolve('public', 'reports', filename);
    // ensure dir
    import('fs').then(fs => {
      if (!fs.existsSync(path.resolve('public', 'reports'))) {
        fs.mkdirSync(path.resolve('public', 'reports'), { recursive: true });
      }
      XLSX.writeFile(wb, publicPath);
      console.log(`Excel file saved to web public folder: ${publicPath}`);
    });

    await pool.end();
  } catch (err) {
    console.error('Error generating Excel file:', err);
    process.exit(1);
  }
}

run();
