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
  const res = await pool.query(`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `);
  const tables = {};
  for (const r of res.rows) {
    if (!tables[r.table_name]) tables[r.table_name] = [];
    tables[r.table_name].push(`${r.column_name} (${r.data_type})`);
  }
  console.log(JSON.stringify(tables, null, 2));
  await pool.end();
}
run().catch(console.error);
