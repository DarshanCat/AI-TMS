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
  const res = await pool.query('SELECT * FROM regrind_dispatch_log ORDER BY id::int ASC');
  console.log('Total regrind dispatch logs:', res.rows.length);

  const missingFromInv = [];
  const zeroAvail = [];
  const hasAvail = [];

  for (const r of res.rows) {
    const invRes = await pool.query('SELECT * FROM tool_inventory WHERE tool_id = $1', [r.tool_id]);
    const inv = invRes.rows[0];
    if (!inv) {
      missingFromInv.push({ id: r.id, tool_id: r.tool_id, qty: Number(r.qty) || 1, vendor: r.vendor });
    } else if (inv.avail === 0) {
      zeroAvail.push({ id: r.id, tool_id: r.tool_id, qty: Number(r.qty) || 1, avail: inv.avail, inuse: inv.inuse, owned: inv.owned, vendor: r.vendor });
    } else {
      hasAvail.push({ id: r.id, tool_id: r.tool_id, qty: Number(r.qty) || 1, avail: inv.avail, inuse: inv.inuse, owned: inv.owned });
    }
  }

  console.log(`\n=== 1. Missing from tool_inventory entirely (${missingFromInv.length}) ===`);
  console.table(missingFromInv);

  console.log(`\n=== 2. Present in tool_inventory but avail = 0 (${zeroAvail.length}) ===`);
  console.table(zeroAvail);

  console.log(`\n=== 3. Present in tool_inventory with avail > 0 (${hasAvail.length}) ===`);
  console.log(`Count: ${hasAvail.length}`);
  console.table(hasAvail.slice(0, 10));

  await pool.end();
}

run().catch(console.error);
