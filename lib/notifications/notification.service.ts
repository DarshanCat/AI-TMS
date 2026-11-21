import { query, queryOne } from "@/lib/db";
import { getEmailProvider } from "./email.service";
import { generateNotificationTemplate } from "./templates";
import {
  NotificationEventType,
  NotificationEventRow,
  NotificationSettingsRow,
  NotificationDeliveryRow,
} from "./types";

interface QueueEventParams {
  eventType: NotificationEventType;
  entityType: "PR" | "PO" | "GRN" | "QA" | "ENGRAVING" | "SYSTEM";
  entityId: string;
  idempotencyKey: string;
  payload: Record<string, any>;
  contextRecipients?: {
    requesterEmail?: string;
    creatorEmail?: string;
    approverEmail?: string;
  };
}

export function isNotificationsEnabled(): boolean {
  return process.env.TMS_EMAIL_NOTIFICATIONS_ENABLED === "true";
}

/**
 * Queue a business notification event in the outbox table.
 * Guaranteed to never throw errors back to business callers.
 */
export async function queueNotificationEvent(params: QueueEventParams): Promise<number | null> {
  try {
    const { eventType, entityType, entityId, idempotencyKey, payload } = params;

    const inserted = await queryOne<{ id: number }>(
      `INSERT INTO p2p_notification_events (
        event_type, entity_type, entity_id, idempotency_key, payload, status
      ) VALUES ($1, $2, $3, $4, $5, 'PENDING')
      ON CONFLICT (idempotency_key) DO NOTHING
      RETURNING id`,
      [eventType, entityType, entityId, idempotencyKey, JSON.stringify(payload)]
    );

    if (!inserted) {
      // Event already queued/handled (idempotent duplicate prevention)
      return null;
    }

    const eventId = inserted.id;

    // Trigger asynchronous dispatch without blocking caller
    setImmediate(() => {
      dispatchNotificationEvent(eventId, params.contextRecipients).catch((err) => {
        console.error(`[Notification Service] Dispatch failed for event ${eventId}:`, err);
      });
    });

    return eventId;
  } catch (err: any) {
    console.error("[Notification Service] Error queueing notification event:", err);
    return null;
  }
}

/**
 * Resolve recipients for an event using settings, roles, and contextual users.
 */
export async function resolveRecipients(
  eventType: NotificationEventType,
  context?: { requesterEmail?: string; creatorEmail?: string; approverEmail?: string }
): Promise<{ enabled: boolean; primaryEmails: { email: string; role?: string }[]; ccEmails: string[] }> {
  const setting = await queryOne<NotificationSettingsRow>(
    "SELECT * FROM p2p_notification_settings WHERE event_type = $1",
    [eventType]
  );

  if (!setting || !setting.enabled) {
    return { enabled: false, primaryEmails: [], ccEmails: [] };
  }

  const primaryMap = new Map<string, string | undefined>();

  // 1. Role-based resolution against active app_users
  if (setting.primary_roles && setting.primary_roles.length > 0) {
    const users = await query<{ email: string; role: string }>(
      "SELECT email, role FROM app_users WHERE role = ANY($1) AND is_active = TRUE",
      [setting.primary_roles]
    );
    for (const u of users) {
      if (u.email && u.email.includes("@")) {
        primaryMap.set(u.email.trim().toLowerCase(), u.role);
      }
    }
  }

  // 2. Specific recipients configured for this event
  if (setting.specific_recipients && setting.specific_recipients.length > 0) {
    for (const email of setting.specific_recipients) {
      const clean = (email || "").trim().toLowerCase();
      if (clean && clean.includes("@")) {
        if (!primaryMap.has(clean)) {
          primaryMap.set(clean, "specific");
        }
      }
    }
  }

  // 3. Contextual recipients (e.g. original requester on PR decisions, PO creator on PO decisions)
  if (["PR_REJECTED", "MASTER_INWARD_COMPLETED"].includes(eventType) && context?.requesterEmail) {
    const clean = context.requesterEmail.trim().toLowerCase();
    if (clean && clean.includes("@")) {
      primaryMap.set(clean, "requester");
    }
  }

  if (["PO_APPROVED", "PO_REJECTED"].includes(eventType) && context?.creatorEmail) {
    const clean = context.creatorEmail.trim().toLowerCase();
    if (clean && clean.includes("@")) {
      primaryMap.set(clean, "po_creator");
    }
  }

  const primaryEmails = Array.from(primaryMap.entries()).map(([email, role]) => ({
    email,
    role,
  }));

  const ccEmails = (setting.cc_recipients || [])
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e && e.includes("@") && !primaryMap.has(e));

  return { enabled: true, primaryEmails, ccEmails };
}

/**
 * Dispatch and deliver a notification event.
 */
export async function dispatchNotificationEvent(
  eventId: number,
  context?: { requesterEmail?: string; creatorEmail?: string; approverEmail?: string }
): Promise<void> {
  const event = await queryOne<NotificationEventRow>(
    "SELECT * FROM p2p_notification_events WHERE id = $1",
    [eventId]
  );
  if (!event) return;

  const { enabled, primaryEmails, ccEmails } = await resolveRecipients(event.event_type, context);

  const template = generateNotificationTemplate(event.event_type, event.payload);
  const provider = getEmailProvider();
  const globalEnabled = isNotificationsEnabled();

  if (!enabled) {
    await query(
      "UPDATE p2p_notification_events SET status = 'PROCESSED', processed_at = NOW() WHERE id = $1",
      [eventId]
    );
    return;
  }

  // If no primary emails matched (e.g. role has no active users assigned yet), log an audit record and fallback to super_admin
  if (primaryEmails.length === 0) {
    // Attempt fallback to active super_admin / admin so critical alerts are never lost
    const admins = await query<{ email: string; role: string }>(
      "SELECT email, role FROM app_users WHERE role IN ('super_admin', 'admin') AND is_active = TRUE LIMIT 2"
    );

    if (admins.length > 0) {
      for (const a of admins) {
        primaryEmails.push({ email: a.email.trim().toLowerCase(), role: `${a.role} (fallback)` });
      }
    } else {
      const fallbackKey = `${event.id}:unassigned`;
      await query(
        `INSERT INTO p2p_notification_deliveries (
          event_id, idempotency_key, recipient_email, recipient_role, subject, status, last_error, last_attempt_at
        ) VALUES ($1, $2, 'unassigned@vijayspheroidals.com', 'none', $3, 'SKIPPED', $4, NOW())
        ON CONFLICT (idempotency_key) DO NOTHING`,
        [
          event.id,
          fallbackKey,
          template.subject,
          `No active users found matching configured roles for event ${event.event_type}`,
        ]
      );
      await query(
        "UPDATE p2p_notification_events SET status = 'PROCESSED', processed_at = NOW() WHERE id = $1",
        [eventId]
      );
      return;
    }
  }

  for (const recipient of primaryEmails) {
    const deliveryKey = `${event.id}:${recipient.email}`;

    // Insert delivery record idempotently
    const delivery = await queryOne<{ id: number; status: string }>(
      `INSERT INTO p2p_notification_deliveries (
        event_id, idempotency_key, recipient_email, recipient_role, cc_emails, subject, status
      ) VALUES ($1, $2, $3, $4, $5, $6, 'PENDING')
      ON CONFLICT (idempotency_key) DO UPDATE SET updated_at = NOW()
      RETURNING id, status`,
      [event.id, deliveryKey, recipient.email, recipient.role, ccEmails, template.subject]
    );

    if (!delivery || delivery.status === "SENT") {
      continue;
    }

    // If notifications are disabled globally by feature flag, log as SKIPPED
    if (!globalEnabled) {
      await query(
        `UPDATE p2p_notification_deliveries
         SET status = 'SKIPPED',
             last_error = 'Notifications globally disabled (TMS_EMAIL_NOTIFICATIONS_ENABLED=false)',
             last_attempt_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [delivery.id]
      );
      continue;
    }

    // Attempt delivery via configured provider
    try {
      await query(
        `UPDATE p2p_notification_deliveries
         SET attempt_count = attempt_count + 1, last_attempt_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [delivery.id]
      );

      const result = await provider.sendEmail({
        to: recipient.email,
        cc: ccEmails.length > 0 ? ccEmails : undefined,
        subject: template.subject,
        html: template.html,
        text: template.text,
        metadata: { eventId: event.id, eventType: event.event_type },
      });

      if (result.success) {
        await query(
          `UPDATE p2p_notification_deliveries
           SET status = 'SENT',
               sent_at = NOW(),
               provider_message_id = $1,
               last_error = NULL,
               updated_at = NOW()
           WHERE id = $2`,
          [result.messageId || "sent", delivery.id]
        );
      } else {
        await query(
          `UPDATE p2p_notification_deliveries
           SET status = CASE WHEN attempt_count >= max_attempts THEN 'FAILED' ELSE 'RETRYING' END,
               next_attempt_at = NOW() + (INTERVAL '1 minute' * POWER(3, attempt_count)),
               last_error = $1,
               updated_at = NOW()
           WHERE id = $2`,
          [result.error || "Delivery failure", delivery.id]
        );
      }
    } catch (sendErr: any) {
      await query(
        `UPDATE p2p_notification_deliveries
         SET status = CASE WHEN attempt_count >= max_attempts THEN 'FAILED' ELSE 'RETRYING' END,
             next_attempt_at = NOW() + (INTERVAL '1 minute' * POWER(3, attempt_count)),
             last_error = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [sendErr.message || "Unknown delivery exception", delivery.id]
      );
    }
  }

  await query(
    "UPDATE p2p_notification_events SET status = 'PROCESSED', processed_at = NOW() WHERE id = $1",
    [eventId]
  );
}

/**
 * Drain and retry pending/retrying deliveries with exponential backoff.
 */
export async function processPendingOutbox(limit: number = 20): Promise<{ processed: number; success: number; failed: number }> {
  if (!isNotificationsEnabled()) {
    return { processed: 0, success: 0, failed: 0 };
  }

  const deliveries = await query<NotificationDeliveryRow>(
    `SELECT d.*, e.event_type, e.payload
     FROM p2p_notification_deliveries d
     JOIN p2p_notification_events e ON d.event_id = e.id
     WHERE d.status IN ('PENDING', 'RETRYING')
       AND (d.next_attempt_at IS NULL OR d.next_attempt_at <= NOW())
       AND d.attempt_count < d.max_attempts
     ORDER BY d.created_at ASC
     LIMIT $1`,
    [limit]
  );

  let successCount = 0;
  let failedCount = 0;
  const provider = getEmailProvider();

  for (const del of deliveries) {
    try {
      const template = generateNotificationTemplate((del as any).event_type, (del as any).payload);

      await query(
        `UPDATE p2p_notification_deliveries
         SET attempt_count = attempt_count + 1, last_attempt_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [del.id]
      );

      const result = await provider.sendEmail({
        to: del.recipient_email,
        cc: del.cc_emails && del.cc_emails.length > 0 ? del.cc_emails : undefined,
        subject: template.subject,
        html: template.html,
        text: template.text,
      });

      if (result.success) {
        await query(
          `UPDATE p2p_notification_deliveries
           SET status = 'SENT',
               sent_at = NOW(),
               provider_message_id = $1,
               last_error = NULL,
               updated_at = NOW()
           WHERE id = $2`,
          [result.messageId, del.id]
        );
        successCount++;
      } else {
        await query(
          `UPDATE p2p_notification_deliveries
           SET status = CASE WHEN attempt_count >= max_attempts THEN 'FAILED' ELSE 'RETRYING' END,
               next_attempt_at = NOW() + (INTERVAL '1 minute' * POWER(3, attempt_count)),
               last_error = $1,
               updated_at = NOW()
           WHERE id = $2`,
          [result.error, del.id]
        );
        failedCount++;
      }
    } catch (err: any) {
      await query(
        `UPDATE p2p_notification_deliveries
         SET status = CASE WHEN attempt_count >= max_attempts THEN 'FAILED' ELSE 'RETRYING' END,
             next_attempt_at = NOW() + (INTERVAL '1 minute' * POWER(3, attempt_count)),
             last_error = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [err.message, del.id]
      );
      failedCount++;
    }
  }

  return { processed: deliveries.length, success: successCount, failed: failedCount };
}

/**
 * Send an explicit test notification to a specific email for admin verification.
 */
export async function sendTestNotification(targetEmail: string, adminUser: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const cleanEmail = (targetEmail || "").trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { success: false, error: "Valid recipient email address is required." };
  }

  const template = generateNotificationTemplate("TEST_EMAIL", { recipient: adminUser });
  const provider = getEmailProvider();

  // Create audit event
  const idempotencyKey = `TEST_EMAIL:${cleanEmail}:${Date.now()}`;
  const event = await queryOne<{ id: number }>(
    `INSERT INTO p2p_notification_events (
      event_type, entity_type, entity_id, idempotency_key, payload, status
    ) VALUES ('TEST_EMAIL', 'SYSTEM', 'TEST', $1, $2, 'PROCESSED')
    RETURNING id`,
    [idempotencyKey, JSON.stringify({ recipient: adminUser, targetEmail: cleanEmail })]
  );

  const delivery = await queryOne<{ id: number }>(
    `INSERT INTO p2p_notification_deliveries (
      event_id, idempotency_key, recipient_email, recipient_role, subject, status, attempt_count, last_attempt_at
    ) VALUES ($1, $2, $3, 'admin_test', $4, 'PENDING', 1, NOW())
    RETURNING id`,
    [event?.id || 0, idempotencyKey, cleanEmail, template.subject]
  );

  try {
    const result = await provider.sendEmail({
      to: cleanEmail,
      subject: template.subject,
      html: template.html,
      text: template.text,
      metadata: { test: true, initiatedBy: adminUser },
    });

    if (result.success) {
      await query(
        `UPDATE p2p_notification_deliveries
         SET status = 'SENT', sent_at = NOW(), provider_message_id = $1, updated_at = NOW()
         WHERE id = $2`,
        [result.messageId, delivery?.id]
      );
      return { success: true, messageId: result.messageId };
    } else {
      await query(
        `UPDATE p2p_notification_deliveries
         SET status = 'FAILED', last_error = $1, updated_at = NOW()
         WHERE id = $2`,
        [result.error, delivery?.id]
      );
      return { success: false, error: result.error };
    }
  } catch (err: any) {
    await query(
      `UPDATE p2p_notification_deliveries
       SET status = 'FAILED', last_error = $1, updated_at = NOW()
       WHERE id = $2`,
      [err.message, delivery?.id]
    );
    return { success: false, error: err.message };
  }
}
