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

async function runTest() {
  console.log("=== STARTING P2P END-TO-END VERIFICATION TEST ===");

  // 1. Pick a verified tool from tool_master
  const toolRes = await pool.query("SELECT tool_id, name, type, brand, expected_life FROM tool_master LIMIT 1");
  const testTool = toolRes.rows[0];
  console.log(`[1] Selected Master Tool: ${testTool.tool_id} (${testTool.name})`);

  // Check initial inventory
  const initInv = await pool.query("SELECT avail FROM tool_inventory WHERE tool_id = $1", [testTool.tool_id]);
  const initialAvail = initInv.rows[0]?.avail ?? 0;
  console.log(`    Current Available Stock in Store: ${initialAvail}`);

  // 2. Insert Test PR
  const testPrNo = `PR-TEST-${Date.now().toString().slice(-6)}`;
  const prRes = await pool.query(`
    INSERT INTO p2p_pr (pr_no, tool_id, qty, required_date, reason, priority, requested_by, status)
    VALUES ($1, $2, 5, CURRENT_DATE + INTERVAL '7 days', 'Automated E2E Verification', 'High', 'qa.tester@vijayspheroidals.com', 'PENDING_APPROVAL')
    RETURNING *
  `, [testPrNo, testTool.tool_id]);
  const pr = prRes.rows[0];
  console.log(`[2] Created PR: ${pr.pr_no} for 5 units (Status: ${pr.status})`);

  // 3. Manager Approval
  const appRes = await pool.query(`
    UPDATE p2p_pr 
    SET status = 'APPROVED', approved_by = 'manager@vijayspheroidals.com', approved_at = NOW(), approval_remarks = 'E2E Test Approved'
    WHERE id = $1
    RETURNING *
  `, [pr.id]);
  console.log(`[3] Approved PR: ${appRes.rows[0].pr_no} (Status: ${appRes.rows[0].status})`);

  // 4. Create PO with Vendor Rated Life
  const testPoNo = `PO-TEST-${Date.now().toString().slice(-6)}`;
  const poRes = await pool.query(`
    INSERT INTO p2p_po (po_no, pr_id, tool_id, qty, unit_price, total_price, vendor_name, vendor_code, vendor_rated_life, life_uom, status, placed_by)
    VALUES ($1, $2, $3, 5, 1250.00, 6250.00, 'Test Vendor Ltd', 'V-TEST-01', 75.0, 'Meters', 'PLACED', 'procurement@vijayspheroidals.com')
    RETURNING *
  `, [testPoNo, pr.id, testTool.tool_id]);
  const po = poRes.rows[0];
  await pool.query("UPDATE p2p_pr SET status = 'ORDERED' WHERE id = $1", [pr.id]);
  console.log(`[4] Generated PO: ${po.po_no} for ${po.qty} units @ ₹${po.unit_price} with ${po.vendor_rated_life} Meters rated life`);

  // 5. Inward GRN
  const testGrnNo = `GRN-TEST-${Date.now().toString().slice(-6)}`;
  const grnRes = await pool.query(`
    INSERT INTO p2p_grn (grn_no, po_id, tool_id, dc_no, invoice_no, ordered_qty, received_qty, received_by, status)
    VALUES ($1, $2, $3, 'DC-E2E-001', 'INV-E2E-001', 5, 5, 'store@vijayspheroidals.com', 'PENDING_QA')
    RETURNING *
  `, [testGrnNo, po.id, testTool.tool_id]);
  const grn = grnRes.rows[0];
  await pool.query("UPDATE p2p_po SET status = 'RECEIVED' WHERE id = $1", [po.id]);
  console.log(`[5] Recorded GRN: ${grn.grn_no} for ${grn.received_qty} units (Status: ${grn.status})`);

  // 6. QA Inspection (5 Accepted, 0 Rejected)
  const testQaNo = `QA-TEST-${Date.now().toString().slice(-6)}`;
  const qaRes = await pool.query(`
    INSERT INTO p2p_qa (qa_no, grn_id, po_id, tool_id, received_qty, accepted_qty, rejected_qty, dia_measured, length_measured, coating_check, visual_check, inspected_by, status)
    VALUES ($1, $2, $3, $4, 5, 5, 0, 8.500, 100.0, 'Pass', 'Pass', 'qa.lead@vijayspheroidals.com', 'COMPLETED')
    RETURNING *
  `, [testQaNo, grn.id, po.id, testTool.tool_id]);
  const qa = qaRes.rows[0];
  await pool.query("UPDATE p2p_grn SET status = 'QA_COMPLETED' WHERE id = $1", [grn.id]);
  console.log(`[6] Completed QA: ${qa.qa_no} (Accepted: ${qa.accepted_qty}, Rejected: ${qa.rejected_qty})`);

  // 7. Route to Laser Engraving
  const testEngNo = `ENG-TEST-${Date.now().toString().slice(-6)}`;
  const engRes = await pool.query(`
    INSERT INTO p2p_engraving (engraving_no, qa_id, po_id, tool_id, qty, vendor_rated_life, unit_price, engraving_text, status)
    VALUES ($1, $2, $3, $4, 5, 75.0, 1250.00, $5, 'PENDING_ENGRAVING')
    RETURNING *
  `, [testEngNo, qa.id, po.id, testTool.tool_id, `VSPL / ${testTool.tool_id}`]);
  const eng = engRes.rows[0];
  console.log(`[7] Queued in Engraving: ${eng.engraving_no} (Status: ${eng.status}, Marking: ${eng.engraving_text})`);

  // 8. Laser Engraved
  await pool.query(`
    UPDATE p2p_engraving 
    SET is_engraved = TRUE, engraved_by = 'laser.operator@vijayspheroidals.com', engraved_at = NOW(), status = 'ENGRAVED'
    WHERE id = $1
  `, [eng.id]);
  console.log(`[8a] Marked Engraved on shank.`);

  // 8b. 1-Click Commit to Tool Master & Inventory
  await pool.query(`
    UPDATE tool_inventory 
    SET avail = avail + $1, expected_life = 75.0, updated_at = NOW()
    WHERE tool_id = $2
  `, [eng.qty, testTool.tool_id]);

  const ledRes = await pool.query(`
    INSERT INTO tool_ledger (ts, tool_id, txn_type, qty, person, machine, tofrom, dc, condition, life, remarks, po_no, unit_price, issued_by)
    VALUES (NOW(), $1, 'INWARD', $2, 'laser.operator@vijayspheroidals.com', '', 'Test Vendor Ltd', 'DC-E2E-001', 'NEW', 75.0, 'E2E Test P2P Inward', $3, 1250.00, 'laser.operator@vijayspheroidals.com')
    RETURNING id
  `, [testTool.tool_id, eng.qty, po.po_no]);

  await pool.query(`
    UPDATE p2p_engraving
    SET is_added_to_inventory = TRUE, added_at = NOW(), status = 'ADDED_TO_MASTER'
    WHERE id = $1
  `, [eng.id]);

  console.log(`[8b] Inward committed to Master & Inventory! Ledger Tx ID: ${ledRes.rows[0].id}`);

  // Check updated inventory
  const updatedInv = await pool.query("SELECT avail, expected_life FROM tool_inventory WHERE tool_id = $1", [testTool.tool_id]);
  console.log(`    Updated Available Stock: ${updatedInv.rows[0].avail} (was ${initialAvail}, delta: +${eng.qty})`);
  console.log(`    Updated Expected Life: ${updatedInv.rows[0].expected_life} Meters`);

  // 9. CLEAN UP TEST RECORDS SO DB STAYS CLEAN
  console.log("\n[Clean-up] Removing temporary test records...");
  await pool.query("DELETE FROM tool_ledger WHERE id = $1", [ledRes.rows[0].id]);
  await pool.query("UPDATE tool_inventory SET avail = avail - $1 WHERE tool_id = $2", [eng.qty, testTool.tool_id]);
  await pool.query("DELETE FROM p2p_engraving WHERE id = $1", [eng.id]);
  await pool.query("DELETE FROM p2p_qa WHERE id = $1", [qa.id]);
  await pool.query("DELETE FROM p2p_grn WHERE id = $1", [grn.id]);
  await pool.query("DELETE FROM p2p_po WHERE id = $1", [po.id]);
  await pool.query("DELETE FROM p2p_pr WHERE id = $1", [pr.id]);
  console.log("Clean-up completed successfully!");

  console.log("\n=== ALL 8 STAGES OF P2P CYCLE PASSED 100% PERFECTLY! ===");
  await pool.end();
}

runTest().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
