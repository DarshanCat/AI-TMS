import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { queueNotificationEvent } from "@/lib/notifications/notification.service";

// GET /api/p2p/engraving - List laser engraving and inward staging queue
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    // Role check: Only Engineer, Manager, Admin, or Super Admin can mark laser engraving and commit to Master
    const canEngrave = ["engineer", "manager", "admin", "super_admin"].includes(user.role || "");
    if (!canEngrave) {
      return NextResponse.json({
        error: "Permission denied: Shank laser engraving and Master Inward must be performed by an Engineer, Manager, or Admin."
      }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    let sql = `
      SELECT 
        eng.id,
        eng.engraving_no,
        eng.qa_id,
        eng.po_id,
        eng.tool_id,
        eng.qty,
        eng.vendor_rated_life,
        eng.unit_price,
        eng.engraving_text,
        eng.engraved_by,
        eng.engraved_at,
        eng.is_engraved,
        eng.is_added_to_inventory,
        eng.added_at,
        eng.status,
        eng.created_at,
        tm.name AS tool_name,
        tm.type AS tool_type,
        tm.brand AS tool_brand,
        tm.storage_location AS storage_loc,
        COALESCE(ti.avail, 0) AS current_avail,
        COALESCE(ti.inuse, 0) AS current_inuse,
        qa.qa_no,
        qa.accepted_qty,
        grn.grn_no,
        grn.dc_no,
        grn.invoice_no,
        po.po_no,
        po.vendor_name,
        po.life_uom
      FROM p2p_engraving eng
      JOIN tool_master tm ON eng.tool_id = tm.tool_id
      LEFT JOIN tool_inventory ti ON eng.tool_id = ti.tool_id
      JOIN p2p_qa qa ON eng.qa_id = qa.id
      JOIN p2p_grn grn ON qa.grn_id = grn.id
      JOIN p2p_po po ON eng.po_id = po.id
    `;

    const params: any[] = [];
    if (status && status !== "ALL") {
      params.push(status);
      sql += ` WHERE eng.status = $1`;
    }

    sql += ` ORDER BY eng.created_at DESC`;

    const queue = await query(sql, params);
    return NextResponse.json({ queue });
  } catch (err: any) {
    console.error("GET /api/p2p/engraving error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch engraving queue" }, { status: 500 });
  }
}

// PATCH /api/p2p/engraving - Mark Engraved or Commit to Tool Master / Inventory
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    // Role check: Only Engineer, Manager, Admin, or Super Admin can mark laser engraving and commit to Master
    const canEngrave = ["engineer", "manager", "admin", "super_admin"].includes(user.role || "");
    if (!canEngrave) {
      return NextResponse.json({
        error: "Permission denied: Shank laser engraving and Master Inward must be performed by an Engineer, Manager, or Admin."
      }, { status: 403 });
    }

    const body = await req.json();
    const { id, action, custom_text, storage_location } = body;

    if (!id || !action) {
      return NextResponse.json({ error: "Engraving ID and action are required." }, { status: 400 });
    }

    const item = await queryOne(`
      SELECT 
        eng.*,
        po.po_no,
        po.vendor_name,
        po.life_uom,
        grn.grn_no,
        grn.dc_no,
        grn.invoice_no,
        qa.qa_no
      FROM p2p_engraving eng
      JOIN p2p_po po ON eng.po_id = po.id
      JOIN p2p_qa qa ON eng.qa_id = qa.id
      JOIN p2p_grn grn ON qa.grn_id = grn.id
      WHERE eng.id = $1
    `, [id]);

    if (!item) {
      return NextResponse.json({ error: `Engraving record #${id} not found.` }, { status: 404 });
    }

    const operatorName = user.email || user.name || "operator";

    // Action 1: Mark Laser Engraving Complete
    if (action === "mark_engraved") {
      if (item.is_engraved) {
        return NextResponse.json({ error: "Tool(s) already marked as laser engraved." }, { status: 400 });
      }

      const updated = await queryOne(`
        UPDATE p2p_engraving
        SET 
          is_engraved = TRUE,
          engraved_by = $1,
          engraved_at = NOW(),
          engraving_text = COALESCE($2, engraving_text),
          status = 'ENGRAVED'
        WHERE id = $3
        RETURNING *
      `, [operatorName, custom_text ? String(custom_text).trim() : null, id]);

      // Queue ENGRAVING_COMPLETED notification event
      await queueNotificationEvent({
        eventType: "ENGRAVING_COMPLETED",
        entityType: "ENGRAVING",
        entityId: item.engraving_no,
        idempotencyKey: `ENGRAVING_COMPLETED:${item.engraving_no}`,
        payload: {
          id: item.id,
          engraving_no: item.engraving_no,
          po_no: item.po_no,
          tool_id: item.tool_id,
          qty: item.qty,
        },
      });

      return NextResponse.json({
        ok: true,
        message: `Engraving completed for ${item.qty} pcs of tool ${item.tool_id}. Ready to add to Tool Master & Inventory.`,
        item: updated
      });
    }

    // Action 2: Register in Tool Master (stock is inwarded separately via Tool Entries Log -> Inward)
    if (action === "commit_to_master") {
      if (item.is_added_to_inventory) {
        return NextResponse.json({ error: "This batch has already been registered in Tool Master." }, { status: 400 });
      }

      const qtyToAdd = item.qty;
      const ratedLife = Number(item.vendor_rated_life) || 0;
      const lifeUom = item.life_uom || "Meters";
      const cleanLoc = storage_location ? String(storage_location).trim() : "";

      // 1. Ensure tool_inventory row exists and sync metadata/location (DO NOT increment avail/owned — inwarded via Tool Entries Log)
      const masterToolInfo = await queryOne<{ name: string; type: string; storage_location: string }>(
        "SELECT name, type, storage_location FROM tool_master WHERE tool_id = $1",
        [item.tool_id]
      );
      const existingInv = await queryOne(
        "SELECT tool_id, avail, inuse FROM tool_inventory WHERE tool_id = $1",
        [item.tool_id]
      );

      if (existingInv) {
        await query(`
          UPDATE tool_inventory
          SET 
            expected_life = CASE WHEN $1 > 0 THEN $1 ELSE expected_life END,
            life_uom = COALESCE($2, life_uom),
            loc = CASE WHEN $3 <> '' THEN $3 ELSE loc END,
            updated_at = NOW()
          WHERE tool_id = $4
        `, [ratedLife, lifeUom, cleanLoc, item.tool_id]);
      } else {
        await query(`
          INSERT INTO tool_inventory (
            tool_id, name, type, loc, status,
            avail, inuse, wregr, atregr, wscrap, scrap, owned,
            expected_life, life_uom, updated_at
          )
          VALUES (
            $1, $2, $3, COALESCE(NULLIF($4, ''), 'VSPL store'), 'Available',
            0, 0, 0, 0, 0, 0, 0,
            $5, $6, NOW()
          )
        `, [
          item.tool_id,
          masterToolInfo?.name || item.tool_id,
          masterToolInfo?.type || "Solid Carbide",
          cleanLoc || masterToolInfo?.storage_location || "VSPL store",
          ratedLife > 0 ? ratedLife : null,
          lifeUom,
        ]);
      }

      // 2. Synchronize expected_life & storage_location into tool_master if specified
      if (ratedLife > 0 || cleanLoc) {
        await query(`
          UPDATE tool_master
          SET 
            expected_life = CASE WHEN $1 > 0 THEN $1 ELSE expected_life END,
            life_uom = COALESCE($2, life_uom),
            storage_location = CASE WHEN $3 <> '' THEN $3 ELSE storage_location END,
            updated_at = NOW()
          WHERE tool_id = $4
        `, [ratedLife, lifeUom, cleanLoc, item.tool_id]);
      }

      // 3. Update p2p_engraving status to ADDED_TO_MASTER (ready for Tool Entries Log -> Inward)
      const finalized = await queryOne(`
        UPDATE p2p_engraving
        SET 
          is_engraved = TRUE,
          engraved_by = COALESCE(engraved_by, $1),
          engraved_at = COALESCE(engraved_at, NOW()),
          is_added_to_inventory = TRUE,
          added_at = NOW(),
          status = 'ADDED_TO_MASTER'
        WHERE id = $2
        RETURNING *
      `, [operatorName, id]);

      // Queue MASTER_INWARD_COMPLETED notification event
      await queueNotificationEvent({
        eventType: "MASTER_INWARD_COMPLETED",
        entityType: "ENGRAVING",
        entityId: item.engraving_no,
        idempotencyKey: `MASTER_INWARD_COMPLETED:${item.engraving_no}`,
        payload: {
          id: item.id,
          po_no: item.po_no,
          tool_id: item.tool_id,
          qty: qtyToAdd,
        },
      });

      return NextResponse.json({
        ok: true,
        message: `${item.tool_id} registered in Tool Master (Location: ${cleanLoc || masterToolInfo?.storage_location || "VSPL store"}). Please inward ${qtyToAdd} pcs via Tool Entries (Log) → 1 · Inward.`,
        item: finalized
      });
    }

    return NextResponse.json({ error: `Unknown action '${action}'.` }, { status: 400 });
  } catch (err: any) {
    console.error("PATCH /api/p2p/engraving error:", err);
    return NextResponse.json({ error: err.message || "Failed to update engraving item" }, { status: 500 });
  }
}
