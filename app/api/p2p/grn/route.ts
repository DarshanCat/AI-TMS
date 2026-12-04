import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { queueNotificationEvent } from "@/lib/notifications/notification.service";

// GET /api/p2p/grn - List GRNs or POs eligible for receipt
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode");

    // Mode: pending_pos - returns POs that are in PLACED / PARTIAL_RECEIVED and can be inwarded
    if (mode === "pending_pos") {
      const pos = await query(`
        SELECT 
          po.id,
          po.po_no,
          po.tool_id,
          po.qty AS ordered_qty,
          po.vendor_name,
          po.unit_price,
          po.vendor_rated_life,
          po.life_uom,
          po.delivery_terms,
          po.expected_delivery,
          po.status,
          tm.name AS tool_name,
          tm.type AS tool_type,
          tm.brand AS tool_brand,
          tm.storage_location AS tool_loc,
          COALESCE((
            SELECT SUM(grn.received_qty) 
            FROM p2p_grn grn 
            WHERE grn.po_id = po.id AND grn.status != 'CANCELLED'
          ), 0)::int AS total_received_qty
        FROM p2p_po po
        JOIN tool_master tm ON po.tool_id = tm.tool_id
        WHERE po.status IN ('APPROVED_BY_CEO', 'PLACED', 'PARTIAL_RECEIVED')
        ORDER BY po.created_at DESC
      `);

      const pendingPOs = pos.filter((p: any) => p.ordered_qty > p.total_received_qty);
      if (pendingPOs.length > 0) {
        const poIds = pendingPOs.map((p: any) => p.id);
        const poItems = await query(
          `SELECT poi.po_id, poi.tool_id, poi.tool_name, COALESCE(poi.tool_type, tm.type, 'Solid Carbide') AS tool_type, poi.qty AS ordered_qty, COALESCE(poi.uom, 'PCS') AS uom
           FROM p2p_po_items poi
           LEFT JOIN tool_master tm ON LOWER(TRIM(poi.tool_id)) = LOWER(TRIM(tm.tool_id))
           WHERE poi.po_id = ANY($1::int[])
           ORDER BY poi.id ASC`,
          [poIds]
        );
        const poItemsMap: Record<number, any[]> = {};
        for (const it of poItems) {
          if (!poItemsMap[it.po_id]) poItemsMap[it.po_id] = [];
          poItemsMap[it.po_id].push(it);
        }
        for (const p of pendingPOs) {
          p.items = poItemsMap[p.id] && poItemsMap[p.id].length > 0
            ? poItemsMap[p.id]
            : [{ po_id: p.id, tool_id: p.tool_id, tool_name: p.tool_name, tool_type: p.tool_type, ordered_qty: p.ordered_qty, uom: "PCS" }];
        }
      }
      return NextResponse.json({ pendingPOs });
    }

    // Default: Return list of all GRNs with QA, Payment & PO details
    const grns = await query(`
      SELECT 
        grn.id,
        grn.grn_no,
        grn.po_id,
        grn.tool_id,
        grn.dc_no,
        grn.invoice_no,
        grn.ordered_qty,
        grn.received_qty,
        grn.received_by,
        grn.received_date,
        grn.status,
        grn.remarks,
        grn.payment_status,
        grn.payment_ref,
        grn.payment_date,
        grn.payment_done_by,
        grn.payment_done_at,
        grn.payment_remarks,
        grn.created_at,
        po.po_no,
        po.vendor_name,
        po.unit_price,
        po.total_price,
        po.vendor_rated_life,
        po.life_uom,
        tm.name AS tool_name,
        tm.type AS tool_type,
        tm.brand AS tool_brand,
        tm.storage_location AS tool_loc,
        qa.id AS qa_id,
        qa.qa_no,
        qa.accepted_qty,
        qa.rejected_qty,
        qa.status AS qa_status
      FROM p2p_grn grn
      JOIN p2p_po po ON grn.po_id = po.id
      JOIN tool_master tm ON grn.tool_id = tm.tool_id
      LEFT JOIN p2p_qa qa ON qa.grn_id = grn.id
      ORDER BY grn.created_at DESC
    `);

    if (grns.length > 0) {
      const grnIds = grns.map((g: any) => g.id);
      const poIds = Array.from(new Set(grns.map((g: any) => g.po_id).filter(Boolean)));
      const [grnItems, poItems] = await Promise.all([
        query(
          `SELECT gi.*, COALESCE(gi.tool_type, tm.type, 'Solid Carbide') AS resolved_type, tm.storage_location AS tool_loc
           FROM p2p_grn_items gi
           LEFT JOIN tool_master tm ON LOWER(TRIM(gi.tool_id)) = LOWER(TRIM(tm.tool_id))
           WHERE gi.grn_id = ANY($1::int[])
           ORDER BY gi.id ASC`,
          [grnIds]
        ).catch(() => []),
        poIds.length > 0
          ? query(
              `SELECT poi.po_id, poi.tool_id, poi.tool_name, COALESCE(poi.tool_type, tm.type, 'Solid Carbide') AS tool_type, poi.qty AS ordered_qty, tm.storage_location AS tool_loc
               FROM p2p_po_items poi
               LEFT JOIN tool_master tm ON LOWER(TRIM(poi.tool_id)) = LOWER(TRIM(tm.tool_id))
               WHERE poi.po_id = ANY($1::int[])
               ORDER BY poi.id ASC`,
              [poIds]
            ).catch(() => [])
          : Promise.resolve([]),
      ]);

      const grnItemsMap: Record<number, any[]> = {};
      for (const it of grnItems) {
        if (!grnItemsMap[it.grn_id]) grnItemsMap[it.grn_id] = [];
        grnItemsMap[it.grn_id].push({
          ...it,
          tool_type: it.resolved_type || it.tool_type || "Solid Carbide",
        });
      }

      const poItemsMap: Record<number, any[]> = {};
      for (const it of poItems) {
        if (!poItemsMap[it.po_id]) poItemsMap[it.po_id] = [];
        poItemsMap[it.po_id].push(it);
      }

      for (const g of grns) {
        if (grnItemsMap[g.id] && grnItemsMap[g.id].length > 0) {
          g.items = grnItemsMap[g.id];
        } else if (poItemsMap[g.po_id] && poItemsMap[g.po_id].length > 0) {
          g.items = poItemsMap[g.po_id].map((pit: any) => ({
            grn_id: g.id,
            po_id: g.po_id,
            tool_id: pit.tool_id,
            tool_name: pit.tool_name,
            tool_type: pit.tool_type,
            ordered_qty: pit.ordered_qty,
            received_qty: pit.ordered_qty,
            tool_loc: pit.tool_loc,
          }));
        } else {
          g.items = [{
            grn_id: g.id,
            po_id: g.po_id,
            tool_id: g.tool_id,
            tool_name: g.tool_name,
            tool_type: g.tool_type,
            ordered_qty: g.ordered_qty,
            received_qty: g.received_qty,
            tool_loc: g.tool_loc,
          }];
        }
      }
    }

    return NextResponse.json({ grns });
  } catch (err: any) {
    console.error("GET /api/p2p/grn error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch GRNs" }, { status: 500 });
  }
}

// POST /api/p2p/grn - Create Goods Receipt Note by Stores Team
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    // Check authority: Stores team, TMS Manager, Engineer, Manager, Admin, or Super Admin
    const canCreateGRN = ["stores", "store_keeper", "tms_manager", "manager", "engineer", "admin", "super_admin"].includes(user.role || "");
    if (!canCreateGRN) {
      return NextResponse.json({
        error: "Permission denied: Goods Receipt Notes (GRN) must be recorded by Stores, TMS Manager, or Admin."
      }, { status: 403 });
    }

    const body = await req.json();
    const { po_id, dc_no, invoice_no, received_qty, remarks, items } = body;

    if (!po_id) {
      return NextResponse.json({ error: "Purchase Order (po_id) is required." }, { status: 400 });
    }

    const lineItemsInput: Array<{
      tool_id: string;
      tool_name?: string;
      tool_type?: string;
      ordered_qty?: number;
      received_qty: number;
    }> = Array.isArray(items) && items.length > 0
      ? items
          .map((it: any) => ({
            tool_id: String(it.tool_id || "").trim(),
            tool_name: String(it.tool_name || "").trim(),
            tool_type: String(it.tool_type || "").trim(),
            ordered_qty: parseInt(it.ordered_qty, 10) || 0,
            received_qty: parseInt(it.received_qty, 10) || 0,
          }))
          .filter((it: any) => it.tool_id && it.received_qty > 0)
      : [];

    const rQty = lineItemsInput.length > 0
      ? lineItemsInput.reduce((sum, it) => sum + it.received_qty, 0)
      : parseInt(received_qty, 10);

    if (!rQty || rQty <= 0) {
      return NextResponse.json({ error: "Received quantity must be greater than 0." }, { status: 400 });
    }

    // 1. Fetch PO and verify status
    const po = await queryOne(`
      SELECT 
        po.id,
        po.po_no,
        po.tool_id,
        po.qty AS ordered_qty,
        po.status,
        COALESCE((
          SELECT SUM(grn.received_qty) 
          FROM p2p_grn grn 
          WHERE grn.po_id = po.id AND grn.status != 'CANCELLED'
        ), 0)::int AS total_received_qty
      FROM p2p_po po
      WHERE po.id = $1
    `, [po_id]);

    if (!po) {
      return NextResponse.json({ error: `PO with ID ${po_id} not found.` }, { status: 404 });
    }

    if (!["APPROVED_BY_CEO", "PLACED", "PARTIAL_RECEIVED"].includes(po.status)) {
      return NextResponse.json({
        error: `PO ${po.po_no} has status '${po.status}'. Goods can only be inwarded against approved or placed purchase orders.`
      }, { status: 400 });
    }

    const remainingQty = po.ordered_qty - po.total_received_qty;
    if (rQty > remainingQty) {
      return NextResponse.json({
        error: `Received qty (${rQty}) exceeds remaining order balance (${remainingQty} of ${po.ordered_qty}).`
      }, { status: 400 });
    }

    // 2. Generate GRN number: GRN-YYYYMMDD-XXX
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const countRes = await queryOne(
      "SELECT COUNT(*) AS c FROM p2p_grn WHERE grn_no LIKE $1",
      [`GRN-${today}-%`]
    );
    const seq = String(parseInt(countRes?.c || "0", 10) + 1).padStart(3, "0");
    const grn_no = `GRN-${today}-${seq}`;

    // 3. Insert into p2p_grn
    const newGrn = await queryOne(`
      INSERT INTO p2p_grn (
        grn_no,
        po_id,
        tool_id,
        dc_no,
        invoice_no,
        ordered_qty,
        received_qty,
        received_by,
        received_date,
        status,
        payment_status,
        remarks
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_DATE, 'PENDING_QA', 'PENDING_PAYMENT', $9)
      RETURNING *
    `, [
      grn_no,
      po.id,
      po.tool_id,
      dc_no ? String(dc_no).trim() : null,
      invoice_no ? String(invoice_no).trim() : null,
      po.ordered_qty,
      rQty,
      user.name || user.email || "store_team",
      remarks ? String(remarks).trim() : null,
    ]);

    // 3b. Insert per-tool GRN line items into p2p_grn_items
    if (newGrn?.id) {
      const itemsToInsert = lineItemsInput.length > 0
        ? lineItemsInput
        : [{
            tool_id: po.tool_id,
            tool_name: po.tool_id,
            tool_type: "",
            ordered_qty: po.ordered_qty,
            received_qty: rQty,
          }];

      for (const item of itemsToInsert) {
        await query(
          `INSERT INTO p2p_grn_items (grn_id, po_id, tool_id, tool_name, tool_type, ordered_qty, received_qty)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [newGrn.id, po.id, item.tool_id, item.tool_name || item.tool_id, item.tool_type || "", item.ordered_qty || item.received_qty, item.received_qty]
        );
      }
    }

    // 4. Update PO status
    const newTotalReceived = po.total_received_qty + rQty;
    const newPoStatus = newTotalReceived >= po.ordered_qty ? "RECEIVED" : "PARTIAL_RECEIVED";
    await query(
      "UPDATE p2p_po SET status = $1, updated_at = NOW() WHERE id = $2",
      [newPoStatus, po.id]
    );

    // Queue GOODS_RECEIVED notification event
    await queueNotificationEvent({
      eventType: "GOODS_RECEIVED",
      entityType: "GRN",
      entityId: grn_no,
      idempotencyKey: `GOODS_RECEIVED:${grn_no}`,
      payload: {
        id: newGrn?.id,
        grn_no,
        po_id: po.id,
        po_no: po.po_no,
        tool_id: po.tool_id,
        received_qty: rQty,
        dc_no,
        invoice_no,
        received_by: user.name || user.email,
      },
    });

    return NextResponse.json({
      ok: true,
      message: `GRN ${grn_no} recorded by Stores for ${rQty} units. Ready for QA inspection & Accounts payment.`,
      grn: newGrn,
      poStatus: newPoStatus
    });
  } catch (err: any) {
    console.error("POST /api/p2p/grn error:", err);
    return NextResponse.json({ error: err.message || "Failed to create GRN" }, { status: 500 });
  }
}

// PATCH /api/p2p/grn - Record Accounts Payment on GRN
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    // Role check: Only Accounts, Admin, or Super Admin can mark payments
    const canPay = ["accounts", "super_admin", "admin"].includes(user.role || "");
    if (!canPay) {
      return NextResponse.json({
        error: "Permission denied: Payment sign-off must be performed by the Accounts Team."
      }, { status: 403 });
    }

    const body = await req.json();
    const id = Number(body.id);
    const action = String(body.action || "").toLowerCase();
    const paymentRef = String(body.payment_ref || "").trim();
    const paymentDate = body.payment_date || new Date().toISOString().slice(0, 10);
    const paymentRemarks = String(body.payment_remarks || "").trim();

    if (!id) {
      return NextResponse.json({ error: "GRN ID is required." }, { status: 400 });
    }

    if (action === "record_payment") {
      const updated = await queryOne(`
        UPDATE p2p_grn
        SET 
          payment_status = 'PAYMENT_DONE',
          payment_ref = $1,
          payment_date = $2,
          payment_done_by = $3,
          payment_done_at = NOW(),
          payment_remarks = $4
        WHERE id = $5
        RETURNING *
      `, [paymentRef || "NEFT/RTGS Verified", paymentDate, user.name || user.email, paymentRemarks, id]);

      if (!updated) {
        return NextResponse.json({ error: "GRN not found." }, { status: 404 });
      }

      // Queue PAYMENT_COMPLETED notification event
      const poForPayment = await queryOne<{ po_no: string }>("SELECT po_no FROM p2p_po WHERE id = $1", [updated.po_id]);
      await queueNotificationEvent({
        eventType: "PAYMENT_COMPLETED",
        entityType: "GRN",
        entityId: updated.grn_no,
        idempotencyKey: `PAYMENT_COMPLETED:${updated.grn_no}`,
        payload: {
          id: updated.id,
          grn_no: updated.grn_no,
          po_id: updated.po_id,
          po_no: poForPayment?.po_no || "N/A",
          payment_ref: paymentRef,
          payment_date: paymentDate,
          payment_done_by: user.name || user.email,
        },
      });

      return NextResponse.json({
        ok: true,
        message: `Payment confirmed for GRN ${updated.grn_no} (Ref: ${paymentRef || "Verified"}).`,
        grn: updated
      });
    }

    return NextResponse.json({ error: `Unknown action '${action}'.` }, { status: 400 });
  } catch (err: any) {
    console.error("PATCH /api/p2p/grn error:", err);
    return NextResponse.json({ error: err.message || "Failed to record payment" }, { status: 500 });
  }
}
