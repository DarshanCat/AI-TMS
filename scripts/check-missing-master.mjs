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
  const tools = ['SC 1300 110 01', 'SC 1500 030 02', 'SC 0900 130 02', 'SC 0880 045 02', 'SC 1150 050 01', 'SC 1200 114 02', 'HD 3050 160 01'];
  for (const t of tools) {
    const m = await pool.query('SELECT tool_id, name, type, storage_location FROM tool_master WHERE tool_id = $1', [t]);
    const d = await pool.query('SELECT * FROM regrind_dispatch_log WHERE tool_id = $1', [t]);
    console.log(`Tool: ${t}`);
    console.log('Master:', m.rows[0]);
    console.log('Dispatch log:', d.rows[0]);
    console.log('---');
  }
  await pool.end();
}

run().catch(console.error);
