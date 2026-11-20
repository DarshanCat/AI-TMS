import pg from 'pg';
const pool = new pg.Pool({
  host: '34.93.139.131', port: 5432, database: 'ai_tms', user: 'postgres', password: 'ZdLh4BmHtp9CjG4n78Ecxvks', ssl: { rejectUnauthorized: false }
});
async function chk() {
  const chkRole = await pool.query(`
    SELECT conname, pg_get_constraintdef(oid) 
    FROM pg_constraint 
    WHERE conrelid = 'app_users'::regclass
  `);
  console.table(chkRole.rows);

  const cols = await pool.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'app_users'
  `);
  console.table(cols.rows);

  await pool.end();
}
chk();
