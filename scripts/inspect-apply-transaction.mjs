import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  user: 'postgres',
  password: 'ZdLh4BmHtp9CjG4n78Ecxvks',
  database: 'ai_tms',
  host: '34.93.139.131',
  port: 5432,
  ssl: { rejectUnauthorized: false },
});

async function run() {
  const func = await pool.query(`
    SELECT prosrc FROM pg_proc WHERE proname = 'apply_transaction';
  `);
  if (func.rows.length > 0) {
    console.log("apply_transaction definition:\n", func.rows[0].prosrc);
  } else {
    console.log("apply_transaction not found");
  }
  await pool.end();
}
run().catch(console.error);
