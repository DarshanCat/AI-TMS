import assert from "node:assert";
import pg from "pg";
import { generateNotificationTemplate } from "../lib/notifications/templates.ts";
import { MockEmailProvider, setTestEmailProvider } from "../lib/notifications/email.service.ts";
import {
  queueNotificationEvent,
  resolveRecipients,
  dispatchNotificationEvent,
  sendTestNotification,
} from "../lib/notifications/notification.service.ts";
import { checkAndSendPoApprovalReminders } from "../lib/notifications/reminder.service.ts";

const pool = new pg.Pool({
  user: process.env.PGUSER || "postgres",
  password: process.env.PGPASSWORD || "ZdLh4BmHtp9CjG4n78Ecxvks",
  database: process.env.PGDATABASE || "ai_tms",
  host: process.env.PGHOST || "34.93.139.131",
  port: Number(process.env.PGPORT) || 5432,
  ssl: { rejectUnauthorized: false },
});

async function runTests() {
  console.log("=================================================");
  console.log("  RUNNING P2P NOTIFICATION SYSTEM TEST SUITE");
  console.log("=================================================");

  const mockProvider = new MockEmailProvider();
  setTestEmailProvider(mockProvider);

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ FAIL: ${name}`);
      console.error(err);
      failed++;
    }
  }

  // TEST 1: Template generation & escaping for CEO/MD PO Approval (Priority 1)
  await test("Priority 1: CEO/MD PO Approval Template renders correctly with escaping", async () => {
    const payload = {
      po_no: "PO-20261121-999",
      pr_no: "PR-20261121-001",
      tool_id: "T01<script>alert(1)</script>",
      tool_name: "CARBIDE DRILL 8.5MM",
      qty: 10,
      unit_price: 1500,
      total_price: 15000,
      vendor_name: "Sandvik Coromant & Co",
      vendor_rated_life: 120,
      life_uom: "Meters",
      placed_by: "Accounts Dept",
      expected_delivery: "2026-11-28",
    };

    const t = generateNotificationTemplate("PO_SUBMITTED_FOR_APPROVAL", payload);
    assert.match(t.subject, /\[URGENT ACTION REQUIRED\] TMS Purchase Order Approval — PO-20261121-999/);
    assert.match(t.html, /STATUS: PENDING CEO \/ MD APPROVAL/i);
    assert.match(t.html, /Sandvik Coromant &amp; Co/);
    assert.match(t.html, /120 Meters/);
    assert.doesNotMatch(t.html, /<script>/, "XSS script tags must be sanitized and escaped");
    assert.match(t.text, /Total Order Value: ₹15,000.00/);
  });

  // TEST 2: Template generation for PR lifecycle
  await test("PR Submitted, Approved, and Rejected templates format properly", async () => {
    const prSub = generateNotificationTemplate("PR_SUBMITTED", { pr_no: "PR-01", tool_id: "T01", qty: 5 });
    assert.match(prSub.subject, /New Purchase Requisition Awaiting Approval — PR-01/);

    const prApp = generateNotificationTemplate("PR_APPROVED", { pr_no: "PR-01", tool_id: "T01", qty: 5 });
    assert.match(prApp.subject, /PR Approved — PO Creation Required — PR-01/);

    const prRej = generateNotificationTemplate("PR_REJECTED", { pr_no: "PR-01", tool_id: "T01", approval_remarks: "Exceeds budget" });
    assert.match(prRej.subject, /Purchase Requisition Rejected — PR-01/);
    assert.match(prRej.text, /Exceeds budget/);
  });

  // TEST 3: Recipient Resolution using roles and active users
  await test("Recipient resolution correctly maps roles to active company users", async () => {
    const res = await resolveRecipients("PO_SUBMITTED_FOR_APPROVAL");
    assert.strictEqual(res.enabled, true);
    assert(res.primaryEmails.length > 0, "Must resolve at least one active CEO/SuperAdmin user");
    const emails = res.primaryEmails.map((e) => e.email);
    assert(emails.some((e) => e.includes("vijayspheroidals.com")), "Resolved emails must belong to company domain");
  });

  // TEST 4: Idempotency & Duplicate Prevention
  await test("Idempotency key prevents duplicate notification events in outbox", async () => {
    const testKey = `TEST_IDEMP:${Date.now()}`;
    const id1 = await queueNotificationEvent({
      eventType: "PR_SUBMITTED",
      entityType: "PR",
      entityId: "PR-TEST-001",
      idempotencyKey: testKey,
      payload: { test: true },
    });
    assert(id1 !== null, "First queue call must insert an event");

    const id2 = await queueNotificationEvent({
      eventType: "PR_SUBMITTED",
      entityType: "PR",
      entityId: "PR-TEST-001",
      idempotencyKey: testKey,
      payload: { test: true },
    });
    assert.strictEqual(id2, null, "Second queue call with identical idempotency key must return null (deduplicated)");
  });

  // TEST 5: Non-blocking Outbox & Safe Feature Flag handling
  await test("When TMS_EMAIL_NOTIFICATIONS_ENABLED is false, deliveries are recorded as SKIPPED", async () => {
    process.env.TMS_EMAIL_NOTIFICATIONS_ENABLED = "false";
    const testKey = `TEST_FLAG_OFF:${Date.now()}`;
    const eventId = await queueNotificationEvent({
      eventType: "PR_APPROVED",
      entityType: "PR",
      entityId: "PR-FLAG-01",
      idempotencyKey: testKey,
      payload: { pr_no: "PR-FLAG-01", tool_id: "T01", qty: 2 },
    });
    assert(eventId);

    await dispatchNotificationEvent(eventId);

    const delivRes = await pool.query(
      "SELECT status, last_error FROM p2p_notification_deliveries WHERE event_id = $1",
      [eventId]
    );
    assert(delivRes.rows.length > 0, "Must create delivery audit records");
    assert.strictEqual(delivRes.rows[0].status, "SKIPPED");
    assert.match(delivRes.rows[0].last_error, /TMS_EMAIL_NOTIFICATIONS_ENABLED=false/);
  });

  // TEST 6: Mock Email Provider Delivery when Enabled
  await test("When enabled with Mock provider, delivery succeeds and records message ID", async () => {
    process.env.TMS_EMAIL_NOTIFICATIONS_ENABLED = "true";
    mockProvider.clear();

    const testKey = `TEST_MOCK_SEND:${Date.now()}`;
    const eventId = await queueNotificationEvent({
      eventType: "PO_SUBMITTED_FOR_APPROVAL",
      entityType: "PO",
      entityId: "PO-MOCK-01",
      idempotencyKey: testKey,
      payload: {
        po_no: "PO-MOCK-01",
        tool_id: "T99",
        tool_name: "BALL NOSE END MILL",
        qty: 4,
        unit_price: 3200,
        total_price: 12800,
        vendor_name: "Kennametal India",
        vendor_rated_life: 80,
      },
    });
    assert(eventId);

    await dispatchNotificationEvent(eventId);

    const delivRes = await pool.query(
      "SELECT status, provider_message_id FROM p2p_notification_deliveries WHERE event_id = $1",
      [eventId]
    );
    assert(delivRes.rows.length > 0);
    assert.strictEqual(delivRes.rows[0].status, "SENT");
    assert(delivRes.rows[0].provider_message_id?.startsWith("mock-msg-"));
    assert(mockProvider.sentMessages.length > 0);

    // Reset flag back to false for safety
    process.env.TMS_EMAIL_NOTIFICATIONS_ENABLED = "false";
  });

  // TEST 7: Controlled Test Email Function
  await test("sendTestNotification sends a test email without triggering business events", async () => {
    const testEmail = "developer.test@vijayspheroidals.com";
    const res = await sendTestNotification(testEmail, "Admin Tester");
    assert.strictEqual(res.success, true);
    assert(res.messageId);

    const testDeliv = await pool.query(
      "SELECT status FROM p2p_notification_deliveries WHERE recipient_email = $1 ORDER BY id DESC LIMIT 1",
      [testEmail]
    );
    assert.strictEqual(testDeliv.rows[0].status, "SENT");
  });

  // TEST 8: Approval Reminder Logic Evaluator
  await test("checkAndSendPoApprovalReminders scans pending POs reliably without crashing", async () => {
    const reminderRes = await checkAndSendPoApprovalReminders();
    assert.strictEqual(typeof reminderRes.checkedCount, "number");
    assert.strictEqual(typeof reminderRes.remindersSent, "number");
    assert(Array.isArray(reminderRes.details));
  });

  console.log("=================================================");
  console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================");

  await pool.end();
  if (failed > 0) process.exit(1);
}

runTests().catch(async (e) => {
  console.error("Fatal test runner error:", e);
  await pool.end();
  process.exit(1);
});
