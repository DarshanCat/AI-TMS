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
  const email = 'data.analyst@vijayspheroidals.com';
  console.log(`Setting ${email} as super_admin...`);
  const res = await pool.query(
    "UPDATE app_users SET role = 'super_admin' WHERE LOWER(email) = LOWER($1) RETURNING id, email, name, role, is_active",
    [email]
  );
  console.log('Result:', res.rows);

  const all = await pool.query("SELECT id, email, name, role, is_active FROM app_users ORDER BY role ASC");
  console.log('All Users:');
  console.table(all.rows);

  await pool.end();
}

run().catch(console.error);
