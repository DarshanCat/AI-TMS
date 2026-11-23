import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { query, queryOne } from '../lib/db';
import * as XLSX from 'xlsx';
import { queueNotificationEvent } from '../lib/notifications/notification.service';

async function main() {
  console.log('--- Submitting Ravi S PR from Nov-Dec-26 Tool Reuirement.xlsx ---');

  // 1. Fetch the attachment from database
  const att = await queryOne('SELECT id, file_data, file_name, file_type, file_size FROM p2p_attachments WHERE id = 2');
  if (!att) {
    throw new Error('Attachment id 2 not found');
  }

  const base64 = att.file_data.replace(/^data:.*?;base64,/, '');
  const buf = Buffer.from(base64, 'base64');
  const wb = XLSX.read(buf, { type: 'buffer' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet);

  // Extract Kennametal rows (rows 2 to 18 in raw data)
  const items = [];
  let totalEstimatedValue = 0;
  let totalQty = 0;

  // Mapping of Excel rows to Tool Master entries
  const kennametalTools = [
    { name: 'DIA 4.2X L/D 5 SC DRILL', code: 'SC 0420 025 01', qty: 3, price: 6305.00, notes: 'Previous batch of Kennametal tools has given more life of 110 meters and still working. Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'DIA 10 X L/D 5 SC DRILL', code: 'SC 1000 050 01', qty: 2, price: 9417.00, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'DIA 8 X L/D 5 SC DRILL', code: 'SC 0800 040 01', qty: 2, price: 7889.00, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'SPADE DRILL DIA 19 X L/D 5', code: 'SD 1900 095 01', qty: 2, price: 39483.51, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'DIA 8.8 X L/D 15 SC DRILL', code: 'SC 0880 135 01', qty: 3, price: 66862.00, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'DIA 8.8 X L/D 25 SC DRILL', code: 'SC 0880 220 01', qty: 3, price: 65216.64, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'DIA 10 X L/D 25 SC DRILL', code: 'SC 1000 250 01', qty: 1, price: 43248.00, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'DIA 11.5 X L/D 20 SC DRILL', code: 'SC 1150 230 01', qty: 1, price: 51695.52, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'DIA 12 X L/D 20 SC DRILL', code: 'SC 1200 240 01', qty: 1, price: 48521.00, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'DIA 14 X L/D 5 SC DRILL', code: 'SC 1400 070 01', qty: 2, price: 16537.00, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'SPADE DRILL INSERT DIA 16', code: 'IN 1600 001', qty: 2, price: 7452.75, notes: 'Insert for Spade Drill DIA 16. Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'SPADE DRILL DIA 22', code: 'SD 2200 110 01', qty: 2, price: 26382.75, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'SPADE DRILL INSERT DIA 22', code: 'IN 2200 001', qty: 2, price: 8703.75, notes: 'Insert for Spade Drill DIA 22. Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'SPADE DRILL DIA 24.5 X L/D 3', code: 'SD 2450 075 01', qty: 1, price: 24185.25, notes: 'Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'SPADE DRILL INSERT DIA 19', code: 'IN 1900 001', qty: 2, price: 7890.00, notes: 'Insert for Spade Drill DIA 19. Parts: HIN 11-5876, TMI222, 221, 223' },
    { name: 'SPADE DRILL INSERT DIA 24.5', code: 'IN 2450 001', qty: 2, price: 9610.50, notes: 'Insert for Spade Drill DIA 24.5. Parts: HIN 11-5876, TMI222, 221, 223' },
  ];

  for (const t of kennametalTools) {
    // Check if tool exists in tool_master, if not create it
    const existing = await queryOne('SELECT tool_id, name FROM tool_master WHERE tool_id = $1', [t.code]);
    if (!existing) {
      console.log(`Registering new tool in tool_master: ${t.code} (${t.name})`);
      await query(
        `INSERT INTO tool_master (tool_id, name, type, vendor, brand, unit_price, expected_life, life_uom)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (tool_id) DO NOTHING`,
        [t.code, t.name, 'Drill', 'Kennametal', 'Kennametal', t.price, 110, 'Meters']
      );
      await query(
        `INSERT INTO tool_inventory (tool_id, name, type, avail, inuse, wregr, atregr, wscrap, scrap, expected_life, life_uom)
         VALUES ($1, $2, 'Drill', 0, 0, 0, 0, 0, 0, $3, $4)
         ON CONFLICT (tool_id) DO NOTHING`,
        [t.code, t.name, 110, 'Meters']
      );
    }

    const lineTotal = Number((t.qty * t.price).toFixed(2));
    totalEstimatedValue += lineTotal;
    totalQty += t.qty;

    items.push({
      tool_id: t.code,
      tool_name: t.name,
      qty: t.qty,
      unit_price: t.price,
      total_price: lineTotal,
      notes: t.notes
    });
  }

  totalEstimatedValue = Number(totalEstimatedValue.toFixed(2));
  console.log(`Total line items: ${items.length}, Total Qty: ${totalQty}, Total Value: ₹${totalEstimatedValue.toLocaleString('en-IN')}`);

  // Generate PR No
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const countRes = await queryOne('SELECT COUNT(*) AS count FROM p2p_pr WHERE pr_no LIKE $1', [`PR-${dateStr}-%`]);
  const nextSeq = String(Number(countRes?.count || 0) + 1).padStart(3, '0');
  const prNo = `PR-${dateStr}-${nextSeq}`;

  const attachmentsMeta = [
    {
      id: att.id,
      file_name: att.file_name,
      file_type: att.file_type,
      file_size: att.file_size
    }
  ];

  // Insert into p2p_pr
  const primaryItem = items[0];
  const inserted = await queryOne(
    `INSERT INTO p2p_pr (
      pr_no, tool_id, qty, required_date, reason, description, attachments, priority, requested_by, status,
      vendor_name, quotation_no, quotation_date, total_estimated_value
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING_APPROVAL', $10, $11, $12, $13)
    RETURNING *`,
    [
      prNo,
      primaryItem.tool_id,
      totalQty,
      '2026-12-15',
      'Nov-Dec 2026 Production Tool Requirement (HIN 11-5876, TMI222, 221, 223)',
      'Selected Kennametal tools per comparative quotation evaluation. Previous batch demonstrated superior tool life (>110m). Quotation comparison sheet attached.',
      JSON.stringify(attachmentsMeta),
      'Normal',
      'Ravi S (Admin)',
      'Kennametal',
      'Nov-Dec-26',
      '2026-11-23',
      totalEstimatedValue
    ]
  );

  const prId = inserted.id;

  // Insert items into p2p_pr_items
  for (const it of items) {
    await query(
      `INSERT INTO p2p_pr_items (
        pr_id, tool_id, tool_name, qty, unit_price, total_price, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        prId,
        it.tool_id,
        it.tool_name,
        it.qty,
        it.unit_price,
        it.total_price,
        it.notes
      ]
    );
  }

  // Update attachment entity_id
  await query('UPDATE p2p_attachments SET entity_id = $1 WHERE id = $2', [prNo, att.id]);

  console.log(`✓ PR successfully created in p2p_pr: ${prNo} (ID: ${prId})`);

  // Dispatch notification to Plant Head
  try {
    await queueNotificationEvent({
      eventType: 'PR_SUBMITTED',
      entityType: 'PR',
      entityId: prNo,
      idempotencyKey: `PR_SUBMITTED:${prNo}`,
      payload: {
        id: prId,
        pr_no: prNo,
        tool_id: primaryItem.tool_id,
        tool_name: primaryItem.tool_name,
        qty: totalQty,
        required_date: '2026-12-15',
        reason: 'Nov-Dec 2026 Production Tool Requirement (HIN 11-5876, TMI222, 221, 223)',
        description: 'Selected Kennametal tools per comparative quotation evaluation. Quotation comparison sheet attached.',
        attachments: attachmentsMeta,
        priority: 'Normal',
        requested_by: 'Ravi S (Admin)',
        vendor_name: 'Kennametal',
        quotation_no: 'Nov-Dec-26',
        quotation_date: '2026-11-23',
        total_estimated_value: totalEstimatedValue,
        items: items,
        current_avail: 0,
        created_at: new Date().toISOString()
      }
    });
    console.log('✓ Dispatched PR_SUBMITTED notification event to Plant Head!');
  } catch (notifErr) {
    console.warn('Notification queuing note:', notifErr.message);
  }

  console.log('--- ALL DONE ---');
  process.exit(0);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
