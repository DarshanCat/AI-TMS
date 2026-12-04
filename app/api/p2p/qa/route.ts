import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { queueNotificationEvent } from "@/lib/notifications/notification.service";

// GET /api/p2p/qa - List QA Inspection records or GRNs pending inspection
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    // Role check: TMS Manager, QA Inspector, Engineer, Manager, Admin, or Super Admin can conduct QA inspection
    const canInspectQA = ["tms_manager", "qa_inspector", "manager", "engineer", "admin", "super_admin"].includes(user.role || "");
    if (!canInspectQA) {
      return NextResponse.json({
        error: "Permission denied: Technical QA inspection must be conducted by the TMS Manager or QA Incharge."
      }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode");

    // Mode: pending_grns - returns GRNs awaiting QA
    if (mode === "pending_grns") {
      const pendingGrns = await query(`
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
          po.po_no,
          po.vendor_name,
          po.unit_price,
          po.vendor_rated_life,
          po.life_uom,
          tm.name AS tool_name,
          tm.type AS tool_type,
          tm.brand AS tool_brand,
          tm.storage_location AS tool_loc,
          tm.expected_life AS master_expected_life
        FROM p2p_grn grn
        JOIN p2p_po po ON grn.po_id = po.id
        JOIN tool_master tm ON grn.tool_id = tm.tool_id
        WHERE grn.status = 'PENDING_QA'
        ORDER BY grn.created_at ASC
      `);

      return NextResponse.json({ pendingGrns });
    }

    // Default: List completed QA records
    const inspections = await query(`
      SELECT 
        qa.id,
        qa.qa_no,
        qa.grn_id,
        qa.po_id,
        qa.tool_id,
        qa.received_qty,
        qa.accepted_qty,
        qa.rejected_qty,
        qa.dia_measured,
        qa.length_measured,
        qa.coating_check,
        qa.visual_check,
        qa.qa_remarks,
        qa.inspected_by,
        qa.status,
        qa.created_at,
        grn.grn_no,
        grn.dc_no,
        grn.invoice_no,
        po.po_no,
        po.vendor_name,
        po.vendor_rated_life,
        po.life_uom,
        tm.name AS tool_name,
        tm.type AS tool_type,
        tm.brand AS tool_brand,
        tm.storage_location AS tool_loc,
        eng.id AS engraving_id,
        eng.engraving_no,
        eng.status AS engraving_status,
        eng.is_engraved,
        eng.is_added_to_inventory
      FROM p2p_qa qa
      JOIN p2p_grn grn ON qa.grn_id = grn.id
      JOIN p2p_po po ON qa.po_id = po.id
      JOIN tool_master tm ON qa.tool_id = tm.tool_id
      LEFT JOIN p2p_engraving eng ON eng.qa_id = qa.id
      ORDER BY qa.created_at DESC
    `);

    return NextResponse.json({ inspections });
  } catch (err: any) {
    console.error("GET /api/p2p/qa error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch QA inspections" }, { status: 500 });
  }
}

// POST /api/p2p/qa - Perform QA Inspection and route to Engraving
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    // Role check: TMS Manager, QA Inspector, Engineer, Manager, Admin, or Super Admin can conduct QA inspection
    const canInspectQA = ["tms_manager", "qa_inspector", "manager", "engineer", "admin", "super_admin"].includes(user.role || "");
    if (!canInspectQA) {
      return NextResponse.json({
        error: "Permission denied: Technical QA inspection must be conducted by the TMS Manager or QA Incharge."
      }, { status: 403 });
    }

    const body = await req.json();
    const {
      grn_id,
      accepted_qty,
      rejected_qty = 0,
      dia_measured,
      length_measured,
      coating_check = "Pass",
      visual_check = "Pass",
      qa_remarks,
      storage_location
    } = body;

    if (!grn_id) {
      return NextResponse.json({ error: "GRN ID (grn_id) is required." }, { status: 400 });
    }

    const aQty = parseInt(accepted_qty, 10);
    const rQty = parseInt(rejected_qty, 10) || 0;

    if (isNaN(aQty) || aQty < 0) {
      return NextResponse.json({ error: "Accepted quantity must be 0 or greater." }, { status: 400 });
    }
    if (rQty < 0) {
      return NextResponse.json({ error: "Rejected quantity cannot be negative." }, { status: 400 });
    }

    // 1. Verify GRN
    const grn = await queryOne(`
      SELECT 
        grn.id,
        grn.grn_no,
        grn.po_id,
        grn.tool_id,
        grn.received_qty,
        grn.status,
        po.vendor_rated_life,
        po.unit_price
      FROM p2p_grn grn
      JOIN p2p_po po ON grn.po_id = po.id
      WHERE grn.id = $1
    `, [grn_id]);

    if (!grn) {
      return NextResponse.json({ error: `GRN #${grn_id} not found.` }, { status: 404 });
    }

    if (grn.status !== "PENDING_QA") {
      return NextResponse.json({
        error: `GRN ${grn.grn_no} is already '${grn.status}' and cannot be inspected again.`
      }, { status: 400 });
    }

    if (aQty + rQty !== grn.received_qty) {
      return NextResponse.json({
        error: `Sum of Accepted (${aQty}) and Rejected (${rQty}) must equal total received qty (${grn.received_qty}).`
      }, { status: 400 });
    }

    // 2. Generate QA Number: QA-YYYYMMDD-XXX
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const countRes = await queryOne(
      "SELECT COUNT(*) AS c FROM p2p_qa WHERE qa_no LIKE $1",
      [`QA-${today}-%`]
    );
    const seq = String(parseInt(countRes?.c || "0", 10) + 1).padStart(3, "0");
    const qa_no = `QA-${today}-${seq}`;

    // 3. Insert QA record
    const newQa = await queryOne(`
      INSERT INTO p2p_qa (
        qa_no,
        grn_id,
        po_id,
        tool_id,
        received_qty,
        accepted_qty,
        rejected_qty,
        dia_measured,
        length_measured,
        coating_check,
        visual_check,
        qa_remarks,
        inspected_by,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'COMPLETED')
      RETURNING *
    `, [
      qa_no,
      grn.id,
      grn.po_id,
      grn.tool_id,
      grn.received_qty,
      aQty,
      rQty,
      dia_measured ? parseFloat(dia_measured) : null,
      length_measured ? parseFloat(length_measured) : null,
      coating_check || "Pass",
      visual_check || "Pass",
      qa_remarks ? String(qa_remarks).trim() : null,
      user.email || user.name || "inspector"
    ]);

    // 4. Update GRN status
    await query("UPDATE p2p_grn SET status = 'QA_COMPLETED' WHERE id = $1", [grn.id]);

    // 5. If accepted_qty > 0: Route each GRN tool line (Insert -> direct stock; Tool -> laser engraving)
    let engravingRecord = null;
    let autoCommittedToStock = false;

    if (aQty > 0) {
      // Fetch per-tool items from p2p_grn_items, or fallback to p2p_po_items, or single grn.tool_id
      let grnLines = await query<{ tool_id: string; tool_name: string; tool_type: string; received_qty: number }>(
        "SELECT tool_id, tool_name, tool_type, received_qty FROM p2p_grn_items WHERE grn_id = $1 ORDER BY id ASC",
        [grn.id]
      ).catch(() => []);

      if (grnLines.length === 0) {
        const poLines = await query<{ tool_id: string; tool_name: string; tool_type: string; received_qty: number }>(
          "SELECT tool_id, tool_name, tool_type, qty AS received_qty FROM p2p_po_items WHERE po_id = $1 ORDER BY id ASC",
          [grn.po_id]
        ).catch(() => []);
        if (poLines.length > 0) {
          grnLines = poLines;
        }
      }

      if (grnLines.length === 0) {
        grnLines = [{ tool_id: grn.tool_id, tool_name: grn.tool_id, tool_type: "", received_qty: aQty }];
      }

      // Allocate accepted qty across lines (if partial rejection, pro-rata / cap to aQty)
      let remainingAccepted = aQty;
      const engCountRes = await queryOne(
        "SELECT COUNT(*) AS c FROM p2p_engraving WHERE engraving_no LIKE $1",
        [`ENG-${today}-%`]
      );
      let engSeqNum = parseInt(engCountRes?.c || "0", 10);
      const poForLedger = await queryOne<{ po_no: string; vendor_name: string }>(
        "SELECT po_no, vendor_name FROM p2p_po WHERE id = $1",
        [grn.po_id]
      );
      const cleanLoc = storage_location ? String(storage_location).trim() : "";

      for (let idx = 0; idx < grnLines.length; idx++) {
        if (remainingAccepted <= 0) break;
        const line = grnLines[idx];
        const lineQty = idx === grnLines.length - 1
          ? remainingAccepted
          : Math.min(remainingAccepted, Math.max(1, Number(line.received_qty) || 1));
        remainingAccepted -= lineQty;

        const masterTool = await queryOne<{ tool_id: string; name: string; type: string; storage_location: string }>(
          "SELECT tool_id, name, type, storage_location FROM tool_master WHERE tool_id = $1",
          [line.tool_id]
        );

        const combinedType = (masterTool?.type || line.tool_type || "").toLowerCase();
        const combinedName = (masterTool?.name || line.tool_name || "").toLowerCase();
        const isInsert = Boolean(
          combinedType.includes("insert") ||
          combinedName.includes("insert") ||
          combinedName.includes("isert") ||
          line.tool_id.toLowerCase().includes("insert") ||
          /^(sdi|ti|mi)\b/i.test(line.tool_id.trim())
        );

        engSeqNum += 1;
        const engraving_no = `ENG-${today}-${String(engSeqNum).padStart(3, "0")}`;

        if (isInsert) {
          autoCommittedToStock = true;
          const ratedLife = Number(grn.vendor_rated_life) || 0;

          const existingInv = await queryOne(
            "SELECT tool_id, avail, inuse FROM tool_inventory WHERE tool_id = $1",
            [line.tool_id]
          );
          if (existingInv) {
            await query(`
              UPDATE tool_inventory
              SET 
                avail = COALESCE(avail, 0) + $1,
                owned = COALESCE(owned, 0) + $1,
                status = 'Available',
                expected_life = CASE WHEN $2 > 0 THEN $2 ELSE expected_life END,
                loc = CASE WHEN $3 <> '' THEN $3 ELSE loc END,
                updated_at = NOW()
              WHERE tool_id = $4
            `, [lineQty, ratedLife, cleanLoc, line.tool_id]);
          } else {
            await query(`
              INSERT INTO tool_inventory (
                tool_id, name, type, loc, status,
                avail, inuse, wregr, atregr, wscrap, scrap, owned,
                expected_life, life_uom, updated_at
              )
              VALUES (
                $1, $2, $3, COALESCE(NULLIF($4, ''), 'VSPL store'), 'Available',
                $5, 0, 0, 0, 0, 0, $5,
                $6, 'Meters', NOW()
              )
            `, [
              line.tool_id,
              masterTool?.name || line.tool_name || line.tool_id,
              masterTool?.type || line.tool_type || "Insert",
              cleanLoc || masterTool?.storage_location || "VSPL store",
              lineQty,
              ratedLife > 0 ? ratedLife : null,
            ]);
          }

          if (ratedLife > 0 || cleanLoc) {
            await query(`
              UPDATE tool_master
              SET
                expected_life = CASE WHEN $1 > 0 THEN $1 ELSE expected_life END,
                storage_location = CASE WHEN $2 <> '' THEN $2 ELSE storage_location END,
                updated_at = NOW()
              WHERE tool_id = $3
            `, [ratedLife, cleanLoc, line.tool_id]);
          }

          await query(`
            INSERT INTO tool_ledger (
              ts, tool_id, txn_type, qty, person, machine, tofrom, dc, condition, life, remarks, po_no, unit_price, issued_by
            )
            VALUES (
              NOW(), $1, 'INWARD', $2, $3, '', $4, $5, 'NEW', $6, 'Direct Inward (Insert - Bypassed Shank Engraving)', $7, $8, $9
            )
          `, [
            line.tool_id,
            lineQty,
            user.name || user.email || "inspector",
            poForLedger?.vendor_name || "Vendor",
            grn.dc_no || "",
            ratedLife,
            poForLedger?.po_no || "",
            grn.unit_price || 0,
            user.name || user.email || "inspector"
          ]);

          engravingRecord = await queryOne(`
            INSERT INTO p2p_engraving (
              engraving_no, qa_id, po_id, tool_id, qty, vendor_rated_life, unit_price, engraving_text,
              is_engraved, engraved_by, engraved_at, is_added_to_inventory, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9, NOW(), TRUE, 'ADDED_TO_MASTER')
            RETURNING *
          `, [
            engraving_no,
            newQa.id,
            grn.po_id,
            line.tool_id,
            lineQty,
            grn.vendor_rated_life || 0,
            grn.unit_price || 0,
            "N/A (Carbide Insert - Direct Stock Inward)",
            user.name || user.email || "qa_inspector"
          ]);
        } else {
          engravingRecord = await queryOne(`
            INSERT INTO p2p_engraving (
              engraving_no, qa_id, po_id, tool_id, qty, vendor_rated_life, unit_price, engraving_text, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING_ENGRAVING')
            RETURNING *
          `, [
            engraving_no,
            newQa.id,
            grn.po_id,
            line.tool_id,
            lineQty,
            grn.vendor_rated_life || 0,
            grn.unit_price || 0,
            `VSPL / ${line.tool_id}`
          ]);
        }
      }
    }

    // Queue QA notification events
    const poForQa = await queryOne<{ po_no: string }>("SELECT po_no FROM p2p_po WHERE id = $1", [grn.po_id]);
    if (aQty > 0) {
      await queueNotificationEvent({
        eventType: "QA_COMPLETED",
        entityType: "QA",
        entityId: qa_no,
        idempotencyKey: `QA_COMPLETED:${qa_no}`,
        payload: {
          id: newQa.id,
          qa_no,
          po_id: grn.po_id,
          po_no: poForQa?.po_no || "N/A",
          accepted_qty: aQty,
          tool_id: grn.tool_id,
          auto_committed: autoCommittedToStock,
        },
      });
    }

    if (rQty > 0) {
      await queueNotificationEvent({
        eventType: "QA_REJECTED",
        entityType: "QA",
        entityId: `${qa_no}-REJ`,
        idempotencyKey: `QA_REJECTED:${qa_no}`,
        payload: {
          id: newQa.id,
          qa_no,
          po_id: grn.po_id,
          po_no: poForQa?.po_no || "N/A",
          rejected_qty: rQty,
          qa_remarks: qa_remarks || "Rejected during technical dimensional/coating check",
          tool_id: grn.tool_id,
        },
      });
    }

    const statusMsg = autoCommittedToStock
      ? `QA inspection ${qa_no} completed. ${aQty} units accepted (Carbide inserts bypass laser shank engraving and have been committed directly to active Tool Inventory: Store Stock +${aQty}).`
      : `QA inspection ${qa_no} completed. ${aQty} units accepted (Sent to laser shank engraving queue), ${rQty} units rejected.`;

    return NextResponse.json({
      ok: true,
      message: statusMsg,
      isInsert: autoCommittedToStock,
      qa: newQa,
      engraving: engravingRecord
    });
  } catch (err: any) {
    console.error("POST /api/p2p/qa error:", err);
    return NextResponse.json({ error: err.message || "Failed to submit QA inspection" }, { status: 500 });
  }
}
