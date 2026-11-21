import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { queueNotificationEvent } from "@/lib/notifications/notification.service";

// GET /api/p2p/po - List Purchase Orders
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
        po.id,
        po.po_no,
        po.pr_id,
        po.tool_id,
        po.qty,
        po.unit_price,
        po.total_price,
        po.vendor_name,
        po.vendor_code,
        po.vendor_rated_life,
        po.life_uom,
        po.delivery_terms,
        po.expected_delivery,
        po.status,
        po.placed_by,
        po.placed_at,
        po.ceo_approved_by,
        po.ceo_approved_at,
        po.ceo_remarks,
        po.order_placed_by,
        po.order_placed_at,
        po.created_at,
        tm.name AS tool_name,
        tm.type AS tool_type,
        tm.brand AS tool_brand,
        tm.storage_location AS tool_loc,
        pr.pr_no,
        COALESCE((
          SELECT SUM(grn.received_qty) 
          FROM p2p_grn grn 
          WHERE grn.po_id = po.id AND grn.status != 'CANCELLED'
        ), 0)::int AS total_received_qty
      FROM p2p_po po
      JOIN tool_master tm ON po.tool_id = tm.tool_id
      LEFT JOIN p2p_pr pr ON po.pr_id = pr.id
    `;

    const params: any[] = [];
    if (status && status !== "ALL") {
      params.push(status);
      sql += ` WHERE po.status = $1`;
    }

    sql += ` ORDER BY po.created_at DESC`;

    const pos = await query(sql, params);
    return NextResponse.json({ pos });
  } catch (err: any) {
    console.error("List POs error:", err);
    return NextResponse.json({ error: err.message || "Failed to list POs." }, { status: 500 });
  }
}

// POST /api/p2p/po - Create a new Purchase Order by Accounts
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    // Role check: Only Accounts, Admin, or Super Admin can create PO
    const canCreatePO = ["accounts", "super_admin", "admin"].includes(user.role || "");
    if (!canCreatePO) {
      return NextResponse.json({
        error: "Permission denied: Purchase Orders must be created by the Accounts / Purchase Team."
      }, { status: 403 });
    }

    const body = await req.json();
    const prId = body.pr_id ? Number(body.pr_id) : null;
    let toolId = String(body.tool_id || "").trim();
    let qty = Number(body.qty);
    const unitPrice = Number(body.unit_price || 0);
    const vendorName = String(body.vendor_name || "").trim();
    const vendorCode = String(body.vendor_code || "").trim();
    const vendorRatedLife = Number(body.vendor_rated_life || 0);
    const lifeUom = String(body.life_uom || "Meters").trim();
    const deliveryTerms = String(body.delivery_terms || "").trim();
    const expectedDelivery = body.expected_delivery || null;

    if (!vendorName) {
      return NextResponse.json({ error: "Vendor name is required." }, { status: 400 });
    }
    if (unitPrice <= 0) {
      return NextResponse.json({ error: "Unit price must be greater than zero." }, { status: 400 });
    }

    // If converted from an approved PR, verify PR status
    if (prId) {
      const pr = await queryOne<any>(
        "SELECT * FROM p2p_pr WHERE id = $1",
        [prId]
      );
      if (!pr) {
        return NextResponse.json({ error: "Linked PR not found." }, { status: 404 });
      }
      if (pr.status !== "APPROVED") {
        return NextResponse.json({
          error: `PR #${pr.pr_no} has status "${pr.status}". Only approved PRs can be converted to PO.`
        }, { status: 400 });
      }
      toolId = pr.tool_id;
      qty = pr.qty;
    }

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

    // Auto-generate PO Number: PO-YYYYMMDD-XXXX
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const countRes = await queryOne<{ count: string }>(
      "SELECT COUNT(*) AS count FROM p2p_po WHERE po_no LIKE $1",
      [`PO-${dateStr}-%`]
    );
    const nextSeq = String(Number(countRes?.count || 0) + 1).padStart(3, "0");
    const poNo = `PO-${dateStr}-${nextSeq}`;

    const totalPrice = Number((qty * unitPrice).toFixed(2));
    const createdBy = user.name || user.email;

    // Accounts creates PO in 'PENDING_CEO_APPROVAL' status for CEO & MD sign-off
    const inserted = await queryOne(
      `INSERT INTO p2p_po (
        po_no, pr_id, tool_id, qty, unit_price, total_price,
        vendor_name, vendor_code, vendor_rated_life, life_uom,
        delivery_terms, expected_delivery, status, placed_by, placed_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'PENDING_CEO_APPROVAL', $13, NOW())
      RETURNING *`,
      [poNo, prId, toolId, qty, unitPrice, totalPrice, vendorName, vendorCode, vendorRatedLife, lifeUom, deliveryTerms, expectedDelivery, createdBy]
    );

    // If converted from PR, mark PR as ORDERED
    let prRecord: any = null;
    if (prId) {
      prRecord = await queryOne("SELECT pr_no FROM p2p_pr WHERE id = $1", [prId]);
      await query("UPDATE p2p_pr SET status = 'ORDERED', updated_at = NOW() WHERE id = $1", [prId]);
    }

    // PRIORITY 1: Asynchronously queue CEO/MD approval alert (never blocks business transaction)
    await queueNotificationEvent({
      eventType: "PO_SUBMITTED_FOR_APPROVAL",
      entityType: "PO",
      entityId: poNo,
      idempotencyKey: `PO_SUBMITTED_FOR_APPROVAL:${poNo}`,
      payload: {
        id: inserted?.id,
        po_no: poNo,
        pr_id: prId,
        pr_no: prRecord?.pr_no || "Direct Order",
        tool_id: toolId,
        tool_name: masterTool.name,
        qty,
        unit_price: unitPrice,
        total_price: totalPrice,
        vendor_name: vendorName,
        vendor_rated_life: vendorRatedLife,
        life_uom: lifeUom,
        placed_by: createdBy,
        expected_delivery: expectedDelivery,
        submitted_at: new Date().toISOString(),
      },
    });

    return NextResponse.json({
      ok: true,
      message: `Purchase Order ${poNo} created by Accounts and submitted for CEO & MD approval.`,
      po: inserted
    });
  } catch (err: any) {
    console.error("Create PO error:", err);
    return NextResponse.json({ error: err.message || "Failed to create Purchase Order." }, { status: 500 });
  }
}

// PATCH /api/p2p/po - CEO & MD Approval or Accounts Order Placed Action
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    const body = await req.json();
    const id = Number(body.id);
    const action = String(body.action || "").toLowerCase();
    const remarks = String(body.remarks || "").trim();

    if (!id || !action) {
      return NextResponse.json({ error: "PO ID and action are required." }, { status: 400 });
    }

    const po = await queryOne<any>("SELECT * FROM p2p_po WHERE id = $1", [id]);
    if (!po) {
      return NextResponse.json({ error: "Purchase Order not found." }, { status: 404 });
    }

    const userName = user.name || user.email;

    // Action 1: CEO & MD Approval
    if (action === "ceo_approve" || action === "ceo_reject") {
      const canApproveCEO = ["super_admin", "ceo", "md", "admin"].includes(user.role || "");
      if (!canApproveCEO) {
        return NextResponse.json({
          error: "Permission denied: Only the CEO, MD, or Super Admin can approve/reject Purchase Orders."
        }, { status: 403 });
      }

      if (po.status !== "PENDING_CEO_APPROVAL") {
        return NextResponse.json({
          error: `PO ${po.po_no} has status '${po.status}' and cannot be approved by CEO.`
        }, { status: 400 });
      }

      const nextStatus = action === "ceo_approve" ? "APPROVED_BY_CEO" : "REJECTED_BY_CEO";
      const updated = await queryOne(
        `UPDATE p2p_po
         SET status = $1, ceo_approved_by = $2, ceo_approved_at = NOW(), ceo_remarks = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [nextStatus, userName, remarks, id]
      );

      // Queue PO Decision notification event
      const eventType = action === "ceo_approve" ? "PO_APPROVED" : "PO_REJECTED";
      await queueNotificationEvent({
        eventType,
        entityType: "PO",
        entityId: po.po_no,
        idempotencyKey: `${eventType}:${po.po_no}`,
        payload: {
          id: po.id,
          po_no: po.po_no,
          vendor_name: po.vendor_name,
          total_price: po.total_price,
          ceo_approved_by: userName,
          ceo_remarks: remarks,
        },
        contextRecipients: {
          creatorEmail: po.placed_by && po.placed_by.includes("@") ? po.placed_by : undefined,
        },
      });

      return NextResponse.json({
        ok: true,
        message: action === "ceo_approve"
          ? `PO ${po.po_no} approved by CEO & MD. Accounts team can now place order with vendor.`
          : `PO ${po.po_no} rejected by CEO & MD.`,
        po: updated
      });
    }

    // Action 2: Order Placed (Accounts notifies vendor)
    if (action === "order_placed") {
      const canPlace = ["accounts", "super_admin", "admin"].includes(user.role || "");
      if (!canPlace) {
        return NextResponse.json({
          error: "Permission denied: Only Accounts or Admin can mark the order as placed with vendor."
        }, { status: 403 });
      }

      if (po.status !== "APPROVED_BY_CEO") {
        return NextResponse.json({
          error: `PO ${po.po_no} is currently '${po.status}'. It must be approved by CEO & MD before placing order.`
        }, { status: 400 });
      }

      const updated = await queryOne(
        `UPDATE p2p_po
         SET status = 'PLACED', order_placed_by = $1, order_placed_at = NOW(), updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [userName, id]
      );

      // Queue ORDER_PLACED notification event
      await queueNotificationEvent({
        eventType: "ORDER_PLACED",
        entityType: "PO",
        entityId: po.po_no,
        idempotencyKey: `ORDER_PLACED:${po.po_no}`,
        payload: {
          id: po.id,
          po_no: po.po_no,
          vendor_name: po.vendor_name,
        },
      });

      return NextResponse.json({
        ok: true,
        message: `PO ${po.po_no} marked as PLACED with vendor. Stores team can inward upon delivery.`,
        po: updated
      });
    }

    return NextResponse.json({ error: `Unknown action '${action}'.` }, { status: 400 });
  } catch (err: any) {
    console.error("PO action error:", err);
    return NextResponse.json({ error: err.message || "Failed to process PO action." }, { status: 500 });
  }
}
