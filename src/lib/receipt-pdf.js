/**
 * Zero-dependency thermal receipt PDF generator.
 * Renders the receipt onto a high-DPI HTML5 Canvas, encodes it as JPEG,
 * and wraps it inside a valid single-page PDF 1.4 document sized at 80mm wide.
 */

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src || typeof Image === "undefined") {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function formatRp(amount) {
  return `Rp${Math.round(Number(amount || 0)).toLocaleString("id-ID")}`;
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Builds a valid single-page PDF 1.4 binary wrapping a baseline JPEG image.
 * Exported so Node unit tests can validate PDF structure directly.
 */
export function buildSinglePageJpegPdf(jpegBytes, pxWidth, pxHeight) {
  // 80mm thermal roll width = 226.77pt
  const pageWidthPt = 226.77;
  const pageHeightPt = Math.max(120, Math.round((pageWidthPt * pxHeight) / pxWidth * 100) / 100);
  const enc = new TextEncoder();

  const contentStream = `q\n${pageWidthPt.toFixed(2)} 0 0 ${pageHeightPt.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = enc.encode(contentStream);

  const chunks = [];
  const offsets = [0]; // object 0 unused
  let cursor = 0;

  const push = (data) => {
    const arr = typeof data === "string" ? enc.encode(data) : data;
    chunks.push(arr);
    cursor += arr.byteLength;
  };

  const startObj = (num) => {
    offsets[num] = cursor;
    push(`${num} 0 obj\n`);
  };

  push("%PDF-1.4\n");
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  startObj(1);
  push("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  startObj(2);
  push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  startObj(3);
  push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt.toFixed(2)} ${pageHeightPt.toFixed(2)}] ` +
      "/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
  );

  startObj(4);
  push(
    `<< /Type /XObject /Subtype /Image /Width ${pxWidth} /Height ${pxHeight} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
  );
  push(jpegBytes);
  push("\nendstream\nendobj\n");

  startObj(5);
  push(`<< /Length ${contentBytes.byteLength} >>\nstream\n`);
  push(contentBytes);
  push("endstream\nendobj\n");

  const xrefOffset = cursor;
  push(`xref\n0 ${offsets.length}\n`);
  push("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i += 1) {
    push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }

  push(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const output = new Uint8Array(cursor);
  let pos = 0;
  for (const chunk of chunks) {
    output.set(chunk, pos);
    pos += chunk.byteLength;
  }
  return output;
}

export function sanitizeReceiptFilename(rawTicket) {
  const cleaned = String(rawTicket || "pesanan")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `struk-${cleaned || "pesanan"}.pdf`;
}

export async function downloadReceiptPdf({
  dateLabel,
  ticketNumber,
  customerName,
  purposeLabel,
  cashierName,
  paymentLabel,
  items = [],
  totalQty = 0,
  subtotal = 0,
  serviceFee = 0,
  taxAmount = 0,
  grandTotal = 0,
  cashTendered = 0,
  changeDue = 0,
  qrDataUrl = "",
}) {
  const [logoImg, qrImg] = await Promise.all([
    loadImage("/images/logo-mie-elon-musk-bw.jpg"),
    loadImage(qrDataUrl),
  ]);

  const width = 640; // crisp 80mm thermal PDF resolution (~203 DPI)
  const padX = 44;
  const contentW = width - padX * 2;
  const mono = '"Courier New", ui-monospace, SFMono-Regular, Menlo, monospace';
  const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  // First pass: measure exact canvas height
  const measureCanvas = document.createElement("canvas");
  measureCanvas.width = width;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext("2d");

  const metaRows = [
    ["Date", dateLabel || "-"],
    ...(ticketNumber ? [["Tiket", `#${ticketNumber}`]] : []),
    ["Nama", customerName || "Pelanggan"],
    ["Purpose", purposeLabel || "-"],
    ...(cashierName ? [["Cashier", cashierName]] : []),
    ...(paymentLabel ? [["Pembayaran", paymentLabel]] : []),
  ];

  mctx.font = `600 18px ${mono}`;
  const measuredItems = items.map((it) => {
    const qty = Math.max(1, Number(it.qty || it.quantity || 1));
    const unitPrice = Number(it.price || 0);
    const rawName = String(it.name || "").trim();
    const prefix = `${qty}x `;
    const cleanName = rawName.toLowerCase().startsWith(prefix.toLowerCase())
      ? rawName.slice(prefix.length).trim()
      : rawName;
    const priceText = unitPrice * qty > 0 ? formatRp(unitPrice * qty) : "-";
    const priceW = mctx.measureText(priceText).width;
    const nameMaxW = Math.max(140, contentW - 44 - priceW - 18);
    const nameLines = wrapText(mctx, cleanName.toUpperCase(), nameMaxW);
    const noteText = it.notes || it.note ? `Catatan: ${it.notes || it.note}` : "";
    mctx.font = `italic 16px ${mono}`;
    const noteLines = noteText ? wrapText(mctx, noteText, contentW - 44) : [];
    mctx.font = `600 18px ${mono}`;
    return { qty, priceText, nameLines, noteLines };
  });

  let y = 40;
  if (logoImg) y += 108;
  y += 28 + 26 + 26 + 24; // brand + outlet + address + divider gap
  y += 22 + metaRows.length * 30 + 18; // meta section
  if (measuredItems.length > 0) {
    y += 22;
    for (const item of measuredItems) {
      y += item.nameLines.length * 24 + item.noteLines.length * 21 + 12;
    }
    y += 28 + 16; // X items + divider gap
  }
  const hasCashDetails = Number(cashTendered || 0) > 0;
  y += 22 + 30; // Subtotal
  if (serviceFee > 0) y += 30;
  if (taxAmount > 0) y += 30;
  y += 20 + 38 + (hasCashDetails ? 68 : 0) + 24; // dashed + Grand Total + optional Tunai/Kembalian + divider
  y += 26 + 24 + 24 + 28; // thank you + enjoy + scan label
  if (qrImg) y += 196;
  y += 42; // bottom margin

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.ceil(y);
  const ctx = canvas.getContext("2d");

  // White paper background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const drawDashedLine = (lineY) => {
    ctx.save();
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(padX, lineY);
    ctx.lineTo(width - padX, lineY);
    ctx.stroke();
    ctx.restore();
  };

  let curY = 40;

  // Logo
  if (logoImg) {
    const size = 96;
    ctx.drawImage(logoImg, (width - size) / 2, curY, size, size);
    curY += 108;
  }

  // Brand & Outlet
  ctx.textAlign = "center";
  ctx.fillStyle = "#0F172A";
  ctx.font = `900 26px ${sans}`;
  ctx.fillText("MIE ELON MUSK", width / 2, curY + 20);
  curY += 32;

  ctx.fillStyle = "#334155";
  ctx.font = `700 17px ${mono}`;
  ctx.fillText("OUTLET THAMRIN CIKARANG", width / 2, curY + 14);
  curY += 26;

  ctx.fillStyle = "#64748B";
  ctx.font = `500 16px ${mono}`;
  ctx.fillText("Jl. MH. Thamrin, Lippo Cikarang · IG: @mieelonmusk.id", width / 2, curY + 12);
  curY += 30;

  drawDashedLine(curY);
  curY += 24;

  // Metadata rows
  for (const [label, value] of metaRows) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748B";
    ctx.font = `500 18px ${mono}`;
    ctx.fillText(label, padX, curY + 16);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0F172A";
    ctx.font = `700 18px ${mono}`;
    ctx.fillText(String(value), width - padX, curY + 16);
    curY += 30;
  }

  curY += 12;
  drawDashedLine(curY);
  curY += 24;

  // Line items
  if (measuredItems.length > 0) {
    for (const item of measuredItems) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#0F172A";
      ctx.font = `700 18px ${mono}`;
      ctx.fillText(String(item.qty), padX, curY + 16);

      ctx.textAlign = "right";
      ctx.fillText(item.priceText, width - padX, curY + 16);

      ctx.textAlign = "left";
      ctx.fillStyle = "#1E293B";
      ctx.font = `600 18px ${mono}`;
      for (const line of item.nameLines) {
        ctx.fillText(line, padX + 44, curY + 16);
        curY += 24;
      }

      if (item.noteLines.length > 0) {
        ctx.fillStyle = "#64748B";
        ctx.font = `italic 16px ${mono}`;
        for (const nLine of item.noteLines) {
          ctx.fillText(nLine, padX + 44, curY + 12);
          curY += 21;
        }
      }
      curY += 10;
    }

    ctx.textAlign = "left";
    ctx.fillStyle = "#475569";
    ctx.font = `700 17px ${mono}`;
    ctx.fillText(`${totalQty} ${totalQty === 1 ? "item" : "items"}`, padX, curY + 16);
    curY += 36;

    drawDashedLine(curY);
    curY += 24;
  }

  // Cost summary
  const drawCostRow = (label, value) => {
    ctx.textAlign = "left";
    ctx.fillStyle = "#475569";
    ctx.font = `500 18px ${mono}`;
    ctx.fillText(label, padX, curY + 16);

    ctx.textAlign = "right";
    ctx.fillStyle = "#1E293B";
    ctx.font = `600 18px ${mono}`;
    ctx.fillText(formatRp(value), width - padX, curY + 16);
    curY += 30;
  };

  drawCostRow("Subtotal", subtotal);
  if (serviceFee > 0) drawCostRow("Biaya Layanan", serviceFee);
  if (taxAmount > 0) drawCostRow("Pajak Resto (10%)", taxAmount);

  curY += 8;
  drawDashedLine(curY);
  curY += 20;

  ctx.textAlign = "left";
  ctx.fillStyle = "#0F172A";
  ctx.font = `800 22px ${sans}`;
  ctx.fillText("Grand Total", padX, curY + 24);

  ctx.textAlign = "right";
  ctx.fillStyle = "#020617";
  ctx.font = `900 30px ${sans}`;
  ctx.fillText(formatRp(grandTotal), width - padX, curY + 26);
  curY += 46;

  if (hasCashDetails) {
    curY += 4;
    drawCostRow("Tunai", cashTendered);
    drawCostRow("Kembalian", changeDue);
    curY += 4;
  }

  drawDashedLine(curY);
  curY += 30;

  // Footer & QR
  ctx.textAlign = "center";
  ctx.fillStyle = "#475569";
  ctx.font = `500 17px ${mono}`;
  ctx.fillText("Terima Kasih atas Kunjungan Anda.", width / 2, curY + 14);
  curY += 25;
  ctx.fillText("Selamat Menikmati!", width / 2, curY + 14);
  curY += 30;

  if (qrImg) {
    ctx.fillStyle = "#64748B";
    ctx.font = `500 15px ${mono}`;
    ctx.fillText("Scan QR-Code untuk Pantau Status Pesanan:", width / 2, curY + 12);
    curY += 24;

    const qrBox = 160;
    const qrX = (width - qrBox) / 2;
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.strokeRect(qrX - 10, curY, qrBox + 20, qrBox + 20);
    ctx.drawImage(qrImg, qrX, curY + 10, qrBox, qrBox);
  }

  const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
  const base64 = dataUrl.split(",")[1];
  const jpegBytes = base64ToBytes(base64);
  const pdfBytes = buildSinglePageJpegPdf(jpegBytes, canvas.width, canvas.height);

  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = sanitizeReceiptFilename(ticketNumber);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}
