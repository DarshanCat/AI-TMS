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
  console.log(`Processing ${dispatches.rows.length} regrind dispatch logs...`);

  let alreadyPresentCount = 0;
  let inwardedCount = 0;
  const processed = [];

  for (const r of dispatches.rows) {
    const toolId = r.tool_id;
    const qty = Number(r.qty) || 1;

    // Check inventory
    const invRes = await pool.query('SELECT tool_id, name, type, avail, inuse, wregr, atregr, owned FROM tool_inventory WHERE tool_id = $1', [toolId]);
    const inv = invRes.rows[0];

    // Check receipts in ledger
    const tx = await pool.query(
      'SELECT id, txn_type, qty FROM tool_ledger WHERE tool_id = $1 AND txn_type IN (\'RECEIPT\', \'INWARD\')',
      [toolId]
    );

    const isAlreadyPresent = (inv && inv.avail >= 1) || tx.rows.length > 0;

    if (isAlreadyPresent) {
      alreadyPresentCount++;
      processed.push({
        tool_id: toolId,
        action: 'ALREADY_INWARDED (Skipped duplicate)',
        avail: inv?.avail ?? 'N/A',
        owned: inv?.owned ?? 'N/A'
      });
    } else {
      inwardedCount++;
      // Inward this tool:
      // 1. If tool not in inventory, insert into tool_inventory
      if (!inv) {
        // Fetch from master or create
        const masterRes = await pool.query('SELECT * FROM tool_master WHERE tool_id = $1', [toolId]);
        const m = masterRes.rows[0];
        const toolName = m?.name || toolId;
        const toolType = m?.type || 'Solid Carbide';
        await pool.query(`
          INSERT INTO tool_inventory (tool_id, name, type, status, loc, avail, inuse, wregr, atregr, wscrap, scrap, owned, updated_at)
          VALUES ($1, $2, $3, 'Available', 'VSPL store', $4, 0, 0, 0, 0, 0, $4, NOW())
          ON CONFLICT (tool_id) DO UPDATE SET avail = tool_inventory.avail + $4, owned = tool_inventory.owned + $4, status = 'Available', updated_at = NOW()
        `, [toolId, toolName, toolType, qty]);
      } else {
        await pool.query(`
          UPDATE tool_inventory 
          SET avail = avail + $1,
              owned = GREATEST(owned, avail + $1 + inuse + wregr + atregr + wscrap + scrap),
              status = 'Available',
              updated_at = NOW()
          WHERE tool_id = $2
        `, [qty, toolId]);
      }

      // 2. Post RECEIPT transaction in tool_ledger
      await pool.query(`
        INSERT INTO tool_ledger (ts, tool_id, txn_type, qty, person, machine, tofrom, dc, remarks)
        VALUES (NOW(), $1, 'RECEIPT', $2, 'Store', '', $3, $4, 'Inwarded from Regrind Dispatch Log')
      `, [toolId, qty, r.vendor || 'Regrind Vendor', r.dc_no || '']);

      processed.push({
        tool_id: toolId,
        action: 'INWARDED TO STORE (RECEIPT created)',
        qtyAdded: qty,
        vendor: r.vendor
      });
    }
  }

  console.log(`Summary:`);
  console.log(`- Already Inwarded / In Store: ${alreadyPresentCount}`);
  console.log(`- Inwarded Now: ${inwardedCount}`);
  console.table(processed);

  await pool.end();
}

run().catch(console.error);
