import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import {
  sendTestNotification,
  processPendingOutbox,
  dispatchNotificationEvent,
  isNotificationsEnabled,
} from "@/lib/notifications/notification.service";
import { checkAndSendPoApprovalReminders } from "@/lib/notifications/reminder.service";
import { getEmailProvider } from "@/lib/notifications/email.service";

// GET /api/p2p/notifications - List deliveries log & settings
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    const isAdmin = ["admin", "super_admin"].includes(user.role || "");
    if (!isAdmin) {
      return NextResponse.json({ error: "Permission denied: Only Administrators can view Notification logs." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const eventType = searchParams.get("event_type");
    const search = searchParams.get("search");

    // 1. Fetch settings
    const settings = await query(
      "SELECT * FROM p2p_notification_settings ORDER BY event_type ASC"
    );

    // 2. Fetch deliveries log
    let sql = `
      SELECT 
        d.id,
        d.event_id,
        d.recipient_email,
        d.recipient_role,
        d.cc_emails,
        d.subject,
        d.status,
        d.attempt_count,
        d.max_attempts,
        d.next_attempt_at,
        d.last_attempt_at,
        d.sent_at,
        d.provider_message_id,
        d.last_error,
        d.created_at,
        e.event_type,
        e.entity_type,
        e.entity_id,
        e.payload
      FROM p2p_notification_deliveries d
      JOIN p2p_notification_events e ON d.event_id = e.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (status && status !== "ALL") {
      params.push(status);
      sql += ` AND d.status = $${params.length}`;
    }
    if (eventType && eventType !== "ALL") {
      params.push(eventType);
      sql += ` AND e.event_type = $${params.length}`;
    }
    if (search && search.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      sql += ` AND (LOWER(d.recipient_email) LIKE $${params.length} OR LOWER(d.subject) LIKE $${params.length} OR LOWER(e.entity_id) LIKE $${params.length})`;
    }

    sql += ` ORDER BY d.created_at DESC LIMIT 100`;

    const deliveries = await query(sql, params);

    const provider = getEmailProvider();
    const configStatus = {
      providerName: provider.name,
      notificationsEnabled: isNotificationsEnabled(),
      senderEmail: process.env.GMAIL_SENDER_EMAIL || "Not configured",
      fromName: process.env.TMS_NOTIFICATION_FROM_NAME || "VSPL AI-TMS",
      hasClientId: !!process.env.GMAIL_CLIENT_ID,
      hasRefreshToken: !!process.env.GMAIL_REFRESH_TOKEN,
    };

    return NextResponse.json({
      settings,
      deliveries,
      configStatus,
    });
  } catch (err: any) {
    console.error("GET /api/p2p/notifications error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch notifications data." }, { status: 500 });
  }
}

// PATCH /api/p2p/notifications - Update Notification Settings
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    const isAdmin = ["admin", "super_admin"].includes(user.role || "");
    if (!isAdmin) {
      return NextResponse.json({ error: "Permission denied: Only Administrators can update Notification settings." }, { status: 403 });
    }

    const body = await req.json();
    const eventType = String(body.event_type || "").trim();
    const enabled = Boolean(body.enabled);
    const primaryRoles = Array.isArray(body.primary_roles) ? body.primary_roles : [];
    const specificRecipients = Array.isArray(body.specific_recipients)
      ? body.specific_recipients.map((s: string) => s.trim().toLowerCase()).filter(Boolean)
      : [];
    const ccRecipients = Array.isArray(body.cc_recipients)
      ? body.cc_recipients.map((s: string) => s.trim().toLowerCase()).filter(Boolean)
      : [];

    if (!eventType) {
      return NextResponse.json({ error: "event_type is required." }, { status: 400 });
    }

    const updated = await queryOne(
      `UPDATE p2p_notification_settings
       SET enabled = $1,
           primary_roles = $2,
           specific_recipients = $3,
           cc_recipients = $4,
           updated_by = $5,
           updated_at = NOW()
       WHERE event_type = $6
       RETURNING *`,
      [enabled, primaryRoles, specificRecipients, ccRecipients, user.email || user.name, eventType]
    );

    if (!updated) {
      return NextResponse.json({ error: `Settings for event '${eventType}' not found.` }, { status: 404 });
    }

    return NextResponse.json({ ok: true, setting: updated });
  } catch (err: any) {
    console.error("PATCH /api/p2p/notifications error:", err);
    return NextResponse.json({ error: err.message || "Failed to update notification settings." }, { status: 500 });
  }
}

// POST /api/p2p/notifications - Actions: Test Email, Retry, Process Outbox
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    const isAdmin = ["admin", "super_admin"].includes(user.role || "");
    if (!isAdmin) {
      return NextResponse.json({ error: "Permission denied: Only Administrators can perform notification actions." }, { status: 403 });
    }

    const body = await req.json();
    const action = String(body.action || "").toLowerCase();

    // Action 1: Send Test Email
    if (action === "test_email") {
      const targetEmail = String(body.target_email || user.email || "").trim();
      const result = await sendTestNotification(targetEmail, user.name || user.email);
      if (!result.success) {
        return NextResponse.json({ error: result.error || "Failed to send test email." }, { status: 500 });
      }
      return NextResponse.json({
        ok: true,
        message: `Controlled test email successfully dispatched to ${targetEmail}.`,
        messageId: result.messageId,
      });
    }

    // Action 2: Retry a specific failed delivery
    if (action === "retry_delivery") {
      const deliveryId = Number(body.delivery_id);
      if (!deliveryId) {
        return NextResponse.json({ error: "delivery_id is required." }, { status: 400 });
      }

      const delivery = await queryOne<{ id: number; event_id: number }>(
        "SELECT id, event_id FROM p2p_notification_deliveries WHERE id = $1",
        [deliveryId]
      );
      if (!delivery) {
        return NextResponse.json({ error: "Delivery record not found." }, { status: 404 });
      }

      // Reset to PENDING and trigger event dispatch
      await query(
        `UPDATE p2p_notification_deliveries
         SET status = 'PENDING', next_attempt_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [deliveryId]
      );

      await dispatchNotificationEvent(delivery.event_id);

      return NextResponse.json({
        ok: true,
        message: `Delivery #${deliveryId} has been queued for immediate re-attempt.`,
      });
    }

    // Action 3: Process Pending Outbox
    if (action === "process_outbox") {
      const outboxResult = await processPendingOutbox(30);
      return NextResponse.json({
        ok: true,
        result: outboxResult,
      });
    }

    // Action 4: Check & Send CEO/MD PO Reminders
    if (action === "check_reminders") {
      const reminderResult = await checkAndSendPoApprovalReminders();
      return NextResponse.json({
        ok: true,
        result: reminderResult,
      });
    }

    return NextResponse.json({ error: `Unknown notification action '${action}'.` }, { status: 400 });
  } catch (err: any) {
    console.error("POST /api/p2p/notifications error:", err);
    return NextResponse.json({ error: err.message || "Failed to process notification action." }, { status: 500 });
  }
}
