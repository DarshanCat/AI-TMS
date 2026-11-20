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
  const r = await pool.query(`
    SELECT pg_get_functiondef(oid) 
    FROM pg_proc 
    WHERE proname = 'apply_transaction'
  `);
  console.log(r.rows[0]?.pg_get_functiondef);
  await pool.end();
}

run().catch(console.error);
