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
  const tools = ['SC 0800 045 02', 'SC 1200 060 02', 'SC 1400 075 01', 'SC 1150 250 01', 'SC 0850 035 02', 'SC 0880 160 01', 'SC 0680 035 01'];
  for (const t of tools) {
    const tx = await pool.query('SELECT id, ts, txn_type, qty, person, machine, tofrom FROM tool_ledger WHERE tool_id = $1', [t]);
    const inv = await pool.query('SELECT * FROM tool_inventory WHERE tool_id = $1', [t]);
    console.log(`Tool: ${t}`);
    console.log('Inventory:', inv.rows[0]);
    console.log('Ledger txns:', tx.rows);
    console.log('--------------------------------------------------');
  }
  await pool.end();
}

run().catch(console.error);
