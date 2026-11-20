import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  host: '34.93.139.131',
  port: 5432,
  database: 'ai_tms',
  user: 'postgres',
  password: 'ZdLh4BmHtp9CjG4n78Ecxvks',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const dispatches = await pool.query('SELECT * FROM regrind_dispatch_log ORDER BY id ASC');
  const missing = [];
  for (const r of dispatches.rows) {
    const inv = await pool.query('SELECT avail, inuse, wregr, atregr, owned FROM tool_inventory WHERE tool_id = $1', [r.tool_id]);
    const tx = await pool.query('SELECT id, txn_type, qty FROM tool_ledger WHERE tool_id = $1 AND txn_type IN (\'RECEIPT\', \'INWARD\')', [r.tool_id]);
    const isPresent = (inv.rows[0] && inv.rows[0].avail >= 1) || tx.rows.length > 0;
    if (!isPresent) {
      const master = await pool.query('SELECT tool_id, name, type FROM tool_master WHERE tool_id = $1', [r.tool_id]);
      missing.push({
        logId: r.id,
        toolId: r.tool_id,
        name: master.rows[0]?.name || 'Not in master',
        vendor: r.vendor,
        dcNo: r.dc_no,
        inMaster: master.rows.length > 0,
        inInventory: inv.rows.length > 0,
        avail: inv.rows[0]?.avail ?? 0,
        owned: inv.rows[0]?.owned ?? 0
      });
    }
  }
  console.log('--- 8 PENDING DISPATCH LOGS ---');
  console.table(missing);
  await pool.end();
}

run().catch(console.error);
