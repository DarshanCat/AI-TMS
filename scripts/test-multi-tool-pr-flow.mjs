import { config } from "dotenv";
config();
import { query, queryOne } from "../lib/db.ts";

async function run() {
  console.log("=== TESTING MULTI-TOOL SINGLE-VENDOR PR WORKFLOW ===");

  // 1. Pick a vendor and 2 tools from tool_master
  const tools = await query(
    "SELECT tool_id, name, vendor AS default_vendor, unit_price AS default_price FROM tool_master LIMIT 2"
  );
  if (tools.length < 2) {
    throw new Error("Need at least 2 tools in tool_master to test multi-tool PR");
  }
  console.log("Found master tools:", tools.map(t => `${t.tool_id} (${t.name})`));

  const vendorName = "CERATIZET Cutting Technologies";
  const quotationNo = "QT-TEST-2026-MULTI";
  const quotationDate = "2026-11-21";
  const prNo = `PR-TEST-${Date.now()}`;

  const item1 = {
    tool_id: tools[0].tool_id,
    tool_name: tools[0].name,
    qty: 10,
    unit_price: 450.00,
    total_price: 4500.00,
    notes: "Machining line 1 roughing",
  };
  const item2 = {
    tool_id: tools[1].tool_id,
    tool_name: tools[1].name,
    qty: 5,
    unit_price: 1200.00,
    total_price: 6000.00,
    notes: "Machining line 2 finishing",
  };

  const totalValue = item1.total_price + item2.total_price;
  const totalQty = item1.qty + item2.qty;

  console.log(`\n1. Creating PR ${prNo} with single vendor "${vendorName}" and 2 tool lines...`);
  const prRow = await queryOne(
    `INSERT INTO p2p_pr (
      pr_no, tool_id, qty, required_date, reason, description, attachments, priority, requested_by, status,
      vendor_name, quotation_no, quotation_date, total_estimated_value
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING_APPROVAL', $10, $11, $12, $13)
    RETURNING *`,
    [
      prNo,
      item1.tool_id,
      totalQty,
      "2026-12-01",
      "Production buffer stock replenishment",
      "Bulk quotation for monthly inserts",
      JSON.stringify([{ id: 1, name: "Ceratizet_Quotation_Nov2026.pdf", url: "/uploads/mock.pdf" }]),
      "High",
      "Ravi S (ravi.s@vijayspheroidals.onmicrosoft.com)",
      vendorName,
      quotationNo,
      quotationDate,
      totalValue,
    ]
  );
  console.log(`   PR created with ID: ${prRow.id}`);

  // Insert lines
  for (const it of [item1, item2]) {
    await query(
      `INSERT INTO p2p_pr_items (
        pr_id, tool_id, tool_name, qty, unit_price, total_price, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [prRow.id, it.tool_id, it.tool_name, it.qty, it.unit_price, it.total_price, it.notes]
    );
  }
  console.log("   Inserted 2 items into p2p_pr_items successfully.");

  // 2. Fetch back items
  const savedItems = await query(
    `SELECT * FROM p2p_pr_items WHERE pr_id = $1 ORDER BY id ASC`,
    [prRow.id]
  );
  console.log(`\n2. Verifying saved items for PR ID ${prRow.id}:`);
  for (const it of savedItems) {
    console.log(`   - Line: ${it.tool_id} | Qty: ${it.qty} | Price: ₹${it.unit_price} | Total: ₹${it.total_price} | Notes: ${it.notes}`);
  }

  if (savedItems.length !== 2) throw new Error("Expected 2 saved items");
  if (Number(prRow.total_estimated_value) !== totalValue) throw new Error("Total estimated value mismatch");

  // 3. Simulate Plant Head Approval
  console.log("\n3. Simulating Plant Head (Rajesh L) Approval...");
  await query(
    `UPDATE p2p_pr
     SET status = 'APPROVED', approved_by = 'Rajesh L (rajesh.l@vijayspheroidals.com)', approved_at = NOW(), approval_remarks = 'Commercials verified with vendor quote.'
     WHERE id = $1`,
    [prRow.id]
  );
  console.log("   PR status updated to APPROVED.");

  // 4. Accounts converts to PO
  console.log("\n4. Simulating Accounts Team creating PO from approved multi-tool PR...");
  const poNo = `PO-TEST-${Date.now()}`;
  const poRow = await queryOne(
    `INSERT INTO p2p_po (
      po_no, pr_id, tool_id, qty, unit_price, total_price, vendor_name, vendor_code,
      vendor_rated_life, life_uom, delivery_terms, expected_delivery, description, attachments,
      status, placed_by, placed_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'DRAFT', $15, NOW())
    RETURNING *`,
    [
      poNo,
      prRow.id,
      item1.tool_id,
      totalQty,
      item1.unit_price,
      totalValue,
      prRow.vendor_name,
      "VEND-CERATIZET",
      60,
      "Meters",
      "Door Delivery - Freight Paid",
      "2026-12-01",
      `Ref Quote #${prRow.quotation_no} (dated ${prRow.quotation_date}) - ${prRow.description}`,
      typeof prRow.attachments === "string" ? prRow.attachments : JSON.stringify(prRow.attachments || []),
      "accounts@vijayspheroidals.com",
    ]
  );
  console.log(`   PO created with ID: ${poRow.id}, PO No: ${poNo}`);

  for (const it of savedItems) {
    await query(
      `INSERT INTO p2p_po_items (
        po_id, pr_id, tool_id, tool_name, qty, unit_price, total_price,
        vendor_rated_life, life_uom, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        poRow.id,
        prRow.id,
        it.tool_id,
        it.tool_name,
        it.qty,
        it.unit_price,
        it.total_price,
        60,
        "Meters",
        it.notes,
      ]
    );
  }
  console.log("   Inserted line items into p2p_po_items.");

  // 5. Clean up test records
  console.log("\n5. Cleaning up test PR and PO records...");
  await query("DELETE FROM p2p_po_items WHERE po_id = $1", [poRow.id]);
  await query("DELETE FROM p2p_po WHERE id = $1", [poRow.id]);
  await query("DELETE FROM p2p_pr_items WHERE pr_id = $1", [prRow.id]);
  await query("DELETE FROM p2p_pr WHERE id = $1", [prRow.id]);
  console.log("   Test cleanup complete.");

  console.log("\n✅ ALL MULTI-TOOL SINGLE-VENDOR WORKFLOW CHECKS PASSED PERFECTLY!");
  process.exit(0);
}

run().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
