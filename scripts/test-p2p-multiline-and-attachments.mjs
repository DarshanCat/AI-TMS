import pg from 'pg';
import { generateNotificationTemplate } from '../lib/notifications/templates.ts';

const { Pool } = pg;
const pool = new Pool({
  user: 'postgres',
  password: process.env.PGPASSWORD || 'ZdLh4BmHtp9CjG4n78Ecxvks',
  database: 'ai_tms',
  host: '34.93.139.131',
  port: 5432,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  console.log("=== STARTING P2P MULTI-LINE & ATTACHMENTS VERIFICATION ===");

  // 1. Test Attachment creation in database
  const samplePdfBase64 = "data:application/pdf;base64,JVBERi0xLjQKJcTl8uXrp...";
  const attRes = await pool.query(
    `INSERT INTO p2p_attachments (
      entity_type, entity_id, file_name, file_type, file_size, file_data, uploaded_by, created_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
    RETURNING id, file_name, file_type, file_size`,
    [
      "PR",
      "TEMP",
      "Widia_Turning_Inserts_Quotation_Nov2026.pdf",
      "application/pdf",
      128450,
      samplePdfBase64,
      "ravi.s@vijayspheroidals.onmicrosoft.com"
    ]
  );
  const attachmentId = attRes.rows[0].id;
  console.log(`✓ Test attachment inserted into p2p_attachments (ID: ${attachmentId})`);

  // 2. Test raising PR with description & attachment
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const testPrNo = `PR-TEST-${dateStr}-999`;

  // Find a valid tool in tool_master
  const masterTools = await pool.query("SELECT tool_id, name, unit_price, expected_life FROM tool_master LIMIT 2");
  if (masterTools.rows.length === 0) {
    throw new Error("No tools in tool_master!");
  }
  const tool1 = masterTools.rows[0];
  const tool2 = masterTools.rows.length > 1 ? masterTools.rows[1] : masterTools.rows[0];

  const prRes = await pool.query(
    `INSERT INTO p2p_pr (
      pr_no, tool_id, qty, required_date, reason, description, attachments, priority, requested_by, status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING_APPROVAL')
    RETURNING id, pr_no, description, attachments`,
    [
      testPrNo,
      tool1.tool_id,
      50,
      "2026-11-28",
      "Line 2 roughing inserts buffer depleted",
      "Grade IC908 / CNMG 120408 with reinforced chipbreaker for SG Iron 500/7 machining",
      JSON.stringify([
        {
          id: attachmentId,
          name: "Widia_Turning_Inserts_Quotation_Nov2026.pdf",
          url: `/api/p2p/attachments?id=${attachmentId}`,
          size: 128450,
          type: "application/pdf"
        }
      ]),
      "High",
      "ravi.s@vijayspheroidals.onmicrosoft.com"
    ]
  );
  const prId = prRes.rows[0].id;
  console.log(`✓ PR #${testPrNo} created with description & attached quotation PDF.`);

  // Link attachment to PR
  await pool.query("UPDATE p2p_attachments SET entity_id = $1 WHERE id = $2", [testPrNo, attachmentId]);

  // 3. Plant Head approves PR
  await pool.query(
    `UPDATE p2p_pr 
     SET status = 'APPROVED', approved_by = 'rajesh.l@vijayspheroidals.com', approved_at = NOW(), approval_remarks = 'Approved for purchase by Plant Head'
     WHERE id = $1`,
    [prId]
  );
  console.log(`✓ PR #${testPrNo} approved by Plant Head (Rajesh L).`);

  // 4. Accounts creates Multi-Line PO (Line 1: Tool 1, Line 2: Tool 2)
  const testPoNo = `PO-TEST-${dateStr}-999`;
  const line1Qty = 50;
  const line1Price = Number(tool1.unit_price) || 450;
  const line1Total = line1Qty * line1Price;

  const line2Qty = 20;
  const line2Price = Number(tool2.unit_price) || 850;
  const line2Total = line2Qty * line2Price;

  const grandTotal = line1Total + line2Total;

  // Insert PO header
  const poRes = await pool.query(
    `INSERT INTO p2p_po (
      po_no, pr_id, tool_id, qty, unit_price, total_price,
      vendor_name, vendor_code, vendor_rated_life, life_uom,
      delivery_terms, expected_delivery, description, attachments,
      status, placed_by, placed_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'PENDING_CEO_APPROVAL', $15, NOW())
    RETURNING id, po_no, total_price`,
    [
      testPoNo,
      prId,
      tool1.tool_id,
      line1Qty + line2Qty,
      line1Price,
      grandTotal,
      "Widia India Tooling Solutions Ltd",
      "VEND-WIDIA-01",
      2500,
      "Pieces",
      "Door Delivery - Freight Paid",
      "2026-11-30",
      "Rate as per Nov 2026 annual tooling agreement; 30-day payment cycle",
      JSON.stringify([
        {
          id: attachmentId,
          name: "Widia_Turning_Inserts_Quotation_Nov2026.pdf",
          url: `/api/p2p/attachments?id=${attachmentId}`,
          size: 128450,
          type: "application/pdf"
        }
      ]),
      "accounts@vijayspheroidals.com"
    ]
  );
  const poId = poRes.rows[0].id;
  console.log(`✓ Multi-line PO #${testPoNo} created (ID: ${poId}, Grand Total: ₹${grandTotal}).`);

  // Insert PO Line items
  await pool.query(
    `INSERT INTO p2p_po_items (po_id, pr_id, tool_id, tool_name, qty, unit_price, total_price, vendor_rated_life, life_uom, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [poId, prId, tool1.tool_id, tool1.name, line1Qty, line1Price, line1Total, 2500, "Pieces", "From PR #" + testPrNo]
  );
  await pool.query(
    `INSERT INTO p2p_po_items (po_id, pr_id, tool_id, tool_name, qty, unit_price, total_price, vendor_rated_life, life_uom, notes)
     VALUES ($1, NULL, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [poId, tool2.tool_id, tool2.name, line2Qty, line2Price, line2Total, 1500, "Pieces", "Additional shopfloor buffer"]
  );

  const poItems = await pool.query("SELECT * FROM p2p_po_items WHERE po_id = $1 ORDER BY id ASC", [poId]);
  console.log(`✓ Stored ${poItems.rows.length} lines in p2p_po_items for PO #${testPoNo}:`);
  console.table(poItems.rows.map(r => ({ id: r.id, tool_id: r.tool_id, qty: r.qty, unit_price: r.unit_price, total_price: r.total_price })));

  // 5. Test CEO Email Template Generation
  const emailTemplate = generateNotificationTemplate("PO_SUBMITTED_FOR_APPROVAL", {
    id: poId,
    po_no: testPoNo,
    pr_no: testPrNo,
    vendor_name: "Widia India Tooling Solutions Ltd",
    total_price: grandTotal,
    placed_by: "Accounts Team (accounts@vijayspheroidals.com)",
    expected_delivery: "2026-11-30",
    description: "Rate as per Nov 2026 annual tooling agreement; 30-day payment cycle",
    attachments: [
      {
        id: attachmentId,
        name: "Widia_Turning_Inserts_Quotation_Nov2026.pdf",
        url: `/api/p2p/attachments?id=${attachmentId}`,
        size: 128450,
      }
    ],
    items: poItems.rows
  });

  console.log("✓ CEO Notification Subject:", emailTemplate.subject);
  if (!emailTemplate.html.includes("PO Line Items") || !emailTemplate.html.includes("Widia_Turning_Inserts_Quotation_Nov2026.pdf")) {
    throw new Error("CEO Email HTML template missing line items or attachment links!");
  }
  console.log("✓ CEO Email HTML correctly contains Line Items table and Quotation Attachment download link!");

  // 6. CEO Approves PO
  await pool.query(
    `UPDATE p2p_po 
     SET status = 'APPROVED_BY_CEO', ceo_approved_by = 'aravind.gurudev@vijayspheroidals.com', ceo_approved_at = NOW(), ceo_remarks = 'Commercial terms and quotation authorized for PO placement'
     WHERE id = $1`,
    [poId]
  );
  console.log(`✓ PO #${testPoNo} approved by CEO & MD (Aravind Gurudev).`);

  // Clean up test records
  await pool.query("DELETE FROM p2p_po_items WHERE po_id = $1", [poId]);
  await pool.query("DELETE FROM p2p_po WHERE id = $1", [poId]);
  await pool.query("DELETE FROM p2p_pr WHERE id = $1", [prId]);
  await pool.query("DELETE FROM p2p_attachments WHERE id = $1", [attachmentId]);
  console.log("✓ Cleaned up test records from database.");

  await pool.end();
  console.log("=== ALL P2P MULTI-LINE & ATTACHMENTS TESTS PASSED SUCCESSFULLY! ===");
}

main().catch(err => {
  console.error("Test error:", err);
  process.exit(1);
});
