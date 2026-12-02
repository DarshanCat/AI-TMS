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
        po.subtotal_amount,
        po.discount_amount,
        po.tax_type,
        po.gst_rate,
        po.cgst_pct,
        po.cgst_amount,
        po.sgst_pct,
        po.sgst_amount,
        po.igst_pct,
        po.igst_amount,
        po.tax_amount,
        po.vendor_name,
        po.vendor_code,
        po.vendor_rated_life,
        po.life_uom,
        po.delivery_terms,
        po.expected_delivery,
        po.description,
        COALESCE(po.attachments, '[]'::jsonb) AS attachments,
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
      LEFT JOIN tool_master tm ON LOWER(TRIM(po.tool_id)) = LOWER(TRIM(tm.tool_id))
      LEFT JOIN p2p_pr pr ON po.pr_id = pr.id
    `;

    const params: any[] = [];
    if (status && status !== "ALL") {
      params.push(status);
      sql += ` WHERE po.status = $1`;
    }

    sql += ` ORDER BY po.created_at DESC`;

    const pos = await query(sql, params);

    // Fetch line items for each PO
    if (pos.length > 0) {
      const poIds = pos.map((p: any) => p.id);
      const items = await query(
        `SELECT poi.id, poi.po_id, poi.pr_id, poi.tool_id, poi.tool_name, poi.qty, poi.unit_price, poi.total_price,
                poi.uom, poi.list_price, poi.discount_pct, poi.discounted_price, poi.taxable_amount,
                poi.vendor_rated_life, poi.life_uom, poi.notes,
                poi.is_new_tool, poi.category, poi.tool_type, poi.brand,
                pr.pr_no,
                COALESCE(poi.tool_type, tm.type) AS tool_type_display,
                COALESCE(poi.brand, tm.brand) AS tool_brand_display
         FROM p2p_po_items poi
         LEFT JOIN p2p_pr pr ON poi.pr_id = pr.id
         LEFT JOIN tool_master tm ON poi.tool_id = tm.tool_id
         WHERE poi.po_id = ANY($1::int[])
         ORDER BY poi.id ASC`,
        [poIds]
      );
      const itemsMap: Record<number, any[]> = {};
      for (const it of items) {
        if (!itemsMap[it.po_id]) itemsMap[it.po_id] = [];
        itemsMap[it.po_id].push(it);
      }
      for (const p of pos) {
        p.items = itemsMap[p.id] && itemsMap[p.id].length > 0 ? itemsMap[p.id] : [
          {
            id: p.id,
            po_id: p.id,
            pr_id: p.pr_id,
            tool_id: p.tool_id,
            tool_name: p.tool_name,
            qty: p.qty,
            uom: p.life_uom || "PCS",
            list_price: p.unit_price,
            discount_pct: 0,
            discounted_price: p.unit_price,
            taxable_amount: p.total_price,
            unit_price: p.unit_price,
            total_price: p.total_price,
            vendor_rated_life: p.vendor_rated_life,
            life_uom: p.life_uom,
          }
        ];
      }
    }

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
    const userRoleLower = (user.role || "").toLowerCase();
    const canCreatePO = ["accounts", "super_admin", "admin"].includes(userRoleLower);
    if (!canCreatePO) {
      return NextResponse.json({
        error: "Permission denied: Purchase Orders must be created by the Accounts / Purchase Team."
      }, { status: 403 });
    }
    const isStrictAccounts = userRoleLower === "accounts";

    const body = await req.json();
    const vendorName = String(body.vendor_name || "").trim();
    const vendorCode = String(body.vendor_code || "").trim();
    const deliveryTerms = String(body.delivery_terms || "").trim();
    const expectedDelivery = body.expected_delivery || null;
    const description = String(body.description || "").trim();
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];

    const taxType = String(body.tax_type || "INTRA_CGST_SGST").toUpperCase();
    const gstRate = body.gst_rate !== undefined ? Number(body.gst_rate) : 18;

    if (!vendorName) {
      return NextResponse.json({ error: "Vendor name is required." }, { status: 400 });
    }

    // Determine line items: either body.items array OR single legacy fields
    let rawItems: any[] = [];
    if (Array.isArray(body.items) && body.items.length > 0) {
      rawItems = body.items;
    } else {
      rawItems = [{
        pr_id: body.pr_id ? Number(body.pr_id) : null,
        tool_id: body.tool_id,
        qty: body.qty,
        uom: body.uom || "PCS",
        list_price: body.list_price || body.unit_price,
        discount_pct: body.discount_pct || 0,
        discounted_price: body.discounted_price || body.unit_price,
        unit_price: body.unit_price,
        vendor_rated_life: body.vendor_rated_life,
        life_uom: body.life_uom,
        notes: body.notes,
      }];
    }

    // Process & validate every item line
    const processedItems: Array<{
      pr_id: number | null;
      pr_no?: string;
      tool_id: string;
      tool_name: string;
      qty: number;
      uom: string;
      list_price: number;
      discount_pct: number;
      discounted_price: number;
      taxable_amount: number;
      unit_price: number;
      total_price: number;
      vendor_rated_life: number;
      life_uom: string;
      notes: string;
      is_new_tool?: boolean;
      category?: string;
      tool_type?: string;
      brand?: string;
    }> = [];

    let overallGross = 0;
    let overallDiscount = 0;
    let overallTaxable = 0;
    let totalQty = 0;
    const prIdsToMarkOrdered: number[] = [];

    for (let i = 0; i < rawItems.length; i++) {
      const it = rawItems[i];
      let linePrId = it.pr_id ? Number(it.pr_id) : null;
      let lineToolId = String(it.tool_id || "").trim();
      let lineQty = Number(it.qty);
      const lineUom = String(it.uom || "PCS").trim().toUpperCase();
      
      // Commercials: List price, discount, discounted price
      let rawListPrice = Number(it.list_price || it.unit_price || 0);
      let lineDiscountPct = Number(it.discount_pct || 0);
      if (lineDiscountPct < 0) lineDiscountPct = 0;
      if (lineDiscountPct > 100) lineDiscountPct = 100;
      
      let lineDiscountedPrice = it.discounted_price !== undefined 
        ? Number(it.discounted_price) 
        : Number((rawListPrice * (1 - lineDiscountPct / 100)).toFixed(2));
      
      if (lineDiscountedPrice <= 0 && rawListPrice > 0) {
        lineDiscountedPrice = Number((rawListPrice * (1 - lineDiscountPct / 100)).toFixed(2));
      }

      const lineUnitPrice = lineDiscountedPrice > 0 ? lineDiscountedPrice : rawListPrice;
      const lineRatedLife = Number(it.vendor_rated_life || 0);
      const lineLifeUom = String(it.life_uom || "Meters").trim();
      const lineNotes = String(it.notes || "").trim();

      if (rawListPrice <= 0 && lineUnitPrice <= 0) {
        return NextResponse.json({ error: `Line ${i + 1}: Unit price must be greater than zero.` }, { status: 400 });
      }
      if (rawListPrice <= 0) rawListPrice = lineUnitPrice;

      let linePrNo: string | undefined;
      if (linePrId) {
        const pr = await queryOne<any>("SELECT * FROM p2p_pr WHERE id = $1", [linePrId]);
        if (!pr) {
          return NextResponse.json({ error: `Line ${i + 1}: Linked PR not found.` }, { status: 404 });
        }
        if (pr.status !== "APPROVED" && pr.status !== "ORDERED") {
          return NextResponse.json({
            error: `Line ${i + 1}: PR #${pr.pr_no} has status "${pr.status}". Only approved PRs can be converted to PO.`
          }, { status: 400 });
        }
        linePrNo = pr.pr_no;
        if (!lineToolId) lineToolId = pr.tool_id;
        if (!lineQty || lineQty <= 0) lineQty = pr.qty;
        prIdsToMarkOrdered.push(linePrId);
      }

      if (!lineToolId) {
        return NextResponse.json({ error: `Line ${i + 1}: Tool ID is required.` }, { status: 400 });
      }
      if (!Number.isInteger(lineQty) || lineQty <= 0) {
        return NextResponse.json({ error: `Line ${i + 1}: Quantity must be a positive whole number >= 1.` }, { status: 400 });
      }

      let masterTool = await queryOne<{ tool_id: string; name: string }>(
        "SELECT tool_id, name FROM tool_master WHERE LOWER(tool_id) = LOWER($1)",
        [lineToolId]
      );
      if (!masterTool) {
        // Register in tool_master if not already present
        const finalName = String(it.tool_name || lineToolId).trim();
        const lineType = String(it.tool_type || "Solid Carbide").trim();
        const lineBrand = String(it.brand || vendorName || "").trim();
        const lineCategory = ["A", "B", "C"].includes(it.category) ? it.category : "B";

        await query(
          `INSERT INTO tool_master (
            tool_id, name, type, brand, vendor, unit_price, category,
            expected_life, max_regrind, storage_location, regrind_count, current_life
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, 'VSPL store', 0, 0
          ) ON CONFLICT (tool_id) DO UPDATE SET
            name = EXCLUDED.name,
            unit_price = COALESCE(EXCLUDED.unit_price, tool_master.unit_price)`,
          [
            lineToolId,
            finalName,
            lineType,
            lineBrand,
            vendorName || lineBrand,
            lineUnitPrice > 0 ? lineUnitPrice : null,
            lineCategory,
            lineRatedLife > 0 ? lineRatedLife : 60,
            2,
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
      }

      const lineGross = Number((lineQty * rawListPrice).toFixed(2));
      const lineTaxable = Number((lineQty * lineUnitPrice).toFixed(2));
      const lineDiscAmount = Number((lineGross - lineTaxable).toFixed(2));

      overallGross += lineGross;
      overallDiscount += lineDiscAmount;
      overallTaxable += lineTaxable;
      totalQty += lineQty;

      processedItems.push({
        pr_id: linePrId,
        pr_no: linePrNo,
        tool_id: lineToolId,
        tool_name: String(it.tool_name || masterTool.name).trim(),
        qty: lineQty,
        uom: lineUom,
        list_price: rawListPrice,
        discount_pct: lineDiscountPct,
        discounted_price: lineUnitPrice,
        taxable_amount: lineTaxable,
        unit_price: lineUnitPrice,
        total_price: lineTaxable,
        vendor_rated_life: lineRatedLife,
        life_uom: lineLifeUom,
        notes: lineNotes,
        is_new_tool: Boolean(it.is_new_tool),
        category: it.category || "B",
        tool_type: it.tool_type || "",
        brand: it.brand || "",
      });
    }

    // Calculate Taxes based on taxType & gstRate
    if (isStrictAccounts && prIdsToMarkOrdered.length === 0) {
      return NextResponse.json({
        error: "Permission denied: Accounts can only create Purchase Orders from an Approved PR."
      }, { status: 403 });
    }

    let cgstPct = 0;
    let cgstAmount = 0;
    let sgstPct = 0;
    let sgstAmount = 0;
    let igstPct = 0;
    let igstAmount = 0;
    let taxAmount = 0;

    if (taxType === "INTER_IGST") {
      igstPct = gstRate;
      igstAmount = Number(((overallTaxable * igstPct) / 100).toFixed(2));
      taxAmount = igstAmount;
    } else if (taxType === "EXEMPT" || gstRate === 0) {
      // 0 tax
      taxAmount = 0;
    } else {
      // Default: INTRA_CGST_SGST
      cgstPct = Number((gstRate / 2).toFixed(2));
      sgstPct = Number((gstRate / 2).toFixed(2));
      cgstAmount = Number(((overallTaxable * cgstPct) / 100).toFixed(2));
      sgstAmount = Number(((overallTaxable * sgstPct) / 100).toFixed(2));
      taxAmount = Number((cgstAmount + sgstAmount).toFixed(2));
    }

    const finalTotalPrice = Number((overallTaxable + taxAmount).toFixed(2));

    // Auto-generate PO Number: PO-YYYYMMDD-XXXX
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const countRes = await queryOne<{ count: string }>(
      "SELECT COUNT(*) AS count FROM p2p_po WHERE po_no LIKE $1",
      [`PO-${dateStr}-%`]
    );
    const nextSeq = String(Number(countRes?.count || 0) + 1).padStart(3, "0");
    const poNo = `PO-${dateStr}-${nextSeq}`;

    const primaryItem = processedItems[0];
    const createdBy = user.name || user.email;

    // Accounts creates PO in 'PENDING_CEO_APPROVAL' status for CEO & MD sign-off
    const inserted = await queryOne(
      `INSERT INTO p2p_po (
        po_no, pr_id, tool_id, qty, unit_price, total_price,
        subtotal_amount, discount_amount, tax_type, gst_rate,
        cgst_pct, cgst_amount, sgst_pct, sgst_amount, igst_pct, igst_amount, tax_amount,
        vendor_name, vendor_code, vendor_rated_life, life_uom,
        delivery_terms, expected_delivery, description, attachments,
        status, placed_by, placed_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17,
        $18, $19, $20, $21,
        $22, $23, $24, $25,
        'PENDING_CEO_APPROVAL', $26, NOW()
      )
      RETURNING *`,
      [
        poNo,
        primaryItem.pr_id,
        primaryItem.tool_id,
        totalQty,
        primaryItem.unit_price,
        finalTotalPrice,
        Number(overallGross.toFixed(2)),
        Number(overallDiscount.toFixed(2)),
        taxType,
        gstRate,
        cgstPct,
        cgstAmount,
        sgstPct,
        sgstAmount,
        igstPct,
        igstAmount,
        taxAmount,
        vendorName,
        vendorCode,
        primaryItem.vendor_rated_life,
        primaryItem.life_uom,
        deliveryTerms,
        expectedDelivery,
        description,
        JSON.stringify(attachments),
        createdBy,
      ]
    );

    const poId = inserted?.id;

    // Insert all line items into p2p_po_items
    for (const item of processedItems) {
      await query(
        `INSERT INTO p2p_po_items (
          po_id, pr_id, tool_id, tool_name, qty, uom, list_price, discount_pct, discounted_price, taxable_amount,
          unit_price, total_price, vendor_rated_life, life_uom, notes,
          is_new_tool, category, tool_type, brand
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
        [
          poId,
          item.pr_id,
          item.tool_id,
          item.tool_name,
          item.qty,
          item.uom,
          item.list_price,
          item.discount_pct,
          item.discounted_price,
          item.taxable_amount,
          item.unit_price,
          item.total_price,
          item.vendor_rated_life,
          item.life_uom,
          item.notes,
          (item as any).is_new_tool || false,
          (item as any).category || "B",
          (item as any).tool_type || "",
          (item as any).brand || "",
        ]
      );
    }

    // Mark all linked PRs as ORDERED
    if (prIdsToMarkOrdered.length > 0) {
      await query("UPDATE p2p_pr SET status = 'ORDERED', updated_at = NOW() WHERE id = ANY($1::int[])", [prIdsToMarkOrdered]);
    }

    // Link uploaded attachment records with this poNo
    if (attachments.length > 0) {
      const attachmentIds = attachments
        .map((a: any) => Number(a.id))
        .filter((id: number) => !isNaN(id) && id > 0);
      if (attachmentIds.length > 0) {
        await query(
          "UPDATE p2p_attachments SET entity_id = $1 WHERE id = ANY($2::int[])",
          [poNo, attachmentIds]
        );
      }
    }

    // PRIORITY 1: Asynchronously queue CEO/MD approval alert (never blocks business transaction)
    await queueNotificationEvent({
      eventType: "PO_SUBMITTED_FOR_APPROVAL",
      entityType: "PO",
      entityId: poNo,
      idempotencyKey: `PO_SUBMITTED_FOR_APPROVAL:${poNo}`,
      payload: {
        id: poId,
        po_no: poNo,
        pr_id: primaryItem.pr_id,
        pr_no: processedItems.map(p => p.pr_no).filter(Boolean).join(", ") || (primaryItem.pr_id ? `PR #${primaryItem.pr_id}` : "Direct Order"),
        tool_id: primaryItem.tool_id,
        tool_name: primaryItem.tool_name,
        qty: totalQty,
        unit_price: primaryItem.unit_price,
        total_price: finalTotalPrice,
        vendor_name: vendorName,
        vendor_rated_life: primaryItem.vendor_rated_life,
        life_uom: primaryItem.life_uom,
        placed_by: createdBy,
        expected_delivery: expectedDelivery,
        description,
        attachments,
        items: processedItems,
        submitted_at: new Date().toISOString(),
      },
    });

    return NextResponse.json({
      ok: true,
      message: `Purchase Order ${poNo} created by Accounts with ${processedItems.length} line(s) and submitted for CEO & MD approval.`,
      po: { ...inserted, items: processedItems }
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

    // Action 3: Revise & Resubmit (Accounts changes PO based on CEO rejection reason and resends)
    if (action === "revise_and_resubmit") {
      const canRevise = ["accounts", "super_admin", "admin"].includes(user.role || "");
      if (!canRevise) {
        return NextResponse.json({
          error: "Permission denied: Only Accounts or Admin can revise and resubmit a Purchase Order."
        }, { status: 403 });
      }

      if (po.status !== "REJECTED_BY_CEO" && po.status !== "PENDING_CEO_APPROVAL") {
        return NextResponse.json({
          error: `PO ${po.po_no} has status '${po.status}' and cannot be revised.`
        }, { status: 400 });
      }

      const rawItems = Array.isArray(body.items) && body.items.length > 0 ? body.items : null;
      let totalQty = po.qty;
      let totalPrice = po.total_price;
      let subtotalAmount = po.subtotal_amount || po.total_price;
      let discountAmount = po.discount_amount || 0;
      let taxType = body.tax_type !== undefined ? String(body.tax_type).toUpperCase() : (po.tax_type || "INTRA_CGST_SGST");
      let gstRate = body.gst_rate !== undefined ? Number(body.gst_rate) : (po.gst_rate !== null ? Number(po.gst_rate) : 18);
      let cgstPct = 0;
      let cgstAmount = 0;
      let sgstPct = 0;
      let sgstAmount = 0;
      let igstPct = 0;
      let igstAmount = 0;
      let taxAmount = 0;

      if (rawItems) {
        totalQty = 0;
        let overallGross = 0;
        let overallDiscount = 0;
        let overallTaxable = 0;

        // Update line items
        for (const item of rawItems) {
          const itemQty = Number(item.qty) || 1;
          const rawListPrice = Number(item.list_price || item.unit_price || 0);
          const itemDiscountPct = Number(item.discount_pct || 0);
          let itemDiscountedPrice = item.discounted_price !== undefined 
            ? Number(item.discounted_price) 
            : Number((rawListPrice * (1 - itemDiscountPct / 100)).toFixed(2));
          
          if (itemDiscountedPrice <= 0 && rawListPrice > 0) {
            itemDiscountedPrice = Number((rawListPrice * (1 - itemDiscountPct / 100)).toFixed(2));
          }

          const itemUnitPrice = itemDiscountedPrice > 0 ? itemDiscountedPrice : rawListPrice;
          const itemGross = Number((itemQty * rawListPrice).toFixed(2));
          const itemTaxable = Number((itemQty * itemUnitPrice).toFixed(2));
          const itemDisc = Number((itemGross - itemTaxable).toFixed(2));
          const itemUom = String(item.uom || "PCS").trim().toUpperCase();

          totalQty += itemQty;
          overallGross += itemGross;
          overallDiscount += itemDisc;
          overallTaxable += itemTaxable;

          if (item.id) {
            await query(
              `UPDATE p2p_po_items
               SET qty = $1, uom = $2, list_price = $3, discount_pct = $4, discounted_price = $5, taxable_amount = $6,
                   unit_price = $7, total_price = $8, 
                   vendor_rated_life = COALESCE($9, vendor_rated_life),
                   notes = COALESCE($10, notes),
                   delivery_terms = COALESCE($11, delivery_terms)
               WHERE id = $12 AND po_id = $13`,
              [
                itemQty,
                itemUom,
                rawListPrice,
                itemDiscountPct,
                itemDiscountedPrice,
                itemTaxable,
                itemUnitPrice,
                itemTaxable,
                item.vendor_rated_life ? Number(item.vendor_rated_life) : null,
                item.notes ? String(item.notes).trim() : null,
                item.delivery_terms ? String(item.delivery_terms).trim() : null,
                item.id,
                id,
              ]
            );
          }
        }

        subtotalAmount = Number(overallGross.toFixed(2));
        discountAmount = Number(overallDiscount.toFixed(2));

        if (taxType === "INTER_IGST") {
          igstPct = gstRate;
          igstAmount = Number(((overallTaxable * igstPct) / 100).toFixed(2));
          taxAmount = igstAmount;
        } else if (taxType === "EXEMPT" || gstRate === 0) {
          taxAmount = 0;
        } else {
          cgstPct = Number((gstRate / 2).toFixed(2));
          sgstPct = Number((gstRate / 2).toFixed(2));
          cgstAmount = Number(((overallTaxable * cgstPct) / 100).toFixed(2));
          sgstAmount = Number(((overallTaxable * sgstPct) / 100).toFixed(2));
          taxAmount = Number((cgstAmount + sgstAmount).toFixed(2));
        }

        totalPrice = Number((overallTaxable + taxAmount).toFixed(2));
      }

      const deliveryTerms = body.delivery_terms !== undefined ? String(body.delivery_terms).trim() : po.delivery_terms;
      const expectedDelivery = body.expected_delivery || po.expected_delivery;
      const description = body.description !== undefined ? String(body.description).trim() : po.description;
      const revisionNote = remarks ? `Revised by Accounts: ${remarks}` : `Revised and resubmitted by ${userName}`;
      const updatedRemarks = po.ceo_remarks ? `${po.ceo_remarks} | [${revisionNote}]` : revisionNote;

      const updated = await queryOne(
        `UPDATE p2p_po
         SET status = 'PENDING_CEO_APPROVAL',
             qty = $1,
             total_price = $2,
             subtotal_amount = $3,
             discount_amount = $4,
             tax_type = $5,
             gst_rate = $6,
             cgst_pct = $7,
             cgst_amount = $8,
             sgst_pct = $9,
             sgst_amount = $10,
             igst_pct = $11,
             igst_amount = $12,
             tax_amount = $13,
             delivery_terms = $14,
             expected_delivery = $15,
             description = $16,
             ceo_approved_by = NULL,
             ceo_approved_at = NULL,
             ceo_remarks = $17,
             updated_at = NOW()
         WHERE id = $18
         RETURNING *`,
        [
          totalQty,
          totalPrice,
          subtotalAmount,
          discountAmount,
          taxType,
          gstRate,
          cgstPct,
          cgstAmount,
          sgstPct,
          sgstAmount,
          igstPct,
          igstAmount,
          taxAmount,
          deliveryTerms,
          expectedDelivery,
          description,
          updatedRemarks,
          id
        ]
      );

      // Re-queue PO_SUBMITTED_FOR_APPROVAL notification event for CEO & MD
      await queueNotificationEvent({
        eventType: "PO_SUBMITTED_FOR_APPROVAL",
        entityType: "PO",
        entityId: po.po_no,
        idempotencyKey: `PO_RESUBMITTED:${po.po_no}:${Date.now()}`,
        payload: {
          id: po.id,
          po_no: po.po_no,
          vendor_name: po.vendor_name,
          total_price: totalPrice,
          placed_by: userName,
          is_revision: true,
          previous_feedback: po.ceo_remarks,
          revision_notes: remarks,
        },
      });

      return NextResponse.json({
        ok: true,
        message: `PO ${po.po_no} revised and resubmitted to CEO & MD for approval.`,
        po: updated
      });
    }

    return NextResponse.json({ error: `Unknown action '${action}'.` }, { status: 400 });
  } catch (err: any) {
    console.error("PO action error:", err);
    return NextResponse.json({ error: err.message || "Failed to process PO action." }, { status: 500 });
  }
}
