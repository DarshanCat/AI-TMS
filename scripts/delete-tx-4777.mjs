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
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Fetch TX-4777
    const txnRes = await client.query('SELECT * FROM tool_ledger WHERE id = 4777');
    if (txnRes.rows.length === 0) {
      console.log('TX-4777 not found or already deleted!');
      await client.query('ROLLBACK');
      return;
    }
    const txn = txnRes.rows[0];
    console.log('Target transaction to delete:', txn);

    // 2. Delete TX-4777 from tool_ledger
    await client.query('DELETE FROM tool_ledger WHERE id = 4777');
    console.log('Deleted TX-4777 from tool_ledger.');

    // 3. Update tool_inventory for MI SEKN1504AFTN 01
    const updateRes = await client.query(`
      UPDATE tool_inventory
      SET avail = GREATEST(0, avail - $1),
          owned = GREATEST(0, owned - $1),
          updated_at = NOW()
      WHERE tool_id = $2
      RETURNING tool_id, name, avail, inuse, wregr, atregr, owned
    `, [txn.qty, txn.tool_id]);

    console.log('Updated inventory stock balance:', updateRes.rows[0]);

    await client.query('COMMIT');
    console.log('Transaction COMMITTED successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error during deletion:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
