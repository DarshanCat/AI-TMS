import { query, queryOne } from "@/lib/db";
import { queueNotificationEvent } from "./notification.service";

interface ReminderResult {
  checkedCount: number;
  remindersSent: number;
  details: string[];
}

export async function checkAndSendPoApprovalReminders(): Promise<ReminderResult> {
  // 1. Fetch all POs strictly in 'PENDING_CEO_APPROVAL' status
  const pendingPos = await query<{
    id: number;
    po_no: string;
    total_price: number;
    vendor_name: string;
    placed_at: string;
    created_at: string;
  }>(`
    SELECT id, po_no, total_price, vendor_name, placed_at, created_at
    FROM p2p_po
    WHERE status = 'PENDING_CEO_APPROVAL'
    ORDER BY created_at ASC
  `);

  let remindersSent = 0;
  const details: string[] = [];

  const now = Date.now();

  for (const po of pendingPos) {
    const submitTime = new Date(po.placed_at || po.created_at).getTime();
    const elapsedHours = (now - submitTime) / (1000 * 60 * 60);

    // 24-Hour Reminder Check
    if (elapsedHours >= 24 && elapsedHours < 48) {
      const idempKey24 = `PO_REMINDER:24h:${po.po_no}`;
      const existing = await queryOne(
        "SELECT id FROM p2p_notification_events WHERE idempotency_key = $1",
        [idempKey24]
      );

      if (!existing) {
        await queueNotificationEvent({
          eventType: "PO_REMINDER",
          entityType: "PO",
          entityId: po.po_no,
          idempotencyKey: idempKey24,
          payload: {
            id: po.id,
            po_no: po.po_no,
            vendor_name: po.vendor_name,
            total_price: po.total_price,
            interval_hours: 24,
          },
        });
        remindersSent++;
        details.push(`Sent 24h reminder for PO ${po.po_no}`);
      }
    }

    // 48-Hour Reminder Check
    if (elapsedHours >= 48) {
      const idempKey48 = `PO_REMINDER:48h:${po.po_no}`;
      const existing = await queryOne(
        "SELECT id FROM p2p_notification_events WHERE idempotency_key = $1",
        [idempKey48]
      );

      if (!existing) {
        await queueNotificationEvent({
          eventType: "PO_REMINDER",
          entityType: "PO",
          entityId: po.po_no,
          idempotencyKey: idempKey48,
          payload: {
            id: po.id,
            po_no: po.po_no,
            vendor_name: po.vendor_name,
            total_price: po.total_price,
            interval_hours: 48,
          },
        });
        remindersSent++;
        details.push(`Sent 48h reminder for PO ${po.po_no}`);
      }
    }
  }

  return {
    checkedCount: pendingPos.length,
    remindersSent,
    details,
  };
}
