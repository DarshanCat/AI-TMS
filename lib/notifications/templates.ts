import { NotificationEventType } from "./types";

function escapeHtml(str: any): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCurrency(amount: number | string): string {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

function getBaseUrl(): string {
  return (process.env.APP_BASE_URL || "https://tms.vijayspheroidals.in").replace(/\/$/, "");
}

function renderEmailLayout(title: string, badgeText: string, badgeBg: string, bodyHtml: string, ctaUrl: string, ctaText: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; padding: 24px 12px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 620px; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08); border: 1px solid #cbd5e1;">
          <!-- Header -->
          <tr>
            <td style="background-color: #0f2b35; padding: 20px 24px; border-bottom: 3px solid #1e4e5c;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="font-size: 13px; font-weight: 700; color: #38bdf8; letter-spacing: 0.05em; text-transform: uppercase;">Vijay Spheroidals (P) Ltd</div>
                    <div style="font-size: 20px; font-weight: 800; color: #ffffff; margin-top: 2px;">AI-TMS • Tool Management System</div>
                  </td>
                  <td align="right">
                    <span style="display: inline-block; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; background-color: ${badgeBg}; color: #ffffff;">
                      ${escapeHtml(badgeText)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 24px;">
              ${bodyHtml}

              <!-- Action CTA -->
              <div style="margin-top: 28px; text-align: center;">
                <a href="${escapeHtml(ctaUrl)}" style="display: inline-block; padding: 12px 28px; background-color: #1e4e5c; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; border-radius: 6px; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);">
                  ${escapeHtml(ctaText)} &rarr;
                </a>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 16px 24px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center;">
              This is an automated notification from <strong>AI-TMS</strong>. Please do not reply directly to this email.<br>
              Direct Link: <a href="${escapeHtml(ctaUrl)}" style="color: #0284c7; text-decoration: underline;">${escapeHtml(ctaUrl)}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface FormattedNotification {
  subject: string;
  html: string;
  text: string;
}

export function generateNotificationTemplate(
  eventType: NotificationEventType,
  payload: Record<string, any>
): FormattedNotification {
  const baseUrl = getBaseUrl();

  switch (eventType) {
    // ----------------------------------------------------
    // PRIORITY 1: CEO/MD PO APPROVAL NOTIFICATION
    // ----------------------------------------------------
    case "PO_SUBMITTED_FOR_APPROVAL": {
      const poNo = payload.po_no || "N/A";
      const prNo = payload.pr_no || "Direct";
      const vendorName = payload.vendor_name || "N/A";
      const toolId = payload.tool_id || "N/A";
      const toolName = payload.tool_name || toolId;
      const qty = payload.qty || 1;
      const unitPrice = payload.unit_price || 0;
      const totalPrice = payload.total_price || (qty * unitPrice);
      const ratedLife = payload.vendor_rated_life || 0;
      const lifeUom = payload.life_uom || "Meters";
      const placedBy = payload.placed_by || "Accounts Team";
      const expectedDelivery = payload.expected_delivery || "Not specified";
      const description = payload.description || "";
      const attachments: any[] = Array.isArray(payload.attachments) ? payload.attachments : [];
      const items: any[] = Array.isArray(payload.items) && payload.items.length > 0 ? payload.items : [];
      const isMultiLine = items.length > 1;

      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=po&po_no=${encodeURIComponent(poNo)}`;

      const subject = `[URGENT ACTION REQUIRED] TMS Purchase Order Approval — ${poNo} (${vendorName} • ${formatCurrency(totalPrice)})`;

      // Multi-line or single item HTML block
      let itemsHtml = "";
      if (isMultiLine) {
        itemsHtml = `
          <div style="margin-top: 14px; margin-bottom: 8px; font-weight: 700; color: #0f172a; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em;">
            PO Line Items (${items.length} Tools)
          </div>
          <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse: collapse; font-size: 13px; border: 1px solid #e2e8f0; margin-bottom: 14px;">
            <thead>
              <tr style="background-color: #f8fafc; border-bottom: 2px solid #cbd5e1; text-align: left; color: #475569; font-size: 12px;">
                <th style="padding: 6px 8px; width: 8%;">#</th>
                <th style="padding: 6px 8px;">Tool ID &amp; Specs</th>
                <th style="padding: 6px 8px; width: 14%; text-align: center;">Qty</th>
                <th style="padding: 6px 8px; width: 20%; text-align: right;">Unit Price</th>
                <th style="padding: 6px 8px; width: 22%; text-align: right;">Line Total</th>
              </tr>
            </thead>
            <tbody>
              ${items.map((item, idx) => `
                <tr style="border-bottom: 1px solid #e2e8f0; ${idx % 2 === 1 ? 'background-color: #fafafa;' : ''}">
                  <td style="padding: 6px 8px; color: #64748b;">${idx + 1}</td>
                  <td style="padding: 6px 8px;">
                    <strong style="color: #0f172a;">${escapeHtml(item.tool_id)}</strong>
                    <div style="font-size: 11px; color: #64748b;">${escapeHtml(item.tool_name || '')}</div>
                  </td>
                  <td style="padding: 6px 8px; text-align: center; font-weight: 700;">${escapeHtml(item.qty)}</td>
                  <td style="padding: 6px 8px; text-align: right;">${formatCurrency(item.unit_price)}</td>
                  <td style="padding: 6px 8px; text-align: right; font-weight: 700; color: #0f766e;">${formatCurrency(item.total_price || (item.qty * item.unit_price))}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `;
      }

      // Attachments HTML block
      let attachmentsHtml = "";
      if (attachments.length > 0) {
        attachmentsHtml = `
          <div style="margin-top: 16px; padding: 12px; background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px;">
            <div style="font-size: 13px; font-weight: 700; color: #166534; margin-bottom: 6px;">
              📎 Attached Quotations &amp; Technical Drawings (${attachments.length})
            </div>
            <ul style="margin: 0; padding-left: 20px; font-size: 13px; color: #15803d;">
              ${attachments.map((att: any) => {
                const downloadUrl = (att.url || "").startsWith("http") ? att.url : `${baseUrl}${att.url || ''}`;
                const sizeText = att.size ? `(${Math.round(att.size / 1024)} KB)` : "";
                return `<li style="margin-bottom: 4px;">
                  <a href="${escapeHtml(downloadUrl)}" target="_blank" style="color: #047857; font-weight: 700; text-decoration: underline;">
                    ${escapeHtml(att.name || "Quotation File")}
                  </a> ${escapeHtml(sizeText)}
                </li>`;
              }).join("")}
            </ul>
          </div>
        `;
      }

      // Description HTML block
      let descriptionHtml = "";
      if (description) {
        descriptionHtml = `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Technical Specs / Notes</td>
            <td style="color: #334155; white-space: pre-line;">${escapeHtml(description)}</td>
          </tr>
        `;
      }

      const bodyHtml = `
        <div style="background-color: #fff7ed; border-left: 4px solid #ea580c; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px;">
          <div style="font-size: 13px; font-weight: 800; color: #c2410c; text-transform: uppercase; letter-spacing: 0.05em;">
            Status: PENDING CEO / MD APPROVAL
          </div>
          <div style="font-size: 14px; color: #9a3412; margin-top: 4px;">
            Accounts has prepared Purchase Order <strong>${escapeHtml(poNo)}</strong> with ${items.length || 1} line item(s) and submitted it for executive financial approval.
          </div>
        </div>

        <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse: collapse; font-size: 14px;">
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; width: 38%; font-weight: 600;">Purchase Order #</td>
            <td style="font-weight: 700; color: #0f172a;">${escapeHtml(poNo)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Linked Requisition (PR)</td>
            <td style="color: #0f172a;">${escapeHtml(prNo)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Vendor</td>
            <td style="font-weight: 700; color: #1e4e5c;">${escapeHtml(vendorName)}</td>
          </tr>
          ${!isMultiLine ? `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Tool ID / Specs</td>
            <td><strong>${escapeHtml(toolId)}</strong> — ${escapeHtml(toolName)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Order Quantity</td>
            <td><strong>${escapeHtml(qty)}</strong> pcs</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Unit Price</td>
            <td>${formatCurrency(unitPrice)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Guaranteed Tool Life</td>
            <td><strong>${escapeHtml(ratedLife)} ${escapeHtml(lifeUom)}</strong> (Vendor benchmark)</td>
          </tr>
          ` : ''}
          ${descriptionHtml}
          <tr style="border-bottom: 2px solid #cbd5e1; background-color: #f8fafc;">
            <td style="color: #0f2b35; font-weight: 800; font-size: 15px;">Total Order Value</td>
            <td style="font-weight: 800; font-size: 16px; color: #0f766e;">${formatCurrency(totalPrice)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Prepared / Submitted By</td>
            <td>${escapeHtml(placedBy)}</td>
          </tr>
          <tr>
            <td style="color: #64748b; font-weight: 600;">Expected Delivery</td>
            <td>${escapeHtml(expectedDelivery)}</td>
          </tr>
        </table>

        ${itemsHtml}
        ${attachmentsHtml}
      `;

      const html = renderEmailLayout("PO Awaiting CEO/MD Approval", "Action Required", "#ea580c", bodyHtml, ctaUrl, "Review & Approve PO in TMS");
      const text = `[URGENT ACTION REQUIRED] TMS Purchase Order Approval — ${poNo}
STATUS: PENDING CEO/MD APPROVAL

PO Number: ${poNo}
Linked PR: ${prNo}
Vendor: ${vendorName}
Total Order Value: ${formatCurrency(totalPrice)}
Prepared By: ${placedBy}
Expected Delivery: ${expectedDelivery}
${description ? `Notes: ${description}\n` : ""}${attachments.length > 0 ? `Attachments (${attachments.length}): ${attachments.map(a => a.name).join(", ")}\n` : ""}
Please review and authorize this purchase order in AI-TMS:
${ctaUrl}`;

      return { subject, html, text };
    }

    // ----------------------------------------------------
    // PRIORITY 2: PR NOTIFICATIONS
    // ----------------------------------------------------
    case "PR_SUBMITTED": {
      const prNo = payload.pr_no || "N/A";
      const toolId = payload.tool_id || "N/A";
      const toolName = payload.tool_name || toolId;
      const qty = payload.qty || 1;
      const priority = payload.priority || "Normal";
      const requestedBy = payload.requested_by || "Employee";
      const reason = payload.reason || "Stock replenish";
      const description = payload.description || "";
      const vendorName = payload.vendor_name || "";
      const quotationNo = payload.quotation_no || "";
      const quotationDate = payload.quotation_date || "";
      const totalEstimatedValue = payload.total_estimated_value || 0;
      const items: any[] = Array.isArray(payload.items) && payload.items.length > 0 ? payload.items : [];
      const isMultiItem = items.length > 1;
      const attachments: any[] = Array.isArray(payload.attachments) ? payload.attachments : [];
      const requiredDate = payload.required_date || "Earliest";
      const currentAvail = payload.current_avail ?? "N/A";
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=pr&pr_no=${encodeURIComponent(prNo)}`;

      const subject = `[TMS] New Purchase Requisition Awaiting Approval — ${prNo}${vendorName ? ` (${vendorName})` : ''}`;

      let itemsHtml = "";
      if (isMultiItem) {
        itemsHtml = `
          <div style="margin-top: 14px; margin-bottom: 8px; font-weight: 700; color: #0f172a; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em;">
            Requisition Tool Items (${items.length} Tools for ${escapeHtml(vendorName || 'Supplier')})
          </div>
          <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse: collapse; font-size: 13px; border: 1px solid #e2e8f0; margin-bottom: 14px;">
            <thead>
              <tr style="background-color: #f8fafc; border-bottom: 2px solid #cbd5e1; text-align: left; color: #475569; font-size: 12px;">
                <th style="padding: 6px 8px; width: 8%;">#</th>
                <th style="padding: 6px 8px;">Tool ID &amp; Name</th>
                <th style="padding: 6px 8px; width: 14%; text-align: center;">Qty</th>
                <th style="padding: 6px 8px; width: 22%; text-align: right;">Price / Unit</th>
                <th style="padding: 6px 8px; width: 24%; text-align: right;">Line Total</th>
              </tr>
            </thead>
            <tbody>
              ${items.map((item, idx) => `
                <tr style="border-bottom: 1px solid #e2e8f0; ${idx % 2 === 1 ? 'background-color: #fafafa;' : ''}">
                  <td style="padding: 6px 8px; color: #64748b;">${idx + 1}</td>
                  <td style="padding: 6px 8px;">
                    <strong style="color: #0f172a;">${escapeHtml(item.tool_id)}</strong>
                    <div style="font-size: 11px; color: #64748b;">${escapeHtml(item.tool_name || '')}</div>
                  </td>
                  <td style="padding: 6px 8px; text-align: center; font-weight: 700;">${escapeHtml(item.qty)}</td>
                  <td style="padding: 6px 8px; text-align: right;">${formatCurrency(item.unit_price)}</td>
                  <td style="padding: 6px 8px; text-align: right; font-weight: 700; color: #0f766e;">${formatCurrency(item.total_price || (item.qty * item.unit_price))}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `;
      }

      let attachmentsHtml = "";
      if (attachments.length > 0) {
        attachmentsHtml = `
          <div style="margin-top: 16px; padding: 12px; background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px;">
            <div style="font-size: 13px; font-weight: 700; color: #166534; margin-bottom: 6px;">
              📎 Attached Quotation / Tech Documents (${attachments.length})
            </div>
            <ul style="margin: 0; padding-left: 20px; font-size: 13px; color: #15803d;">
              ${attachments.map((att: any) => {
                const downloadUrl = (att.url || "").startsWith("http") ? att.url : `${baseUrl}${att.url || ''}`;
                const sizeText = att.size ? `(${Math.round(att.size / 1024)} KB)` : "";
                return `<li style="margin-bottom: 4px;">
                  <a href="${escapeHtml(downloadUrl)}" target="_blank" style="color: #047857; font-weight: 700; text-decoration: underline;">
                    ${escapeHtml(att.name || "Quotation File")}
                  </a> ${escapeHtml(sizeText)}
                </li>`;
              }).join("")}
            </ul>
          </div>
        `;
      }

      const bodyHtml = `
        <div style="font-size: 15px; font-weight: 700; color: #0f172a; margin-bottom: 16px;">
          A new Purchase Requisition has been raised and requires Plant Head approval.
        </div>

        <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse: collapse; font-size: 14px;">
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; width: 38%; font-weight: 600;">PR Number</td>
            <td style="font-weight: 700; color: #0f172a;">${escapeHtml(prNo)}</td>
          </tr>
          ${vendorName ? `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Supplier / Vendor</td>
            <td style="font-weight: 700; color: #1e4e5c;">${escapeHtml(vendorName)}</td>
          </tr>
          ` : ''}
          ${quotationNo ? `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Quotation # &amp; Date</td>
            <td><strong>${escapeHtml(quotationNo)}</strong> ${quotationDate ? `(dated ${escapeHtml(quotationDate)})` : ''}</td>
          </tr>
          ` : ''}
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Requested By</td>
            <td>${escapeHtml(requestedBy)}</td>
          </tr>
          ${!isMultiItem ? `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Tool ID / Name</td>
            <td><strong>${escapeHtml(toolId)}</strong> — ${escapeHtml(toolName)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Quantity Requested</td>
            <td><strong>${escapeHtml(qty)}</strong> pcs</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Current Stock Available</td>
            <td><strong>${escapeHtml(currentAvail)}</strong> pcs</td>
          </tr>
          ` : ''}
          ${totalEstimatedValue > 0 ? `
          <tr style="border-bottom: 1px solid #e2e8f0; background-color: #f8fafc;">
            <td style="color: #0f2b35; font-weight: 700;">Total Estimated Value</td>
            <td style="font-weight: 800; color: #0f766e;">${formatCurrency(totalEstimatedValue)}</td>
          </tr>
          ` : ''}
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Priority</td>
            <td><span style="font-weight: 700; color: ${priority === 'Urgent' ? '#dc2626' : '#2563eb'};">${escapeHtml(priority)}</span></td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Required By Date</td>
            <td>${escapeHtml(requiredDate)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Reason / Justification</td>
            <td>${escapeHtml(reason)}</td>
          </tr>
          ${description ? `
          <tr>
            <td style="color: #64748b; font-weight: 600;">Technical Specs / Notes</td>
            <td style="color: #334155; white-space: pre-line;">${escapeHtml(description)}</td>
          </tr>
          ` : ''}
        </table>

        ${itemsHtml}
        ${attachmentsHtml}
      `;

      const html = renderEmailLayout("New PR Awaiting Approval", "PR Pending", "#2563eb", bodyHtml, ctaUrl, "Review PR in TMS");
      const text = `[TMS] New Purchase Requisition Awaiting Approval — ${prNo}
${vendorName ? `Supplier: ${vendorName}\n` : ''}${quotationNo ? `Quotation: ${quotationNo} (dated ${quotationDate})\n` : ''}Requested By: ${requestedBy}
Tool: ${toolId} - ${toolName}
Quantity: ${qty}
Current Available Stock: ${currentAvail}
Priority: ${priority}
Required By: ${requiredDate}
Reason: ${reason}
${totalEstimatedValue > 0 ? `Total Estimated Value: ${formatCurrency(totalEstimatedValue)}\n` : ''}${description ? `Technical Specs: ${description}\n` : ""}${attachments.length > 0 ? `Attachments (${attachments.length}): ${attachments.map(a => a.name).join(", ")}\n` : ""}
Please review and authorize in AI-TMS:
${ctaUrl}`;

      return { subject, html, text };
    }

    case "PR_APPROVED": {
      const prNo = payload.pr_no || "N/A";
      const toolId = payload.tool_id || "N/A";
      const qty = payload.qty || 1;
      const approvedBy = payload.approved_by || "Plant Head";
      const remarks = payload.approval_remarks || "Approved";
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=po&pr_id=${payload.id || ""}`;

      const subject = `[TMS] PR Approved — PO Creation Required — ${prNo}`;

      const bodyHtml = `
        <div style="background-color: #ecfdf5; border-left: 4px solid #059669; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px;">
          <div style="font-size: 14px; font-weight: 700; color: #065f46;">
            Purchase Requisition ${escapeHtml(prNo)} has been approved by the Plant Head.
          </div>
          <div style="font-size: 13px; color: #047857; margin-top: 4px;">
            Accounts team action required: Generate Purchase Order with vendor pricing and rated life.
          </div>
        </div>

        <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse: collapse; font-size: 14px;">
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; width: 38%; font-weight: 600;">PR Number</td>
            <td style="font-weight: 700; color: #0f172a;">${escapeHtml(prNo)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Tool ID</td>
            <td><strong>${escapeHtml(toolId)}</strong></td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Approved Quantity</td>
            <td><strong>${escapeHtml(qty)}</strong> pcs</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Approved By</td>
            <td>${escapeHtml(approvedBy)}</td>
          </tr>
          <tr>
            <td style="color: #64748b; font-weight: 600;">Plant Head Remarks</td>
            <td>${escapeHtml(remarks)}</td>
          </tr>
        </table>
      `;

      const html = renderEmailLayout("PR Approved — Create PO", "PR Approved", "#059669", bodyHtml, ctaUrl, "Create PO in TMS");
      const text = `[TMS] PR Approved — PO Creation Required — ${prNo}
PR Number: ${prNo}
Tool ID: ${toolId}
Approved Quantity: ${qty}
Approved By: ${approvedBy}
Remarks: ${remarks}

Create PO in AI-TMS: ${ctaUrl}`;

      return { subject, html, text };
    }

    case "PR_REJECTED": {
      const prNo = payload.pr_no || "N/A";
      const toolId = payload.tool_id || "N/A";
      const approvedBy = payload.approved_by || "Plant Head";
      const remarks = payload.approval_remarks || "No remarks provided";
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=pr&pr_no=${encodeURIComponent(prNo)}`;

      const subject = `[TMS] Purchase Requisition Rejected — ${prNo}`;

      const bodyHtml = `
        <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px;">
          <div style="font-size: 14px; font-weight: 700; color: #991b1b;">
            Purchase Requisition ${escapeHtml(prNo)} was not approved.
          </div>
        </div>

        <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse: collapse; font-size: 14px;">
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; width: 38%; font-weight: 600;">PR Number</td>
            <td style="font-weight: 700; color: #0f172a;">${escapeHtml(prNo)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Tool ID</td>
            <td>${escapeHtml(toolId)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Decided By</td>
            <td>${escapeHtml(approvedBy)}</td>
          </tr>
          <tr>
            <td style="color: #64748b; font-weight: 600;">Rejection Reason</td>
            <td style="color: #dc2626; font-weight: 600;">${escapeHtml(remarks)}</td>
          </tr>
        </table>
      `;

      const html = renderEmailLayout("PR Rejected", "Rejected", "#dc2626", bodyHtml, ctaUrl, "View Requisition in TMS");
      const text = `[TMS] Purchase Requisition Rejected — ${prNo}
Tool ID: ${toolId}
Decided By: ${approvedBy}
Reason: ${remarks}

View in AI-TMS: ${ctaUrl}`;

      return { subject, html, text };
    }

    // ----------------------------------------------------
    // PRIORITY 3: PO DECISION NOTIFICATIONS
    // ----------------------------------------------------
    case "PO_APPROVED": {
      const poNo = payload.po_no || "N/A";
      const vendorName = payload.vendor_name || "N/A";
      const totalPrice = payload.total_price || 0;
      const approvedBy = payload.ceo_approved_by || "CEO & MD";
      const remarks = payload.ceo_remarks || "Approved";
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=po&po_no=${encodeURIComponent(poNo)}`;

      const subject = `[TMS] Purchase Order Approved — ${poNo}`;

      const bodyHtml = `
        <div style="background-color: #ecfdf5; border-left: 4px solid #059669; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px;">
          <div style="font-size: 14px; font-weight: 700; color: #065f46;">
            Purchase Order ${escapeHtml(poNo)} has been APPROVED by the CEO & MD.
          </div>
          <div style="font-size: 13px; color: #047857; margin-top: 4px;">
            Next Action: Accounts team can place the official order with ${escapeHtml(vendorName)}.
          </div>
        </div>

        <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse: collapse; font-size: 14px;">
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; width: 38%; font-weight: 600;">PO Number</td>
            <td style="font-weight: 700; color: #0f172a;">${escapeHtml(poNo)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Vendor</td>
            <td><strong>${escapeHtml(vendorName)}</strong></td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Total Approved Amount</td>
            <td style="font-weight: 800; color: #059669;">${formatCurrency(totalPrice)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Approved By</td>
            <td>${escapeHtml(approvedBy)}</td>
          </tr>
          <tr>
            <td style="color: #64748b; font-weight: 600;">Executive Remarks</td>
            <td>${escapeHtml(remarks)}</td>
          </tr>
        </table>
      `;

      const html = renderEmailLayout("PO Approved by CEO/MD", "Approved", "#059669", bodyHtml, ctaUrl, "Place Order in TMS");
      const text = `[TMS] Purchase Order Approved — ${poNo}
Vendor: ${vendorName}
Total Amount: ${formatCurrency(totalPrice)}
Approved By: ${approvedBy}
Remarks: ${remarks}
Next Action: Place order with vendor in AI-TMS: ${ctaUrl}`;

      return { subject, html, text };
    }

    case "PO_REJECTED": {
      const poNo = payload.po_no || "N/A";
      const vendorName = payload.vendor_name || "N/A";
      const approvedBy = payload.ceo_approved_by || "CEO & MD";
      const remarks = payload.ceo_remarks || "Returned for revision";
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=po&po_no=${encodeURIComponent(poNo)}`;

      const subject = `[TMS] PO Returned/Rejected — Action Required — ${poNo}`;

      const bodyHtml = `
        <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px;">
          <div style="font-size: 14px; font-weight: 700; color: #991b1b;">
            Purchase Order ${escapeHtml(poNo)} was returned or rejected by CEO & MD.
          </div>
        </div>

        <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse: collapse; font-size: 14px;">
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; width: 38%; font-weight: 600;">PO Number</td>
            <td style="font-weight: 700; color: #0f172a;">${escapeHtml(poNo)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Vendor</td>
            <td>${escapeHtml(vendorName)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Decided By</td>
            <td>${escapeHtml(approvedBy)}</td>
          </tr>
          <tr>
            <td style="color: #64748b; font-weight: 600;">Rejection / Revision Reason</td>
            <td style="color: #dc2626; font-weight: 600;">${escapeHtml(remarks)}</td>
          </tr>
        </table>
      `;

      const html = renderEmailLayout("PO Rejected / Returned", "Action Required", "#dc2626", bodyHtml, ctaUrl, "Review PO in TMS");
      const text = `[TMS] PO Returned/Rejected — Action Required — ${poNo}
Vendor: ${vendorName}
Decided By: ${approvedBy}
Reason: ${remarks}

Review PO in AI-TMS: ${ctaUrl}`;

      return { subject, html, text };
    }

    // ----------------------------------------------------
    // OTHER P2P LIFECYCLE EVENTS
    // ----------------------------------------------------
    case "ORDER_PLACED": {
      const poNo = payload.po_no || "N/A";
      const vendorName = payload.vendor_name || "N/A";
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=grn&po_no=${encodeURIComponent(poNo)}`;
      const subject = `[TMS] Vendor Order Placed — ${poNo}`;
      const bodyHtml = `
        <div style="font-size: 15px; margin-bottom: 16px;">
          Order <strong>${escapeHtml(poNo)}</strong> has been officially confirmed and placed with vendor <strong>${escapeHtml(vendorName)}</strong>.
        </div>
      `;
      const html = renderEmailLayout("Vendor Order Placed", "Order Placed", "#0284c7", bodyHtml, ctaUrl, "View in TMS");
      const text = `[TMS] Vendor Order Placed — ${poNo}\nVendor: ${vendorName}\nView: ${ctaUrl}`;
      return { subject, html, text };
    }

    case "GOODS_RECEIVED": {
      const grnNo = payload.grn_no || "N/A";
      const poNo = payload.po_no || "N/A";
      const receivedQty = payload.received_qty || 0;
      const dcNo = payload.dc_no || "N/A";
      const invoiceNo = payload.invoice_no || "N/A";
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=qa&grn_no=${encodeURIComponent(grnNo)}`;

      const subject = `[TMS] Goods Received — QA Inspection Required — ${poNo}`;
      const bodyHtml = `
        <div style="font-size: 15px; margin-bottom: 16px;">
          Stores has recorded GRN <strong>${escapeHtml(grnNo)}</strong> for PO <strong>${escapeHtml(poNo)}</strong> (${escapeHtml(receivedQty)} pcs).
          <br>DC: ${escapeHtml(dcNo)} | Invoice: ${escapeHtml(invoiceNo)}
        </div>
      `;
      const html = renderEmailLayout("Goods Received — QA Required", "GRN Inward", "#0284c7", bodyHtml, ctaUrl, "Conduct QA in TMS");
      const text = `[TMS] Goods Received — QA Inspection Required — ${poNo}\nGRN: ${grnNo}, Qty: ${receivedQty}\nLink: ${ctaUrl}`;
      return { subject, html, text };
    }

    case "PAYMENT_COMPLETED": {
      const poNo = payload.po_no || "N/A";
      const grnNo = payload.grn_no || "N/A";
      const paymentRef = payload.payment_ref || "Verified";
      const paymentDate = payload.payment_date || new Date().toISOString().slice(0, 10);
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=grn`;
      const subject = `[TMS] Payment Completed — ${poNo}`;
      const bodyHtml = `
        <div style="font-size: 15px; margin-bottom: 16px;">
          Accounts has verified payment for GRN <strong>${escapeHtml(grnNo)}</strong> (PO <strong>${escapeHtml(poNo)}</strong>).<br>
          Payment Ref (UTR/Cheque): <strong>${escapeHtml(paymentRef)}</strong> on ${escapeHtml(paymentDate)}.
        </div>
      `;
      const html = renderEmailLayout("Payment Completed", "Paid", "#059669", bodyHtml, ctaUrl, "View in TMS");
      const text = `[TMS] Payment Completed — ${poNo}\nRef: ${paymentRef}\nLink: ${ctaUrl}`;
      return { subject, html, text };
    }

    case "QA_COMPLETED": {
      const qaNo = payload.qa_no || "N/A";
      const poNo = payload.po_no || "N/A";
      const acceptedQty = payload.accepted_qty || 0;
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=engraving`;
      const subject = `[TMS] Technical Inspection Passed — Engraving Required — ${poNo}`;
      const bodyHtml = `
        <div style="font-size: 15px; margin-bottom: 16px;">
          QA Inspection <strong>${escapeHtml(qaNo)}</strong> passed for ${escapeHtml(acceptedQty)} tools.<br>
          Tools are queued for Shank Laser Engraving.
        </div>
      `;
      const html = renderEmailLayout("QA Inspection Passed", "QA Passed", "#059669", bodyHtml, ctaUrl, "Open Engraving in TMS");
      const text = `[TMS] Technical Inspection Passed — ${poNo}\nAccepted: ${acceptedQty}\nLink: ${ctaUrl}`;
      return { subject, html, text };
    }

    case "QA_REJECTED": {
      const qaNo = payload.qa_no || "N/A";
      const poNo = payload.po_no || "N/A";
      const rejectedQty = payload.rejected_qty || 0;
      const remarks = payload.qa_remarks || "Did not meet technical standards";
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=qa`;
      const subject = `[TMS] Technical Inspection Rejection Alert — ${poNo}`;
      const bodyHtml = `
        <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px;">
          <div style="font-size: 14px; font-weight: 700; color: #991b1b;">
            Technical QA Inspection ${escapeHtml(qaNo)} rejected ${escapeHtml(rejectedQty)} pcs for PO ${escapeHtml(poNo)}.
          </div>
          <div style="font-size: 13px; color: #b91c1c; margin-top: 4px;">
            Remarks: ${escapeHtml(remarks)}
          </div>
        </div>
      `;
      const html = renderEmailLayout("QA Inspection Rejection", "QA Rejected", "#dc2626", bodyHtml, ctaUrl, "Review QA in TMS");
      const text = `[TMS] QA Rejection Alert — ${poNo}\nRejected: ${rejectedQty}\nRemarks: ${remarks}\nLink: ${ctaUrl}`;
      return { subject, html, text };
    }

    case "ENGRAVING_COMPLETED": {
      const poNo = payload.po_no || "N/A";
      const toolId = payload.tool_id || "N/A";
      const qty = payload.qty || 0;
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=engraving`;
      const subject = `[TMS] Engraving Completed — Final Tool Inward Required — ${poNo}`;
      const bodyHtml = `
        <div style="font-size: 15px; margin-bottom: 16px;">
          Laser shank engraving has been verified for ${escapeHtml(qty)} pcs of tool <strong>${escapeHtml(toolId)}</strong>.<br>
          Action required: Commit tools to Tool Master and Available Inventory.
        </div>
      `;
      const html = renderEmailLayout("Engraving Completed", "Engraved", "#0284c7", bodyHtml, ctaUrl, "Commit Inward in TMS");
      const text = `[TMS] Engraving Completed — ${poNo}\nTool: ${toolId}, Qty: ${qty}\nLink: ${ctaUrl}`;
      return { subject, html, text };
    }

    case "MASTER_INWARD_COMPLETED": {
      const poNo = payload.po_no || "N/A";
      const toolId = payload.tool_id || "N/A";
      const qty = payload.qty || 0;
      const ctaUrl = `${baseUrl}/dashboard/inventory?search=${encodeURIComponent(toolId)}`;
      const subject = `[TMS] Purchase Lifecycle Completed — ${poNo}`;
      const bodyHtml = `
        <div style="background-color: #ecfdf5; border-left: 4px solid #059669; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px;">
          <div style="font-size: 14px; font-weight: 700; color: #065f46;">
            Tool Inward Completed for ${escapeHtml(qty)} pcs of ${escapeHtml(toolId)}.
          </div>
          <div style="font-size: 13px; color: #047857; margin-top: 4px;">
            Full P2P cycle finished: Stock updated in Tool Inventory and recorded in Tool Ledger.
          </div>
        </div>
      `;
      const html = renderEmailLayout("P2P Lifecycle Completed", "Completed", "#059669", bodyHtml, ctaUrl, "View Inventory in TMS");
      const text = `[TMS] Purchase Lifecycle Completed — ${poNo}\nTool ${toolId}: ${qty} pcs inwarded to inventory.\nView: ${ctaUrl}`;
      return { subject, html, text };
    }

    case "PO_REMINDER": {
      const poNo = payload.po_no || "N/A";
      const intervalHours = payload.interval_hours || 24;
      const vendorName = payload.vendor_name || "N/A";
      const totalPrice = payload.total_price || 0;
      const ctaUrl = `${baseUrl}/dashboard/p2p?tab=po&po_no=${encodeURIComponent(poNo)}`;

      const subject = `[REMINDER] Purchase Order Awaiting Approval — ${poNo}`;
      const bodyHtml = `
        <div style="background-color: #fff7ed; border-left: 4px solid #ea580c; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px;">
          <div style="font-size: 14px; font-weight: 700; color: #9a3412;">
            Approval Reminder (${intervalHours}h): Purchase Order ${escapeHtml(poNo)} is still awaiting CEO/MD authorization.
          </div>
        </div>
        <p>Vendor: <strong>${escapeHtml(vendorName)}</strong> | Total Value: <strong>${formatCurrency(totalPrice)}</strong></p>
      `;
      const html = renderEmailLayout("PO Approval Reminder", "Reminder", "#ea580c", bodyHtml, ctaUrl, "Review PO in TMS");
      const text = `[REMINDER] Purchase Order Awaiting Approval — ${poNo}\nVendor: ${vendorName}\nAmount: ${formatCurrency(totalPrice)}\nLink: ${ctaUrl}`;
      return { subject, html, text };
    }

    case "TEST_EMAIL":
    default: {
      const recipient = payload.recipient || "Administrator";
      const ctaUrl = `${baseUrl}/dashboard/p2p`;
      const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
      const subject = `[AI-TMS TEST] Email Notification System Verification`;
      const bodyHtml = `
        <div style="background-color: #f0fdf4; border-left: 4px solid #16a34a; padding: 14px 18px; border-radius: 4px; margin-bottom: 20px;">
          <div style="font-size: 13px; font-weight: 800; color: #15803d; text-transform: uppercase; letter-spacing: 0.05em;">
            CONTROLLED SYSTEM VERIFICATION EMAIL
          </div>
          <div style="font-size: 14px; color: #166534; margin-top: 4px;">
            This email confirms that the <strong>AI-TMS Email Notification Engine</strong> and outbound delivery provider are operational.
          </div>
        </div>

        <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; width: 35%; font-weight: 600;">Verification Target</td>
            <td style="font-weight: 700; color: #0f172a;">${escapeHtml(recipient)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">System Environment</td>
            <td style="color: #0f172a;">AI-TMS Manufacturing Portal</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="color: #64748b; font-weight: 600;">Dispatch Timestamp</td>
            <td style="color: #0f172a;">${escapeHtml(timestamp)} IST</td>
          </tr>
          <tr>
            <td style="color: #64748b; font-weight: 600;">Business Events Triggered</td>
            <td style="font-weight: 700; color: #15803d;">NONE (Controlled verification only)</td>
          </tr>
        </table>

        <div style="font-size: 13px; color: #64748b; line-height: 1.6;">
          <strong>Security Notice:</strong> This test notification was initiated by an authenticated administrator. No P2P procurement data, purchase requisitions, or purchase orders were modified or dispatched.
        </div>
      `;
      const html = renderEmailLayout("AI-TMS Test Email", "System Test", "#16a34a", bodyHtml, ctaUrl, "Open AI-TMS Console");
      const text = `[AI-TMS TEST] Email Notification System Verification\n\nRecipient: ${recipient}\nTimestamp: ${timestamp} IST\nStatus: Operational\nBusiness Events Triggered: NONE (Controlled verification only)\n\nConsole Link: ${ctaUrl}`;
      return { subject, html, text };
    }
  }
}
