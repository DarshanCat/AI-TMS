import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { queueNotificationEvent } from "@/lib/notifications/notification.service";

// GET /api/p2p/pr - List Purchase Requisitions
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    let sql = `
      SELECT 
        pr.id,
        pr.pr_no,
        pr.tool_id,
        pr.qty,
        pr.required_date,
        pr.reason,
        pr.description,
        COALESCE(pr.attachments, '[]'::jsonb) AS attachments,
        pr.priority,
        pr.requested_by,
        pr.status,
        pr.approved_by,
        pr.approved_at,
        pr.approval_remarks,
        pr.created_at,
        tm.name AS tool_name,
        tm.type AS tool_type,
        tm.brand AS tool_brand,
        tm.storage_location AS tool_loc,
        tm.vendor AS default_vendor,
        tm.unit_price AS default_price,
        tm.expected_life,
        COALESCE(ti.avail, 0)::int AS current_avail,
        COALESCE(ti.inuse, 0)::int AS current_inuse
      FROM p2p_pr pr
      JOIN tool_master tm ON pr.tool_id = tm.tool_id
      LEFT JOIN tool_inventory ti ON pr.tool_id = ti.tool_id
    `;

    const params: any[] = [];
    if (status && status !== "ALL") {
      params.push(status);
      sql += ` WHERE pr.status = $1`;
    }

    sql += ` ORDER BY pr.created_at DESC`;

    const prs = await query(sql, params);
    return NextResponse.json({ prs });
  } catch (err: any) {
    console.error("List PRs error:", err);
    return NextResponse.json({ error: err.message || "Failed to list purchase requisitions." }, { status: 500 });
  }
}

// POST /api/p2p/pr - Create a new Purchase Requisition
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    const body = await req.json();
    const toolId = String(body.tool_id || "").trim();
    const qty = Number(body.qty);
    const requiredDate = body.required_date || null;
    const reason = String(body.reason || "").trim();
    const description = String(body.description || "").trim();
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const priority = ["Normal", "High", "Urgent"].includes(body.priority) ? body.priority : "Normal";

    if (!toolId) {
      return NextResponse.json({ error: "Tool ID is required." }, { status: 400 });
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      return NextResponse.json({ error: "Quantity must be a positive whole number >= 1." }, { status: 400 });
    }

    // STRICT CHECK: Tool MUST exist in tool_master
    const masterTool = await queryOne<{ tool_id: string; name: string }>(
      "SELECT tool_id, name FROM tool_master WHERE tool_id = $1",
      [toolId]
    );

    if (!masterTool) {
      return NextResponse.json(
        { error: `Tool "${toolId}" does not exist in Tool Master. Only registered master tools can be ordered.` },
        { status: 400 }
      );
    }

    // Auto-generate PR Number: PR-YYYYMMDD-XXXX
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const countRes = await queryOne<{ count: string }>(
      "SELECT COUNT(*) AS count FROM p2p_pr WHERE pr_no LIKE $1",
      [`PR-${dateStr}-%`]
    );
    const nextSeq = String(Number(countRes?.count || 0) + 1).padStart(3, "0");
    const prNo = `PR-${dateStr}-${nextSeq}`;

    const requestedBy = user.name || user.email;

    const inserted = await queryOne(
      `INSERT INTO p2p_pr (
        pr_no, tool_id, qty, required_date, reason, description, attachments, priority, requested_by, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING_APPROVAL')
      RETURNING *`,
      [prNo, toolId, qty, requiredDate, reason, description, JSON.stringify(attachments), priority, requestedBy]
    );

    // Link any newly uploaded attachment records with this prNo
    if (attachments.length > 0) {
      const attachmentIds = attachments
        .map((a: any) => Number(a.id))
        .filter((id: number) => !isNaN(id) && id > 0);
      if (attachmentIds.length > 0) {
        await query(
          "UPDATE p2p_attachments SET entity_id = $1 WHERE id = ANY($2::int[])",
          [prNo, attachmentIds]
        );
      }
    }

    // Asynchronously queue PR_SUBMITTED notification event (never blocks PR creation)
    const inv = await queryOne<{ avail: number }>(
      "SELECT avail FROM tool_inventory WHERE tool_id = $1",
      [toolId]
    );
    await queueNotificationEvent({
      eventType: "PR_SUBMITTED",
      entityType: "PR",
      entityId: prNo,
      idempotencyKey: `PR_SUBMITTED:${prNo}`,
      payload: {
        id: inserted?.id,
        pr_no: prNo,
        tool_id: toolId,
        tool_name: masterTool.name,
        qty,
        required_date: requiredDate,
        reason,
        description,
        attachments,
        priority,
        requested_by: requestedBy,
        current_avail: inv?.avail ?? 0,
        created_at: new Date().toISOString(),
      },
    });

    return NextResponse.json({ ok: true, pr: inserted });
  } catch (err: any) {
    console.error("Create PR error:", err);
    return NextResponse.json({ error: err.message || "Failed to create PR." }, { status: 500 });
  }
}

// PATCH /api/p2p/pr - Approve or Reject PR
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    // Check authority: Plant Head, Admin, or Super Admin only
    const canApprove = ["plant_head", "super_admin", "admin"].includes(user.role || "");
    if (!canApprove) {
      return NextResponse.json({
        error: "Permission denied: Only the Plant Head, Admin, or Super Admin can approve or reject Purchase Requisitions.",
      }, { status: 403 });
    }

    const body = await req.json();
    const id = Number(body.id);
    const action = String(body.action || "").toUpperCase(); // 'APPROVE' | 'REJECT'
    const remarks = String(body.remarks || "").trim();

    if (!id || !["APPROVE", "REJECT"].includes(action)) {
      return NextResponse.json({ error: "Invalid PR ID or action." }, { status: 400 });
    }

    const nextStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
    const approvedBy = user.name || user.email;

    const updated = await queryOne(
      `UPDATE p2p_pr 
       SET status = $1, approved_by = $2, approved_at = NOW(), approval_remarks = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [nextStatus, approvedBy, remarks, id]
    );

    if (!updated) {
      return NextResponse.json({ error: "PR record not found." }, { status: 404 });
    }

    // Queue notification event for PR approval or rejection
    if (nextStatus === "APPROVED") {
      await queueNotificationEvent({
        eventType: "PR_APPROVED",
        entityType: "PR",
        entityId: updated.pr_no,
        idempotencyKey: `PR_APPROVED:${updated.pr_no}`,
        payload: {
          id: updated.id,
          pr_no: updated.pr_no,
          tool_id: updated.tool_id,
          qty: updated.qty,
          approved_by: approvedBy,
          approval_remarks: remarks,
        },
      });
    } else if (nextStatus === "REJECTED") {
      // Find original requester email if available
      const requesterUser = await queryOne<{ email: string }>(
        "SELECT email FROM app_users WHERE name = $1 OR email = $1",
        [updated.requested_by]
      );
      await queueNotificationEvent({
        eventType: "PR_REJECTED",
        entityType: "PR",
        entityId: updated.pr_no,
        idempotencyKey: `PR_REJECTED:${updated.pr_no}`,
        payload: {
          id: updated.id,
          pr_no: updated.pr_no,
          tool_id: updated.tool_id,
          approved_by: approvedBy,
          approval_remarks: remarks,
          requested_by: updated.requested_by,
        },
        contextRecipients: {
          requesterEmail: requesterUser?.email || (updated.requested_by.includes("@") ? updated.requested_by : undefined),
        },
      });
    }

    return NextResponse.json({ ok: true, pr: updated });
  } catch (err: any) {
    console.error("Approve/Reject PR error:", err);
    return NextResponse.json({ error: err.message || "Failed to update PR status." }, { status: 500 });
  }
}
