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
        pr.vendor_name,
        pr.quotation_no,
        pr.quotation_date,
        COALESCE(pr.total_estimated_value, 0)::numeric AS total_estimated_value,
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
        COALESCE(ti.inuse, 0)::int AS current_inuse,
        po_link.po_no,
        po_link.po_status,
        po_link.po_ceo_approved_by
      FROM p2p_pr pr
      LEFT JOIN tool_master tm ON LOWER(TRIM(pr.tool_id)) = LOWER(TRIM(tm.tool_id))
      LEFT JOIN tool_inventory ti ON LOWER(TRIM(pr.tool_id)) = LOWER(TRIM(ti.tool_id))
      LEFT JOIN LATERAL (
        SELECT po.po_no, po.status AS po_status, po.ceo_approved_by AS po_ceo_approved_by
        FROM p2p_po po
        WHERE po.pr_id = pr.id
        ORDER BY po.id DESC
        LIMIT 1
      ) po_link ON TRUE
    `;

    const params: any[] = [];
    if (status && status !== "ALL") {
      params.push(status);
      sql += ` WHERE pr.status = $1`;
    }

    sql += ` ORDER BY pr.created_at DESC`;

    const prs = await query(sql, params);

    // Fetch line items for each PR
    if (prs.length > 0) {
      const prIds = prs.map((p: any) => p.id);
      const items = await query(
        `SELECT pri.id, pri.pr_id, pri.tool_id, pri.tool_name, pri.qty, pri.unit_price, pri.total_price, pri.notes,
                pri.list_price, pri.discount_pct, pri.discounted_price, COALESCE(pri.uom, 'PCS') AS uom,
                pri.is_new_tool, pri.category, pri.tool_type AS custom_tool_type, pri.brand AS custom_brand,
                COALESCE(pri.tool_type, tm.type) AS tool_type, 
                COALESCE(pri.brand, tm.brand) AS tool_brand, 
                COALESCE(ti.avail, 0)::int AS current_avail
         FROM p2p_pr_items pri
         LEFT JOIN tool_master tm ON pri.tool_id = tm.tool_id
         LEFT JOIN tool_inventory ti ON pri.tool_id = ti.tool_id
         WHERE pri.pr_id = ANY($1::int[])
         ORDER BY pri.id ASC`,
        [prIds]
      );
      const itemsMap: Record<number, any[]> = {};
      for (const it of items) {
        if (!itemsMap[it.pr_id]) itemsMap[it.pr_id] = [];
        itemsMap[it.pr_id].push(it);
      }
      for (const p of prs) {
        p.items = itemsMap[p.id] && itemsMap[p.id].length > 0 ? itemsMap[p.id] : [
          {
            id: p.id,
            pr_id: p.id,
            tool_id: p.tool_id,
            tool_name: p.tool_name,
            qty: p.qty,
            unit_price: p.default_price || 0,
            total_price: (p.qty || 1) * (p.default_price || 0),
          }
        ];
      }
    }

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

    const userRoleLower = (user.role || "").toLowerCase();
    const canRaisePR = ["super_admin", "admin", "tool_engineer", "engineer", "tms_manager", "qa_inspector", "operator"].includes(userRoleLower);
    if (!canRaisePR) {
      return NextResponse.json({
        error: "Permission denied: Only Tool Engineering, QA, and Shop Floor teams can raise Purchase Requisitions."
      }, { status: 403 });
    }

    const body = await req.json();
    const vendorName = String(body.vendor_name || "").trim();
    const quotationNo = String(body.quotation_no || "").trim();
    const quotationDate = body.quotation_date || null;
    const requiredDate = body.required_date || null;
    const reason = String(body.reason || "").trim();
    const description = String(body.description || "").trim();
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const priority = ["Normal", "High", "Urgent"].includes(body.priority) ? body.priority : "Normal";

    // Determine line items: either body.items array OR single legacy fields
    let rawItems: any[] = [];
    if (Array.isArray(body.items) && body.items.length > 0) {
      rawItems = body.items;
    } else {
      rawItems = [{
        tool_id: body.tool_id,
        qty: body.qty,
        unit_price: body.unit_price,
        notes: body.notes,
      }];
    }

    if (rawItems.length === 0) {
      return NextResponse.json({ error: "At least one tool line item is required." }, { status: 400 });
    }

    // Process & validate every item line
    const processedItems: Array<{
      tool_id: string;
      tool_name: string;
      qty: number;
      uom: string;
      list_price: number;
      discount_pct: number;
      discounted_price: number;
      unit_price: number;
      total_price: number;
      notes: string;
      is_new_tool: boolean;
      category: string;
      tool_type: string;
      brand: string;
    }> = [];

    let overallTotal = 0;
    let totalQty = 0;

    for (let i = 0; i < rawItems.length; i++) {
      const it = rawItems[i];
      let lineToolId = String(it.tool_id || "").trim();
      let lineToolName = String(it.tool_name || "").trim();
      const isNewTool = Boolean(it.is_new_tool);
      const lineQty = Number(it.qty);
      const lineUom = String(it.uom || "PCS").trim() || "PCS";
      const rawListPrice = Number(it.list_price ?? it.unit_price ?? 0);
      const lineDiscountPct = Math.max(0, Math.min(100, Number(it.discount_pct || 0)));
      const netUnitPrice = Number((rawListPrice * (1 - lineDiscountPct / 100)).toFixed(2));
      const lineUnitPrice = netUnitPrice > 0 ? netUnitPrice : Number(it.unit_price || 0);
      const lineNotes = String(it.notes || "").trim();
      const lineType = String(it.tool_type || it.type || "Solid Carbide").trim();
      const lineBrand = String(it.brand || vendorName || "").trim();
      const lineCategory = ["A", "B", "C"].includes(it.category) ? it.category : "B";
      const lineExpectedLife = it.expected_life ? Number(it.expected_life) : 60;
      const lineMaxRegrind = it.max_regrind !== undefined && it.max_regrind !== null ? Number(it.max_regrind) : 2;

      if (!lineToolId) {
        if (isNewTool && lineToolName) {
          const cleanSlug = lineToolName.toUpperCase().replace(/[^A-Z0-9]/g, "-").slice(0, 10);
          lineToolId = `TOOL-${cleanSlug}-${Date.now().toString().slice(-4)}`;
        } else {
          return NextResponse.json({ error: `Line ${i + 1}: Tool ID is required.` }, { status: 400 });
        }
      }
      if (!Number.isInteger(lineQty) || lineQty <= 0) {
        return NextResponse.json({ error: `Line ${i + 1}: Quantity must be a positive whole number >= 1.` }, { status: 400 });
      }

      let masterTool = await queryOne<{ tool_id: string; name: string }>(
        "SELECT tool_id, name FROM tool_master WHERE LOWER(tool_id) = LOWER($1)",
        [lineToolId]
      );

      if (!masterTool) {
        // Automatically register new / non-master tool in tool_master so it becomes a valid catalog record
        const finalName = lineToolName || lineToolId;
        await query(
          `INSERT INTO tool_master (
            tool_id, name, type, brand, vendor, unit_price, category,
            expected_life, max_regrind, storage_location, regrind_count, current_life
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, 'VSPL store', 0, 0
          ) ON CONFLICT (tool_id) DO UPDATE SET
            name = EXCLUDED.name,
            unit_price = COALESCE(EXCLUDED.unit_price, tool_master.unit_price),
            category = COALESCE(EXCLUDED.category, tool_master.category)`,
          [
            lineToolId,
            finalName,
            lineType,
            lineBrand,
            vendorName || lineBrand,
            lineUnitPrice > 0 ? lineUnitPrice : null,
            lineCategory,
            lineExpectedLife,
            lineMaxRegrind,
          ]
        );

        await query(
          `INSERT INTO tool_inventory (tool_id, avail, inuse, regrind, scrapped)
           VALUES ($1, 0, 0, 0, 0)
           ON CONFLICT (tool_id) DO NOTHING`,
          [lineToolId]
        );

        masterTool = {
          tool_id: lineToolId,
          name: finalName,
        };
      } else {
        if (lineUnitPrice > 0) {
          await query(
            "UPDATE tool_master SET unit_price = COALESCE(unit_price, $1) WHERE tool_id = $2",
            [lineUnitPrice, masterTool.tool_id]
          );
        }
      }

      const lineTotal = Number((lineQty * lineUnitPrice).toFixed(2));
      overallTotal += lineTotal;
      totalQty += lineQty;

      processedItems.push({
        tool_id: masterTool.tool_id,
        tool_name: lineToolName || masterTool.name,
        qty: lineQty,
        uom: lineUom,
        list_price: rawListPrice,
        discount_pct: lineDiscountPct,
        discounted_price: lineUnitPrice,
        unit_price: lineUnitPrice,
        total_price: lineTotal,
        notes: lineNotes,
        is_new_tool: isNewTool,
        category: lineCategory,
        tool_type: lineType,
        brand: lineBrand,
      });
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
    const primaryItem = processedItems[0];
    const finalEstimatedValue = Number(overallTotal.toFixed(2));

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
        requiredDate,
        reason,
        description,
        JSON.stringify(attachments),
        priority,
        requestedBy,
        vendorName,
        quotationNo,
        quotationDate,
        finalEstimatedValue,
      ]
    );

    const prId = inserted?.id;

    // Insert all line items into p2p_pr_items
    for (const item of processedItems) {
      await query(
        `INSERT INTO p2p_pr_items (
          pr_id, tool_id, tool_name, qty, uom, list_price, discount_pct, discounted_price,
          unit_price, total_price, notes, is_new_tool, category, tool_type, brand
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [
          prId,
          item.tool_id,
          item.tool_name,
          item.qty,
          item.uom,
          item.list_price,
          item.discount_pct,
          item.discounted_price,
          item.unit_price,
          item.total_price,
          item.notes,
          item.is_new_tool,
          item.category,
          item.tool_type,
          item.brand,
        ]
      );
    }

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
      [primaryItem.tool_id]
    );
    await queueNotificationEvent({
      eventType: "PR_SUBMITTED",
      entityType: "PR",
      entityId: prNo,
      idempotencyKey: `PR_SUBMITTED:${prNo}`,
      payload: {
        id: prId,
        pr_no: prNo,
        tool_id: primaryItem.tool_id,
        tool_name: primaryItem.tool_name,
        qty: totalQty,
        required_date: requiredDate,
        reason,
        description,
        attachments,
        priority,
        requested_by: requestedBy,
        vendor_name: vendorName,
        quotation_no: quotationNo,
        quotation_date: quotationDate,
        total_estimated_value: finalEstimatedValue,
        items: processedItems,
        current_avail: inv?.avail ?? 0,
        created_at: new Date().toISOString(),
      },
    });

    return NextResponse.json({
      ok: true,
      message: `Purchase Requisition ${prNo} raised for supplier ${vendorName || 'General'} with ${processedItems.length} tool line(s).`,
      pr: { ...inserted, items: processedItems },
    });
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

    // Check authority: Plant Head, CEO / MD, Admin, or Super Admin
    const canApprove = ["plant_head", "super_admin", "admin", "ceo", "md"].includes(user.role || "");
    if (!canApprove) {
      return NextResponse.json({
        error: "Permission denied: Only Plant Head, CEO / MD, or Admin can authorize or reject Purchase Requisitions.",
      }, { status: 403 });
    }

    const body = await req.json();
    const id = Number(body.id);
    const action = String(body.action || "").toUpperCase(); // 'APPROVE' | 'REJECT'
    const remarks = String(body.remarks || body.approval_remarks || "").trim();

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

    // When a PR is rejected by CEO or Plant Head, any associated PO is immediately and permanently cancelled/rejected
    if (nextStatus === "REJECTED") {
      const cancelRemark = `Associated PR ${updated.pr_no} was permanently rejected by ${approvedBy}: ${remarks || "No reason given"}. Entire requisition cancelled.`;
      await query(
        `UPDATE p2p_po 
         SET status = 'CANCELLED', 
             ceo_remarks = COALESCE(ceo_remarks || ' | ', '') || $1,
             updated_at = NOW()
         WHERE pr_id = $2 AND status != 'CANCELLED'`,
        [cancelRemark, id]
      );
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
