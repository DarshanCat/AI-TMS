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
  console.log('Total dispatch logs in regrind_dispatch_log:', dispatches.rows.length);

  const inventorySummary = await pool.query('SELECT SUM(atregr) as total_atregr, SUM(wregr) as total_wregr FROM tool_inventory');
  console.log('Inventory currently says: atregr =', inventorySummary.rows[0].total_atregr, 'wregr =', inventorySummary.rows[0].total_wregr);

  let inStoreOrReceived = 0;
  let notInStore = 0;
  const list = [];

  for (const r of dispatches.rows) {
    const toolId = r.tool_id;
    const qty = Number(r.qty) || 1;
    const invRes = await pool.query('SELECT avail, inuse, wregr, atregr, owned FROM tool_inventory WHERE tool_id = $1', [toolId]);
    const inv = invRes.rows[0];

    const receipts = await pool.query('SELECT id, ts, txn_type, qty FROM tool_ledger WHERE tool_id = $1 AND txn_type IN (\'RECEIPT\', \'INWARD\') ORDER BY ts DESC', [toolId]);

    const isAlreadyPresent = (inv && inv.avail >= qty) || receipts.rows.length > 0;
    if (isAlreadyPresent) {
      inStoreOrReceived++;
    } else {
      notInStore++;
    }

    list.push({
      logId: r.id,
      toolId,
      qty,
      vendor: r.vendor,
      dcNo: r.dc_no,
      invAvail: inv ? inv.avail : 'NO_INV',
      invAtregr: inv ? inv.atregr : 'NO_INV',
      invOwned: inv ? inv.owned : 'NO_INV',
      receiptsCount: receipts.rows.length,
      isAlreadyPresent
    });
  }

  console.log('Already Present / Inwarded:', inStoreOrReceived);
  console.log('Not yet inwarded (or missing):', notInStore);
  console.table(list);

  await pool.end();
}

run().catch(console.error);
