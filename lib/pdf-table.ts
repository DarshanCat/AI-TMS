import zlib from "zlib";

export interface ParsedPdfQuotation {
  quoteNo?: string;
  quoteDate?: string;
  vendor?: string;
  rows: any[][];
}

export function parsePdfQuotation(buffer: Buffer): ParsedPdfQuotation {
  let pos = 0;
  const tokens: string[] = [];

  while (true) {
    const streamIdx = buffer.indexOf("stream", pos);
    if (streamIdx === -1) break;
    let start = streamIdx + 6;
    if (buffer[start] === 0x0d && buffer[start + 1] === 0x0a) start += 2;
    else if (buffer[start] === 0x0a || buffer[start] === 0x0d) start += 1;
    const endIdx = buffer.indexOf("endstream", start);
    if (endIdx === -1) break;
    const chunk = buffer.subarray(start, endIdx);
    try {
      const unzipped = zlib.inflateSync(chunk);
      const txt = unzipped.toString("utf8");

      const tjRegex = /(?:\(([^\)]+)\)Tj|\[([^\]]+)\]TJ)/g;
      let match;
      while ((match = tjRegex.exec(txt)) !== null) {
        if (match[1]) {
          tokens.push(match[1]);
        } else if (match[2]) {
          const subRegex = /\(([^\)]+)\)/g;
          let subMatch;
          while ((subMatch = subRegex.exec(match[2])) !== null) {
            tokens.push(subMatch[1]);
          }
        }
      }
    } catch {
      // Non-compressed or unreadable stream
    }
    pos = endIdx + 9;
  }

  const rows: any[][] = [];
  rows.push([
    "Sl No",
    "Description & Specifications",
    "List Price (₹)",
    "Discount %",
    "Discounted Unit Price (₹)",
    "Qty / MOQ",
    "Total Taxable Amount (₹)",
  ]);

  let quoteNo = "";
  let quoteDate = "";
  let vendor = "Manufacturing Engineering Solutions (MES)";

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === "MES" && tokens[i + 1] === "26" && tokens[i + 2] === "27") {
      quoteNo = `MES 26-27 ${tokens[i + 3] || ""}`.trim();
    }
    if (tokens[i] === "Date:" && tokens[i + 1] && tokens[i + 2] && tokens[i + 3]) {
      quoteDate = `${tokens[i + 1]}/${tokens[i + 2]}/${tokens[i + 3]}`;
    }
  }

  // Extract items where discount % is preceded by a numeric list price
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] && tokens[i].includes("%")) {
      const discPct = tokens[i].trim();
      const prev = (tokens[i - 1] || "").replace(/,/g, "").trim();
      if (!/^\d+$/.test(prev)) continue; // ignore GST@ 18% or text

      const listPrice = tokens[i - 1];
      const discPrice = tokens[i + 1] || "0";
      const qty = tokens[i + 2] || "1";
      const amount = tokens[i + 3] || discPrice;

      const descParts: string[] = [];
      let j = i - 2;
      while (
        j >= 0 &&
        !tokens[j].includes("%") &&
        tokens[j] !== "Stock" &&
        tokens[j] !== "/" &&
        tokens[j] !== "Sl" &&
        tokens[j] !== "Price"
      ) {
        const t = tokens[j].trim();
        if (t && !t.startsWith("<") && !/^\d+$/.test(t)) {
          descParts.unshift(t);
        } else if (/^\d+$/.test(t) && t.length <= 2) {
          // row index hit
          break;
        }
        j--;
      }

      const slNo = rows.length;
      const desc = descParts.join(" ") || `Line Item #${slNo}`;
      rows.push([
        String(slNo),
        desc,
        `₹${Number(listPrice.replace(/,/g, "")).toLocaleString("en-IN")}`,
        discPct,
        `₹${Number(discPrice.replace(/,/g, "")).toLocaleString("en-IN")}`,
        qty || "1",
        `₹${Number(amount.replace(/,/g, "")).toLocaleString("en-IN")}`,
      ]);
    }
  }

  return {
    quoteNo,
    quoteDate,
    vendor,
    rows,
  };
}
