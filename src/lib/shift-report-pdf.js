/**
 * Zero-dependency official monochrome A4 PDF generator for daily cashier reports.
 * Renders crisp high-DPI A4 canvas pages (1240 x 1754 px = 150 DPI) and wraps
 * them in a valid PDF 1.4 multi-page document.
 */

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const PAGE_W = 1240;
const PAGE_H = 1754;
const PAD_X = 88;
const CONTENT_W = PAGE_W - PAD_X * 2;
const FIXED_OPENING_CASH = 500000;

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

function formatPrintTimestamp() {
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
      .format(new Date())
      .replace(",", "") + " WIB"
  );
}

function formatOrderTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .format(d)
      .replace(":", ".") + " WIB"
  );
}

function formatDateHeading(ymd) {
  if (!ymd) return "-";
  const [y, m, d] = String(ymd).split("-").map(Number);
  if (!y || !m || !d) return String(ymd);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dt);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function truncateText(ctx, text, maxWidth) {
  const raw = String(text || "-").trim() || "-";
  if (ctx.measureText(raw).width <= maxWidth) return raw;
  let clipped = raw;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

/**
 * Builds a valid multi-page PDF 1.4 binary wrapping baseline JPEG A4 pages.
 * Exported so Node unit tests can validate PDF structure directly.
 */
export function buildMultiPageA4JpegPdf(pages) {
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [0];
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

  // Obj 1: Catalog, Obj 2: Pages
  // Each page uses 3 objects: Page, Content stream, Image XObject
  const pageObjNums = pages.map((_, idx) => 3 + idx * 3);

  startObj(1);
  push("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  startObj(2);
  push(
    `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`
  );

  const contentStream = `q\n${A4_WIDTH_PT.toFixed(2)} 0 0 ${A4_HEIGHT_PT.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = enc.encode(contentStream);

  pages.forEach((page, idx) => {
    const pageObj = 3 + idx * 3;
    const contentObj = pageObj + 1;
    const imgObj = pageObj + 2;

    startObj(pageObj);
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_WIDTH_PT.toFixed(2)} ${A4_HEIGHT_PT.toFixed(2)}] /Resources << /XObject << /Im0 ${imgObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`
    );

    startObj(contentObj);
    push(`<< /Length ${contentBytes.byteLength} >>\nstream\n`);
    push(contentBytes);
    push("\nendstream\nendobj\n");

    startObj(imgObj);
    push(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.byteLength} >>\nstream\n`
    );
    push(page.jpegBytes);
    push("\nendstream\nendobj\n");
  });

  const totalObjs = 2 + pages.length * 3;
  const xrefPos = cursor;
  push(`xref\n0 ${totalObjs + 1}\n`);
  push("0000000000 65535 f \n");
  for (let i = 1; i <= totalObjs; i += 1) {
    push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }

  push(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const totalLen = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

function createA4Canvas() {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  return { canvas, ctx };
}

function drawFooter(ctx, pageNum, totalPages, printedAt) {
  const footerY = PAGE_H - 64;
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, footerY - 18);
  ctx.lineTo(PAGE_W - PAD_X, footerY - 18);
  ctx.stroke();

  const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.font = `400 18px ${sans}`;
  ctx.fillStyle = "#6B7280";
  ctx.textAlign = "left";
  ctx.fillText(
    `Dokumen resmi dicetak otomatis oleh Sistem POS Mie Elon Musk · ${printedAt}`,
    PAD_X,
    footerY + 6
  );

  ctx.textAlign = "right";
  ctx.fillText(`Halaman ${pageNum} dari ${totalPages}`, PAGE_W - PAD_X, footerY + 6);
}

function drawTableHeader(ctx, y, cols) {
  const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const rowH = 42;
  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(PAD_X, y, CONTENT_W, rowH);
  ctx.strokeStyle = "#374151";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y);
  ctx.lineTo(PAGE_W - PAD_X, y);
  ctx.moveTo(PAD_X, y + rowH);
  ctx.lineTo(PAGE_W - PAD_X, y + rowH);
  ctx.stroke();

  ctx.fillStyle = "#111827";
  ctx.font = `700 18px ${sans}`;
  let x = PAD_X;
  for (const col of cols) {
    ctx.textAlign = col.align || "left";
    const textX = col.align === "right" ? x + col.width - 12 : x + 12;
    ctx.fillText(col.label, textX, y + 27);
    x += col.width;
  }
  return y + rowH;
}

/**
 * Generates and downloads a formal monochrome A4 PDF daily cashier shift report.
 */
export async function downloadShiftReportPdf({
  dateLabel,
  statusLabel = "Shift Aktif",
  cashierName = "Kasir",
  cashSales = 0,
  qrisSales = 0,
  cashCount = 0,
  qrisCount = 0,
  orders = [],
}) {
  const logoImg = await loadImage("/images/logo-mie-elon-musk-bw.jpg");
  const printedAt = formatPrintTimestamp();
  const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const totalRevenue = Number(cashSales || 0) + Number(qrisSales || 0);
  const totalPaidCount = Number(cashCount || 0) + Number(qrisCount || 0);

  const paidOrders = [...(Array.isArray(orders) ? orders : [])]
    .filter(
      (o) =>
        String(o.paymentStatus || "").toUpperCase() === "PAID" &&
        o.status !== "CANCELLED"
    )
    .sort(
      (a, b) =>
        new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
    );

  const detailCols = [
    { label: "No.", width: 64, align: "left" },
    { label: "Tiket", width: 145, align: "left" },
    { label: "Waktu", width: 130, align: "left" },
    { label: "Layanan", width: 155, align: "left" },
    { label: "Pelanggan", width: 250, align: "left" },
    { label: "Metode", width: 120, align: "left" },
    { label: "Total", width: CONTENT_W - 864, align: "right" },
  ];

  const canvases = [];
  let current = createA4Canvas();
  canvases.push(current);
  let { ctx } = current;
  let y = 84;

  // --- KOP LAPORAN RESMI ---
  const logoSize = 86;
  if (logoImg) {
    ctx.drawImage(logoImg, PAD_X, y - 4, logoSize, logoSize);
  }
  const textStartX = logoImg ? PAD_X + logoSize + 24 : PAD_X;

  ctx.textAlign = "left";
  ctx.fillStyle = "#111827";
  ctx.font = `800 32px ${sans}`;
  ctx.fillText("MIE ELON MUSK", textStartX, y + 26);

  ctx.fillStyle = "#374151";
  ctx.font = `600 18px ${sans}`;
  ctx.fillText("OUTLET THAMRIN CIKARANG", textStartX, y + 52);

  ctx.fillStyle = "#6B7280";
  ctx.font = `400 16px ${sans}`;
  ctx.fillText("Jl. MH. Thamrin, Lippo Cikarang · IG: @mieelonmusk.id", textStartX, y + 76);

  ctx.textAlign = "right";
  ctx.fillStyle = "#111827";
  ctx.font = `800 22px ${sans}`;
  ctx.fillText("LAPORAN KASIR HARIAN", PAGE_W - PAD_X, y + 28);

  ctx.fillStyle = "#4B5563";
  ctx.font = `500 18px ${sans}`;
  ctx.fillText(formatDateHeading(dateLabel), PAGE_W - PAD_X, y + 56);

  ctx.fillStyle = "#6B7280";
  ctx.font = `400 16px ${sans}`;
  ctx.fillText(`Tanggal: ${dateLabel || "-"}`, PAGE_W - PAD_X, y + 78);

  y += 108;
  // Double horizontal formal rule
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y);
  ctx.lineTo(PAGE_W - PAD_X, y);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y + 6);
  ctx.lineTo(PAGE_W - PAD_X, y + 6);
  ctx.stroke();
  y += 42;

  // --- SECTION I: INFORMASI SHIFT ---
  ctx.textAlign = "left";
  ctx.fillStyle = "#111827";
  ctx.font = `700 20px ${sans}`;
  ctx.fillText("I. INFORMASI SHIFT & PETUGAS", PAD_X, y);
  y += 18;

  const infoRows = [
    ["Status Shift", statusLabel, "Tanggal Laporan", dateLabel || "-"],
    ["Kasir Bertugas", cashierName || "Kasir", "Waktu Cetak", printedAt],
    ["Outlet", "Mie Elon Musk — Cikarang", "Modal Kas Awal", formatRp(FIXED_OPENING_CASH)],
  ];

  const infoRowH = 44;
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 1.25;
  ctx.strokeRect(PAD_X, y, CONTENT_W, infoRows.length * infoRowH);

  infoRows.forEach((row, rIdx) => {
    const ry = y + rIdx * infoRowH;
    if (rIdx > 0) {
      ctx.beginPath();
      ctx.moveTo(PAD_X, ry);
      ctx.lineTo(PAGE_W - PAD_X, ry);
      ctx.stroke();
    }
    const midX = PAD_X + CONTENT_W / 2;
    ctx.beginPath();
    ctx.moveTo(midX, ry);
    ctx.lineTo(midX, ry + infoRowH);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = `500 17px ${sans}`;
    ctx.fillStyle = "#6B7280";
    ctx.fillText(row[0], PAD_X + 16, ry + 28);
    ctx.fillText(row[2], midX + 16, ry + 28);

    ctx.font = `700 17px ${sans}`;
    ctx.fillStyle = "#111827";
    ctx.fillText(truncateText(ctx, row[1], 320), PAD_X + 175, ry + 28);
    ctx.fillText(truncateText(ctx, row[3], 320), midX + 185, ry + 28);
  });

  y += infoRows.length * infoRowH + 46;

  // --- SECTION II: RINGKASAN PENDAPATAN ---
  ctx.textAlign = "left";
  ctx.fillStyle = "#111827";
  ctx.font = `700 20px ${sans}`;
  ctx.fillText("II. RINGKASAN PENDAPATAN HARI INI", PAD_X, y);
  y += 18;

  const summaryCols = [
    { label: "Komponen Pembayaran", width: CONTENT_W - 440, align: "left" },
    { label: "Jumlah Transaksi", width: 200, align: "right" },
    { label: "Nominal", width: 240, align: "right" },
  ];
  y = drawTableHeader(ctx, y, summaryCols);

  const summaryRows = [
    { label: "Tunai Lunas Hari Ini", count: `${cashCount} transaksi`, amount: formatRp(cashSales), bold: false },
    { label: "QRIS Lunas Hari Ini", count: `${qrisCount} transaksi`, amount: formatRp(qrisSales), bold: false },
    { label: "Total Pendapatan Hari Ini", count: `${totalPaidCount} transaksi`, amount: formatRp(totalRevenue), bold: true },
  ];

  summaryRows.forEach((row) => {
    const rh = row.bold ? 52 : 46;
    if (row.bold) {
      ctx.fillStyle = "#F1F5F9";
      ctx.fillRect(PAD_X, y, CONTENT_W, rh);
    }
    ctx.strokeStyle = row.bold ? "#111827" : "#E5E7EB";
    ctx.lineWidth = row.bold ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, y + rh);
    ctx.lineTo(PAGE_W - PAD_X, y + rh);
    if (row.bold) {
      ctx.moveTo(PAD_X, y);
      ctx.lineTo(PAGE_W - PAD_X, y);
    }
    ctx.stroke();

    ctx.fillStyle = row.bold ? "#111827" : "#374151";
    ctx.font = `${row.bold ? 700 : 500} ${row.bold ? 19 : 18}px ${sans}`;
    ctx.textAlign = "left";
    ctx.fillText(row.label, PAD_X + 12, y + (row.bold ? 32 : 29));

    ctx.textAlign = "right";
    ctx.fillText(row.count, PAD_X + summaryCols[0].width + summaryCols[1].width - 12, y + (row.bold ? 32 : 29));

    ctx.font = `${row.bold ? 800 : 600} ${row.bold ? 21 : 18}px ${sans}`;
    ctx.fillStyle = "#111827";
    ctx.fillText(row.amount, PAGE_W - PAD_X - 12, y + (row.bold ? 33 : 29));
    y += rh;
  });

  ctx.textAlign = "left";
  ctx.fillStyle = "#6B7280";
  ctx.font = `italic 15px ${sans}`;
  ctx.fillText(
    `Catatan: Modal Kas Awal sebesar ${formatRp(FIXED_OPENING_CASH)} tidak termasuk dalam Total Pendapatan Hari Ini.`,
    PAD_X,
    y + 26
  );
  y += 66;

  // --- SECTION III: RINCIAN TRANSAKSI ---
  ctx.textAlign = "left";
  ctx.fillStyle = "#111827";
  ctx.font = `700 20px ${sans}`;
  ctx.fillText("III. RINCIAN TRANSAKSI LUNAS", PAD_X, y);
  y += 18;

  y = drawTableHeader(ctx, y, detailCols);

  const maxTableY = PAGE_H - 130;
  if (paidOrders.length === 0) {
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 1;
    ctx.strokeRect(PAD_X, y, CONTENT_W, 56);
    ctx.textAlign = "center";
    ctx.fillStyle = "#6B7280";
    ctx.font = `400 17px ${sans}`;
    ctx.fillText("Belum ada transaksi lunas yang tercatat pada tanggal ini.", PAGE_W / 2, y + 34);
    y += 56;
  } else {
    paidOrders.forEach((order, idx) => {
      const rh = 40;
      if (y + rh > maxTableY) {
        current = createA4Canvas();
        canvases.push(current);
        ctx = current.ctx;
        y = 84;
        ctx.textAlign = "left";
        ctx.fillStyle = "#111827";
        ctx.font = `700 19px ${sans}`;
        ctx.fillText("III. RINCIAN TRANSAKSI LUNAS (LANJUTAN)", PAD_X, y);
        y += 18;
        y = drawTableHeader(ctx, y, detailCols);
      }

      if (idx % 2 === 1) {
        ctx.fillStyle = "#F8FAFC";
        ctx.fillRect(PAD_X, y, CONTENT_W, rh);
      }
      ctx.strokeStyle = "#E5E7EB";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD_X, y + rh);
      ctx.lineTo(PAGE_W - PAD_X, y + rh);
      ctx.stroke();

      const methodUpper = String(order.paymentMethod || "QRIS").toUpperCase();
      const methodText =
        methodUpper === "CASH" || methodUpper === "TUNAI" ? "Tunai" : methodUpper;
      const serviceText = order.tableNumber
        ? `Dine-In · M${String(order.tableNumber).padStart(2, "0")}`
        : "Takeaway";
      const custRaw = String(order.customerName || "").trim();
      const custText = /^meja\s+\d+$/i.test(custRaw) ? "Tamu" : custRaw || "Pelanggan";

      const cells = [
        String(idx + 1),
        `#${order.ticketNumber || "-"}`,
        formatOrderTime(order.createdAt),
        serviceText,
        custText,
        methodText,
        formatRp(order.totalAmount || 0),
      ];

      let cx = PAD_X;
      ctx.font = `400 16px ${sans}`;
      ctx.fillStyle = "#1F2937";
      detailCols.forEach((col, cIdx) => {
        ctx.textAlign = col.align || "left";
        const tx = col.align === "right" ? cx + col.width - 12 : cx + 12;
        if (cIdx === 1 || cIdx === 6) {
          ctx.font = `600 16px ${sans}`;
          ctx.fillStyle = "#111827";
        } else {
          ctx.font = `400 16px ${sans}`;
          ctx.fillStyle = "#374151";
        }
        ctx.fillText(truncateText(ctx, cells[cIdx], col.width - 20), tx, y + 26);
        cx += col.width;
      });
      y += rh;
    });
  }

  // --- SECTION IV: PENGESAHAN / TANDA TANGAN ---
  const sigBlockH = 220;
  if (y + sigBlockH + 40 > PAGE_H - 90) {
    current = createA4Canvas();
    canvases.push(current);
    ctx = current.ctx;
    y = 96;
  } else {
    y += 64;
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#111827";
  ctx.font = `700 19px ${sans}`;
  ctx.fillText("IV. PENGESAHAN", PAD_X, y);
  y += 38;

  const leftSigX = PAD_X + 190;
  const rightSigX = PAGE_W - PAD_X - 190;

  ctx.textAlign = "center";
  ctx.font = `400 17px ${sans}`;
  ctx.fillStyle = "#374151";
  ctx.fillText("Disusun oleh,", leftSigX, y);
  ctx.fillText("Mengetahui,", rightSigX, y);

  ctx.font = `600 17px ${sans}`;
  ctx.fillStyle = "#111827";
  ctx.fillText("Kasir Bertugas", leftSigX, y + 26);
  ctx.fillText("Supervisor / Admin", rightSigX, y + 26);

  ctx.strokeStyle = "#374151";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(leftSigX - 130, y + 124);
  ctx.lineTo(leftSigX + 130, y + 124);
  ctx.moveTo(rightSigX - 130, y + 124);
  ctx.lineTo(rightSigX + 130, y + 124);
  ctx.stroke();

  ctx.font = `700 17px ${sans}`;
  ctx.fillStyle = "#111827";
  ctx.fillText(truncateText(ctx, cashierName || "Kasir", 250), leftSigX, y + 150);
  ctx.font = `400 16px ${sans}`;
  ctx.fillStyle = "#6B7280";
  ctx.fillText("( ........................................ )", rightSigX, y + 150);

  // Add footers with exact page counts
  const totalPages = canvases.length;
  const pdfPages = canvases.map((c, idx) => {
    drawFooter(c.ctx, idx + 1, totalPages, printedAt);
    const dataUrl = c.canvas.toDataURL("image/jpeg", 0.93);
    const base64 = dataUrl.split(",")[1];
    return {
      width: c.canvas.width,
      height: c.canvas.height,
      jpegBytes: base64ToBytes(base64),
    };
  });

  const pdfBytes = buildMultiPageA4JpegPdf(pdfPages);
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = `Laporan-Kasir-Mie-Elon-Musk-${dateLabel || "hari-ini"}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}
