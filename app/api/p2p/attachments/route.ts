import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import * as XLSX from "xlsx";
import { parsePdfQuotation } from "@/lib/pdf-table";

// GET /api/p2p/attachments - Download/view file or list attachments for an entity
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const entityType = searchParams.get("entity_type");
    const entityId = searchParams.get("entity_id");

    // 1. Download specific file by ID
    if (id) {
      const attachment = await queryOne<{
        id: number;
        file_name: string;
        file_type: string;
        file_size: number;
        file_data: string;
      }>("SELECT id, file_name, file_type, file_size, file_data FROM p2p_attachments WHERE id = $1", [id]);

      if (!attachment) {
        return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
      }

      // file_data is stored as base64 data URL or raw base64 string
      let base64Content = attachment.file_data;
      if (base64Content.includes(",")) {
        base64Content = base64Content.split(",")[1];
      }
      const buffer = Buffer.from(base64Content, "base64");

      // Optional: Parse Excel / CSV / PDF into structured table data for in-browser table view
      const parseMode = searchParams.get("parse");
      if (parseMode === "table") {
        try {
          const lowerName = (attachment.file_name || "").toLowerCase();
          const isPdf = lowerName.endsWith(".pdf");

          if (isPdf) {
            const parsed = parsePdfQuotation(buffer);
            if (parsed.rows && parsed.rows.length > 1) {
              return NextResponse.json({
                ok: true,
                id: attachment.id,
                file_name: attachment.file_name,
                file_type: attachment.file_type,
                quote_no: parsed.quoteNo,
                quote_date: parsed.quoteDate,
                vendor: parsed.vendor,
                sheets: [
                  {
                    name: parsed.quoteNo || "Quotation Items",
                    rows: parsed.rows,
                  },
                ],
              });
            } else {
              return NextResponse.json({
                ok: false,
                is_scanned_pdf: true,
                error: "No tabular text found in PDF document (may be a scanned drawing or visual file).",
              });
            }
          }

          const workbook = XLSX.read(buffer, { type: "buffer" });
          const sheets = workbook.SheetNames.map((name) => {
            const sheet = workbook.Sheets[name];
            const data: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
            return { name, rows: data };
          });
          return NextResponse.json({
            ok: true,
            id: attachment.id,
            file_name: attachment.file_name,
            file_type: attachment.file_type,
            sheets,
          });
        } catch (excelErr: any) {
          return NextResponse.json({ ok: false, error: "Failed to parse file into table: " + excelErr.message }, { status: 400 });
        }
      }

      const mimeType = attachment.file_type || "application/octet-stream";
      const safeFilename = encodeURIComponent(attachment.file_name);

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Content-Length": buffer.length.toString(),
          "Content-Disposition": `inline; filename="${safeFilename}"; filename*=UTF-8''${safeFilename}`,
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    // 2. List attachments for entity (e.g. PR or PO)
    if (entityType && entityId) {
      const list = await query(
        `SELECT id, entity_type, entity_id, file_name, file_type, file_size, uploaded_by, created_at
         FROM p2p_attachments
         WHERE entity_type = $1 AND entity_id = $2
         ORDER BY created_at ASC`,
        [entityType, entityId]
      );
      return NextResponse.json({ attachments: list });
    }

    return NextResponse.json({ error: "Missing required parameters (id or entity_type + entity_id)." }, { status: 400 });
  } catch (err: any) {
    console.error("GET /api/p2p/attachments error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch attachment." }, { status: 500 });
  }
}

// POST /api/p2p/attachments - Upload attachment
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized: Please sign in." }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";

    let fileName = "";
    let fileType = "application/octet-stream";
    let fileSize = 0;
    let fileData = "";
    let entityType = "PR";
    let entityId = "TEMP";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      entityType = String(formData.get("entity_type") || "PR").toUpperCase();
      entityId = String(formData.get("entity_id") || "TEMP").trim();

      if (!file) {
        return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
      }

      fileName = file.name;
      fileType = file.type || "application/octet-stream";
      fileSize = file.size;

      // 10MB limit
      if (fileSize > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "File exceeds maximum size limit of 10MB." }, { status: 400 });
      }

      const bytes = await file.arrayBuffer();
      const base64 = Buffer.from(bytes).toString("base64");
      fileData = `data:${fileType};base64,${base64}`;
    } else {
      // JSON body upload
      const body = await req.json();
      fileName = String(body.file_name || "").trim();
      fileType = String(body.file_type || "application/octet-stream").trim();
      fileSize = Number(body.file_size || 0);
      fileData = String(body.file_data || "").trim();
      entityType = String(body.entity_type || "PR").toUpperCase();
      entityId = String(body.entity_id || "TEMP").trim();

      if (!fileName || !fileData) {
        return NextResponse.json({ error: "File name and file data are required." }, { status: 400 });
      }
    }

    const uploadedBy = user.name || user.email;

    const inserted = await queryOne<{
      id: number;
      entity_type: string;
      entity_id: string;
      file_name: string;
      file_type: string;
      file_size: number;
      created_at: string;
    }>(
      `INSERT INTO p2p_attachments (
        entity_type, entity_id, file_name, file_type, file_size, file_data, uploaded_by, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      RETURNING id, entity_type, entity_id, file_name, file_type, file_size, created_at`,
      [entityType, entityId, fileName, fileType, fileSize, fileData, uploadedBy]
    );

    return NextResponse.json({
      ok: true,
      attachment: {
        id: inserted?.id,
        name: inserted?.file_name,
        type: inserted?.file_type,
        size: inserted?.file_size,
        url: `/api/p2p/attachments?id=${inserted?.id}`,
        created_at: inserted?.created_at,
      },
    });
  } catch (err: any) {
    console.error("POST /api/p2p/attachments error:", err);
    return NextResponse.json({ error: err.message || "Failed to upload attachment." }, { status: 500 });
  }
}
