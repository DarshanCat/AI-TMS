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
  console.log('--- Starting Regrind Inward & Reconciliation ---');

  // 1. Create backup table if not exists and copy all rows
  await pool.query(`
    CREATE TABLE IF NOT EXISTS regrind_dispatch_log_backup (
      backup_id SERIAL PRIMARY KEY,
      id TEXT,
      tool_id TEXT,
      event_date TIMESTAMP WITH TIME ZONE,
      qty TEXT,
      vendor TEXT,
      dc_no TEXT,
      sent_by TEXT,
      remarks TEXT,
      archived_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);

  await pool.query(`
    INSERT INTO regrind_dispatch_log_backup (id, tool_id, event_date, qty, vendor, dc_no, sent_by, remarks)
    SELECT id, tool_id, event_date, qty, vendor, dc_no, sent_by, remarks
    FROM regrind_dispatch_log;
  `);

  const backupCount = await pool.query('SELECT count(*) FROM regrind_dispatch_log_backup');
  console.log(`Backed up ${backupCount.rows[0].count} records into regrind_dispatch_log_backup.`);

  // 2. Fetch all 54 rows
  const dispatches = await pool.query('SELECT * FROM regrind_dispatch_log ORDER BY id::int ASC');
  console.log(`Auditing ${dispatches.rows.length} logs in regrind_dispatch_log...`);

  const newlyInwarded = [];
  const alreadyInwarded = [];

  for (const r of dispatches.rows) {
    const toolId = r.tool_id;
    const qty = Math.max(1, Number(r.qty) || 1);

    // Check inventory
    const invRes = await pool.query('SELECT * FROM tool_inventory WHERE tool_id = $1', [toolId]);
    const inv = invRes.rows[0];

    if (!inv) {
      // 1. Tool completely missing from tool_inventory -> Inward it now!
      const masterRes = await pool.query('SELECT * FROM tool_master WHERE tool_id = $1', [toolId]);
      const m = masterRes.rows[0];
      const toolName = m?.name || toolId;
      const toolType = m?.type || 'Solid Carbide';
      const loc = m?.storage_location || 'VSPL store';

      await pool.query(`
        INSERT INTO tool_inventory (tool_id, name, type, status, loc, avail, inuse, wregr, atregr, wscrap, scrap, owned, updated_at)
        VALUES ($1, $2, $3, 'Available', $4, $5, 0, 0, 0, 0, 0, $5, NOW())
      `, [toolId, toolName, toolType, loc, qty]);

      // Add to tool_ledger as RECEIPT
      const ledgerRes = await pool.query(`
        INSERT INTO tool_ledger (ts, tool_id, txn_type, qty, person, machine, tofrom, dc, remarks)
        VALUES (NOW(), $1, 'RECEIPT', $2, 'Store', '', $3, $4, 'Inwarded from Regrind Dispatch Log')
        RETURNING id
      `, [toolId, qty, r.vendor || 'Regrind Vendor', r.dc_no || '']);

      newlyInwarded.push({
        tool_id: toolId,
        name: toolName,
        qty,
        vendor: r.vendor,
        dc_no: r.dc_no,
        ledger_tx_id: ledgerRes.rows[0].id,
        action: 'CREATED_INVENTORY_AND_INWARDED'
      });
    } else if (inv.avail === 0 && inv.inuse === 0 && inv.atregr === 0 && inv.wregr === 0) {
      // Inventory exists but has 0 stock anywhere -> replenish
      await pool.query(`
        UPDATE tool_inventory 
        SET avail = $1, owned = GREATEST(owned, $1), status = 'Available', updated_at = NOW()
        WHERE tool_id = $2
      `, [qty, toolId]);

      const ledgerRes = await pool.query(`
        INSERT INTO tool_ledger (ts, tool_id, txn_type, qty, person, machine, tofrom, dc, remarks)
        VALUES (NOW(), $1, 'RECEIPT', $2, 'Store', '', $3, $4, 'Inwarded from Regrind Dispatch Log')
        RETURNING id
      `, [toolId, qty, r.vendor || 'Regrind Vendor', r.dc_no || '']);

      newlyInwarded.push({
        tool_id: toolId,
        name: inv.name,
        qty,
        vendor: r.vendor,
        dc_no: r.dc_no,
        ledger_tx_id: ledgerRes.rows[0].id,
        action: 'REPLENISHED_AVAILABLE_STOCK'
      });
    } else {
      // Already present in stock (either available in store or currently in use)
      alreadyInwarded.push({
        tool_id: toolId,
        name: inv.name,
        avail: inv.avail,
        inuse: inv.inuse,
        owned: inv.owned,
        action: 'ALREADY_INWARDED'
      });
    }
  }

  console.log(`\n=== Newly Inwarded Tools (${newlyInwarded.length}) ===`);
  console.table(newlyInwarded);

  console.log(`\n=== Already Inwarded Tools (${alreadyInwarded.length}) ===`);
  console.log(`Total count already in stock/circulation: ${alreadyInwarded.length}`);

  // 3. Clear regrind_dispatch_log so the 54 logs are marked inwarded and cleared
  const deleteRes = await pool.query('DELETE FROM regrind_dispatch_log');
  console.log(`\nCleared ${deleteRes.rowCount} rows from regrind_dispatch_log.`);

  // 4. Verify count in regrind_dispatch_log
  const remainingCount = await pool.query('SELECT count(*) FROM regrind_dispatch_log');
  console.log(`Remaining logs in regrind_dispatch_log: ${remainingCount.rows[0].count}`);

  await pool.end();
  console.log('--- Done ---');
}

run().catch(console.error);
