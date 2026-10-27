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
  const ids = ['86702-1900', 'BRAZED COATED T21A R CAVITY TOOL', 'BURNISHING TOOLS'];
  for (const id of ids) {
    const resM = await pool.query('SELECT * FROM tool_master WHERE tool_id = $1', [id]);
    const resI = await pool.query('SELECT * FROM tool_inventory WHERE tool_id = $1', [id]);
    const resL = await pool.query('SELECT count(*) FROM tool_ledger WHERE tool_id = $1', [id]);
    console.log(id, 'in master:', resM.rowCount, 'in inv:', resI.rowCount, 'ledger txns:', resL.rows[0].count);
    if (resI.rowCount > 0) {
      console.log('   inv details:', resI.rows[0]);
    }
  }
  await pool.end();
}
run().catch(console.error);
