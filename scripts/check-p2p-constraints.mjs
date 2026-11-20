import pg from 'pg';
const pool = new pg.Pool({
  host: '34.93.139.131', port: 5432, database: 'ai_tms', user: 'postgres', password: 'ZdLh4BmHtp9CjG4n78Ecxvks', ssl: { rejectUnauthorized: false }
});

async function checkP2PConstraints() {
  const poConstraints = await pool.query(`
    SELECT conname, pg_get_constraintdef(oid) 
    FROM pg_constraint 
    WHERE conrelid = 'p2p_po'::regclass
  `);
  console.log("=== p2p_po constraints ===");
  console.table(poConstraints.rows);

  const grnConstraints = await pool.query(`
    SELECT conname, pg_get_constraintdef(oid) 
    FROM pg_constraint 
    WHERE conrelid = 'p2p_grn'::regclass
  `);
  console.log("=== p2p_grn constraints ===");
  console.table(grnConstraints.rows);

  await pool.end();
}

checkP2PConstraints().catch(console.error);
