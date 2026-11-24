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
  const testId = 'TEST-REGRIND-TOOL-01';

  // 1. Setup test tool with 60 base expected life and 40 current life
  await pool.query(`
    INSERT INTO tool_master (
      tool_id, name, type, storage_location, expected_life, base_expected_life, current_life, max_regrind, regrind_count
    ) VALUES (
      $1, 'Test Carbide Drill 12mm', 'Solid Carbide', 'VSPL store', 60, 60, 40, 2, 0
    ) ON CONFLICT (tool_id) DO UPDATE SET
      expected_life = 60,
      base_expected_life = 60,
      current_life = 40,
      regrind_count = 0;
  `, [testId]);

  await pool.query(`
    INSERT INTO tool_inventory (
      tool_id, name, type, loc, status, avail, inuse, wregr, atregr, wscrap, scrap, owned, expected_life, base_expected_life, life
    ) VALUES (
      $1, 'Test Carbide Drill 12mm', 'Solid Carbide', 'VSPL store', 'At Regrind', 0, 0, 0, 1, 0, 0, 1, 60, 60, 40
    ) ON CONFLICT (tool_id) DO UPDATE SET
      avail = 0, atregr = 1, expected_life = 60, base_expected_life = 60, life = 40;
  `, [testId]);

  console.log("BEFORE Regrind Receipt:");
  const before = await pool.query("SELECT tool_id, expected_life, base_expected_life, current_life, regrind_count FROM tool_master WHERE tool_id = $1", [testId]);
  console.log(before.rows[0]);

  // 2. Call apply_transaction for RECEIPT
  const res = await pool.query(`
    SELECT apply_transaction(
      p_tool_id := $1,
      p_txn_type := 'RECEIPT',
      p_qty := 1,
      p_person := 'Tool Engineer',
      p_tofrom := 'Sri Ram cutting tools',
      p_dc := 'DC-101',
      p_life := 60,
      d_atregr := -1,
      d_avail := 1
    );
  `, [testId]);
  console.log("apply_transaction result:", res.rows[0]);

  console.log("AFTER Regrind Receipt:");
  const after = await pool.query("SELECT tool_id, expected_life, base_expected_life, current_life, regrind_count FROM tool_master WHERE tool_id = $1", [testId]);
  console.log(after.rows[0]);

  const afterInv = await pool.query("SELECT tool_id, avail, atregr, expected_life, base_expected_life, life FROM tool_inventory WHERE tool_id = $1", [testId]);
  console.log("Inventory after:", afterInv.rows[0]);

  // 3. Clean up test tool
  await pool.query("DELETE FROM tool_ledger WHERE tool_id = $1", [testId]);
  await pool.query("DELETE FROM tool_inventory WHERE tool_id = $1", [testId]);
  await pool.query("DELETE FROM tool_master WHERE tool_id = $1", [testId]);
  console.log("Cleaned up test tool.");

  await pool.end();
}
run().catch(console.error);
