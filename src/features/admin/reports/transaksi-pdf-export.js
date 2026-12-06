/**
 * Pure Vector PDF 1.4 Generator for Section Transaksi.
 * - A4 Landscape (842 x 595 pt), 11mm (~31pt) margins, white background
 * - Page 1: Header, 7 KPI Cards, Grouped Bar Chart Tren Transaksi, Status Pesanan & Pembayaran Donuts
 * - Page 2: Analisis Pembatalan (Tren, Alasan, Pihak) + Ringkasan Berdasarkan Periode
 * - Page 3+: F. Rincian Transaksi, G. Detail Pesanan, H. Rincian Pembatalan
 * - Dynamic pagination with repeating table headers & Page X of Y footer
 */

const PAGE_W = 842;
const PAGE_H = 595;
const MARGIN = 31;
const CONTENT_W = PAGE_W - MARGIN * 2; // 780 pt

const PDF_COLORS = {
  DARK: '0.078 0.094 0.122',
  GOLD: '1 0.769 0',
  DEEP_EMERALD: '0.016 0.471 0.341',
  EMERALD: '0.063 0.725 0.506', // #10B981
  SOFT_EMERALD: '0.925 0.992 0.961',
  HL_EMERALD: '0.82 0.98 0.898',
  BLUE: '0.231 0.51 0.965', // #3B82F6
  DEEP_BLUE: '0.114 0.306 0.847',
  SOFT_BLUE: '0.937 0.965 1',
  RED: '0.937 0.267 0.267', // #EF4444
  DEEP_RED: '0.725 0.11 0.11',
  SOFT_RED: '0.996 0.886 0.886',
  VIOLET: '0.545 0.361 0.965', // #8B5CF6
  SOFT_VIOLET: '0.961 0.953 1',
  AMBER: '0.961 0.62 0.043', // #F59E0B
  SLATE: '0.58 0.639 0.722', // #94A3B8
  TEXT: '0.118 0.161 0.231',
  MUTED: '0.392 0.455 0.545',
  BORDER: '0.796 0.835 0.882',
  ZEBRA: '0.973 0.98 0.988',
  GRAY_LIGHT: '0.945 0.961 0.976',
  WHITE: '1 1 1',
};

const PRESET_LABELS = {
  TODAY: 'Hari Ini',
  YESTERDAY: 'Kemarin',
  THIS_WEEK: 'Minggu Ini',
  WEEK: 'Minggu Ini',
  THIS_MONTH: 'Bulan Ini',
  MONTH: 'Bulan Ini',
  THIS_YEAR: 'Tahun Ini',
  YEAR: 'Tahun Ini',
  CUSTOM: 'Rentang Khusus',
};

const ORDER_STATUS_ID = {
  PENDING: 'Menunggu',
  PROCESSING: 'Diproses',
  COOKING: 'Dimasak',
  READY: 'Siap Saji',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

const PAY_STATUS_ID = {
  PAID: 'Lunas',
  PENDING: 'Belum Dibayar',
  UNPAID: 'Belum Dibayar',
  FAILED: 'Gagal',
};

function sanitizePdfText(text) {
  return String(text ?? '')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncateText(text, maxChars) {
  const s = String(text ?? '');
  return s.length > maxChars ? s.slice(0, Math.max(1, maxChars - 2)) + '..' : s;
}

function fmtRp(val) {
  return `Rp${Math.round(Number(val || 0)).toLocaleString('id-ID')}`;
}

function fmtNum(val) {
  return Math.round(Number(val || 0)).toLocaleString('id-ID');
}

function formatPeriodRange(start, end) {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const parse = (ymd) => {
    if (!ymd || typeof ymd !== 'string') return null;
    const p = ymd.split('-');
    if (p.length !== 3) return null;
    return { d: Number(p[2]), m: Number(p[1]) - 1, y: p[0] };
  };
  const s = parse(start);
  const e = parse(end);
  if (!s || !e) return 'Belum Tersedia';
  if (s.y === e.y && s.m === e.m && s.d === e.d) return `${s.d} ${months[s.m]} ${s.y}`;
  if (s.y === e.y && s.m === e.m) return `${s.d} - ${e.d} ${months[e.m]} ${e.y}`;
  return `${s.d} ${months[s.m]} ${s.y} - ${e.d} ${months[e.m]} ${e.y}`;
}

function formatWibNow() {
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date()) + ' WIB'
  );
}

function hexToPdfColor(hex) {
  const h = String(hex || '#3B82F6').replace('#', '');
  if (h.length !== 6) return PDF_COLORS.BLUE;
  const r = (parseInt(h.slice(0, 2), 16) / 255).toFixed(3);
  const g = (parseInt(h.slice(2, 4), 16) / 255).toFixed(3);
  const b = (parseInt(h.slice(4, 6), 16) / 255).toFixed(3);
  return `${r} ${g} ${b}`;
}

export function buildTransaksiPdfBytes({
  period = {},
  filters = {},
  meta = {},
  data = {},
  exportedBy = 'Administrator POS',
  logoJpeg = null,
}) {
  const isSim = meta?.mode === 'simulation' || meta?.isSimulation;
  const presetLabel = PRESET_LABELS[String(period?.preset || 'THIS_MONTH').toUpperCase()] || 'Bulan Ini';
  const periodLabel = formatPeriodRange(period?.start, period?.end);
  const filterParts = [
    filters?.orderType === 'DINE_IN' ? 'Dine In' : filters?.orderType === 'TAKEAWAY' ? 'Takeaway' : 'Semua Jenis',
    filters?.paymentMethod === 'CASH' ? 'Cash' : filters?.paymentMethod === 'QRIS' ? 'QRIS' : 'Semua Pembayaran',
    filters?.status && filters.status !== 'ALL' ? `Status: ${ORDER_STATUS_ID[filters.status] || filters.status}` : null,
    filters?.paymentStatus && filters.paymentStatus !== 'ALL' ? `Bayar: ${PAY_STATUS_ID[filters.paymentStatus] || filters.paymentStatus}` : null,
    filters?.cashier ? `Kasir: ${filters.cashier}` : null,
    period?.compareMode && period.compareMode !== 'none' && period?.compareStart
      ? `Pembanding: ${formatPeriodRange(period.compareStart, period.compareEnd)}`
      : null,
  ].filter(Boolean).join(' | ');

  const k = data?.kpis || {};
  const trend = Array.isArray(data?.trend) ? data.trend : [];
  const orderDist = Array.isArray(data?.orderStatusDistribution) ? data.orderStatusDistribution : [];
  const payDist = Array.isArray(data?.paymentStatusDistribution) ? data.paymentStatusDistribution : [];
  const cancellation = data?.cancellationAnalysis || {};
  const cancelReasons = Array.isArray(cancellation.reasons) ? cancellation.reasons : [];
  const cancelActors = Array.isArray(cancellation.actors) ? cancellation.actors : [];
  const rows = Array.isArray(data?.table?.rows) ? data.table.rows : [];
  const cancelledRows = rows.filter((r) => r.orderStatus === 'CANCELLED');

  const pages = [];
  let cmds = [];

  const fillRect = (x, y, w, h, rgb) => {
    if (w <= 0 || h <= 0) return;
    cmds.push(`${rgb} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };
  const strokeRect = (x, y, w, h, rgb, lw = 0.6) => {
    cmds.push(`${rgb} RG ${lw} w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };
  const drawLine = (x1, y1, x2, y2, rgb, lw = 0.6) => {
    cmds.push(`${rgb} RG ${lw} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };
  const text = (str, x, y, size = 9, bold = false, rgb = PDF_COLORS.TEXT) => {
    const f = bold ? '/F2' : '/F1';
    cmds.push(`BT ${f} ${size} Tf ${rgb} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${sanitizePdfText(str)}) Tj ET`);
  };
  const textRight = (str, rx, y, size = 9, bold = false, rgb = PDF_COLORS.TEXT) => {
    const s = sanitizePdfText(str);
    const estW = s.length * size * (bold ? 0.54 : 0.49);
    text(str, rx - estW, y, size, bold, rgb);
  };
  const textCenter = (str, cx, y, size = 9, bold = false, rgb = PDF_COLORS.TEXT) => {
    const s = sanitizePdfText(str);
    const estW = s.length * size * (bold ? 0.54 : 0.49);
    text(str, cx - estW / 2, y, size, bold, rgb);
  };

  const drawContHeader = () => {
    fillRect(MARGIN, PAGE_H - MARGIN - 28, CONTENT_W, 28, PDF_COLORS.DARK);
    fillRect(MARGIN, PAGE_H - MARGIN - 30, CONTENT_W, 2, PDF_COLORS.GOLD);
    text(
      isSim ? 'MIE ELON MUSK - LAPORAN TRANSAKSI [SIMULASI]' : 'MIE ELON MUSK - LAPORAN TRANSAKSI',
      MARGIN + 10,
      PAGE_H - MARGIN - 18,
      10,
      true,
      PDF_COLORS.GOLD
    );
    textRight(`${presetLabel} (${periodLabel})`, PAGE_W - MARGIN - 10, PAGE_H - MARGIN - 18, 8.5, false, PDF_COLORS.WHITE);
  };

  /* ========================================================================
   * PAGE 1: A. HEADER + B. RINGKASAN + C. VISUALISASI TRANSAKSI
   * ======================================================================== */
  fillRect(MARGIN, PAGE_H - MARGIN - 62, CONTENT_W, 62, PDF_COLORS.DARK);
  fillRect(MARGIN, PAGE_H - MARGIN - 64, CONTENT_W, 2.5, PDF_COLORS.GOLD);
  if (logoJpeg) {
    cmds.push(`q 44 0 0 44 ${MARGIN + 12} ${PAGE_H - MARGIN - 53} cm /Im1 Do Q`);
  }
  const hx = logoJpeg ? MARGIN + 66 : MARGIN + 14;
  text('MIE ELON MUSK - OMNICHANNEL POS', hx, PAGE_H - MARGIN - 20, 12.5, true, PDF_COLORS.GOLD);
  text(isSim ? 'LAPORAN TRANSAKSI [MODE SIMULASI]' : 'LAPORAN TRANSAKSI', hx, PAGE_H - MARGIN - 36, 11, true, PDF_COLORS.WHITE);
  text(`Periode: ${presetLabel} (${periodLabel}) | Diekspor: ${exportedBy} | ${formatWibNow()}`, hx, PAGE_H - MARGIN - 51, 7.8, false, '0.8 0.84 0.88');

  // Filter Bar
  const filterY = PAGE_H - MARGIN - 86;
  fillRect(MARGIN, filterY, CONTENT_W, 18, PDF_COLORS.SOFT_EMERALD);
  strokeRect(MARGIN, filterY, CONTENT_W, 18, PDF_COLORS.BORDER, 0.5);
  text(`Filter Aktif: ${truncateText(filterParts, 115)}`, MARGIN + 8, filterY + 6, 7.8, true, PDF_COLORS.DEEP_EMERALD);

  // B. 7 KPI Cards
  const kpiY = filterY - 56;
  const kpiList = [
    { label: 'Total Transaksi', val: fmtNum(k.total), bg: PDF_COLORS.SOFT_BLUE, fg: PDF_COLORS.DEEP_BLUE },
    { label: 'Berhasil', val: `${fmtNum(k.completed)} (${Number(k.completedPct || 0).toFixed(1)}%)`, bg: PDF_COLORS.SOFT_EMERALD, fg: PDF_COLORS.DEEP_EMERALD },
    { label: 'Dalam Proses', val: `${fmtNum(k.inProcess)} (${Number(k.inProcessPct || 0).toFixed(1)}%)`, bg: PDF_COLORS.SOFT_BLUE, fg: PDF_COLORS.BLUE },
    { label: 'Dibatalkan', val: `${fmtNum(k.cancelled)} (${Number(k.cancelledPct || 0).toFixed(1)}%)`, bg: PDF_COLORS.SOFT_RED, fg: PDF_COLORS.DEEP_RED },
    { label: 'Belum Dibayar', val: fmtNum(k.unpaid), bg: PDF_COLORS.SOFT_VIOLET, fg: PDF_COLORS.VIOLET },
    { label: 'Tingkat Batal', val: `${Number(k.cancelledPct || 0).toFixed(1)}%`, bg: PDF_COLORS.SOFT_RED, fg: PDF_COLORS.RED },
    { label: 'Potensi Tidak Terealisasi', val: fmtRp(k.cancelledAmount), bg: PDF_COLORS.GRAY_LIGHT, fg: PDF_COLORS.TEXT },
  ];
  const kw = (CONTENT_W - 6 * 6) / 7;
  kpiList.forEach((kp, idx) => {
    const kx = MARGIN + idx * (kw + 6);
    fillRect(kx, kpiY, kw, 48, kp.bg);
    strokeRect(kx, kpiY, kw, 48, PDF_COLORS.BORDER, 0.5);
    fillRect(kx, kpiY + 45, kw, 3, kp.fg);
    text(truncateText(kp.label, 22), kx + 6, kpiY + 32, 6.8, true, PDF_COLORS.MUTED);
    text(truncateText(kp.val, 18), kx + 6, kpiY + 13, 9.5, true, kp.fg);
  });

  // C. Visualisasi Transaksi: Grouped Bar Chart (Left 475pt) + 2 Distribution Panels (Right 295pt)
  const visY = kpiY - 245;
  const chartW = 475;
  fillRect(MARGIN, visY, chartW, 235, PDF_COLORS.WHITE);
  strokeRect(MARGIN, visY, chartW, 235, PDF_COLORS.BORDER, 0.6);
  text('C. Tren Transaksi (Grouped Bar Solid Color)', MARGIN + 10, visY + 217, 9.5, true, PDF_COLORS.TEXT);
  // Legend
  fillRect(MARGIN + 245, visY + 217, 7, 7, PDF_COLORS.EMERALD); text('Berhasil', MARGIN + 255, visY + 217, 7, false, PDF_COLORS.TEXT);
  fillRect(MARGIN + 298, visY + 217, 7, 7, PDF_COLORS.BLUE); text('Proses', MARGIN + 308, visY + 217, 7, false, PDF_COLORS.TEXT);
  fillRect(MARGIN + 345, visY + 217, 7, 7, PDF_COLORS.RED); text('Batal', MARGIN + 355, visY + 217, 7, false, PDF_COLORS.TEXT);

  const pLeft = MARGIN + 34;
  const pBot = visY + 28;
  const pW = chartW - 48;
  const pH = 172;
  const maxTrend = Math.max(4, ...trend.map((d) => Math.max(Number(d.completed || 0), Number(d.inProcess || 0), Number(d.cancelled || 0)))) * 1.15;
  for (let g = 0; g <= 4; g++) {
    const gy = pBot + (pH * g) / 4;
    drawLine(pLeft, gy, pLeft + pW, gy, g === 0 ? PDF_COLORS.SLATE : PDF_COLORS.GRAY_LIGHT, g === 0 ? 0.8 : 0.5);
    textRight(String(Math.round((maxTrend * g) / 4)), pLeft - 5, gy - 2.5, 6.5, false, PDF_COLORS.MUTED);
  }
  if (trend.length > 0) {
    const xStep = pW / trend.length;
    const intra = xStep > 24 ? 1.8 : 0.9;
    const bw = Math.max(1.8, Math.min(10, (Math.min(36, xStep * 0.72) - intra * 2) / 3));
    const gw = 3 * bw + 2 * intra;
    const stride = Math.max(1, Math.ceil(trend.length / 10));
    trend.forEach((d, i) => {
      const cx = pLeft + (i + 0.5) * xStep;
      const sx = cx - gw / 2;
      [
        { v: Number(d.completed || 0), c: PDF_COLORS.EMERALD },
        { v: Number(d.inProcess || 0), c: PDF_COLORS.BLUE },
        { v: Number(d.cancelled || 0), c: PDF_COLORS.RED },
      ].forEach((s, j) => {
        const bh = s.v <= 0 ? 0 : (s.v / maxTrend) * pH;
        if (bh > 0) fillRect(sx + j * (bw + intra), pBot, bw, bh, s.c);
      });
      if (i % stride === 0 || i === trend.length - 1) {
        textCenter(String(d.label || ''), cx, pBot - 12, 6.2, false, PDF_COLORS.MUTED);
      }
    });
  }

  // Right Distribution Panels (Order Status + Payment Status)
  const rightX = MARGIN + chartW + 10;
  const rightW = CONTENT_W - chartW - 10; // 295
  const drawDistBox = (y, h, title, items) => {
    fillRect(rightX, y, rightW, h, PDF_COLORS.WHITE);
    strokeRect(rightX, y, rightW, h, PDF_COLORS.BORDER, 0.6);
    text(title, rightX + 10, y + h - 16, 9, true, PDF_COLORS.TEXT);
    // Horizontal stacked bar
    const bx = rightX + 10;
    const bw = rightW - 20;
    const by = y + h - 34;
    fillRect(bx, by, bw, 10, PDF_COLORS.GRAY_LIGHT);
    let curX = bx;
    items.forEach((it) => {
      const w = (Number(it.pct || 0) / 100) * bw;
      if (w > 0) {
        fillRect(curX, by, w, 10, hexToPdfColor(it.color));
        curX += w;
      }
    });
    let iy = by - 16;
    items.forEach((it) => {
      fillRect(bx, iy, 7, 7, hexToPdfColor(it.color));
      text(String(it.label || ''), bx + 12, iy, 7.5, false, PDF_COLORS.TEXT);
      textRight(`${fmtNum(it.count)} (${Number(it.pct || 0).toFixed(1)}%)`, rightX + rightW - 10, iy, 7.5, true, PDF_COLORS.TEXT);
      iy -= 14;
    });
  };
  drawDistBox(visY + 122, 113, 'Distribusi Status Pesanan', orderDist);
  drawDistBox(visY, 113, `Distribusi Status Pembayaran (Lunas: ${Number(k.paidPct || 0).toFixed(1)}%)`, payDist);

  pages.push(cmds);
  cmds = [];

  /* ========================================================================
   * PAGE 2: D. ANALISIS PEMBATALAN + E. RINGKASAN BERDASARKAN PERIODE
   * ======================================================================== */
  drawContHeader();
  let curY = PAGE_H - MARGIN - 46;

  // D. Analisis Pembatalan Box
  const cancelBoxH = 188;
  fillRect(MARGIN, curY - cancelBoxH, CONTENT_W, cancelBoxH, PDF_COLORS.WHITE);
  strokeRect(MARGIN, curY - cancelBoxH, CONTENT_W, cancelBoxH, PDF_COLORS.BORDER, 0.6);
  text('D. Analisis Pembatalan Transaksi', MARGIN + 10, curY - 16, 10, true, PDF_COLORS.DEEP_RED);
  textRight(
    `Total: ${fmtNum(cancellation.totalCancelled)} | Tingkat: ${Number(cancellation.cancellationRatePct || 0).toFixed(1)}% | Potensi Tidak Terealisasi: ${fmtRp(cancellation.cancelledAmount)}`,
    PAGE_W - MARGIN - 10,
    curY - 16,
    8,
    true,
    PDF_COLORS.TEXT
  );

  // Left: Tren Pembatalan (Solid Red #EF4444)
  const ctX = MARGIN + 28;
  const ctY = curY - cancelBoxH + 24;
  const ctW = 330;
  const ctH = 122;
  text('Tren Pembatalan', ctX, ctY + ctH + 10, 8, true, PDF_COLORS.TEXT);
  const cTrend = Array.isArray(cancellation.trend) ? cancellation.trend : [];
  const maxC = Math.max(2, ...cTrend.map((d) => Number(d.count || 0))) * 1.15;
  for (let g = 0; g <= 3; g++) {
    const gy = ctY + (ctH * g) / 3;
    drawLine(ctX, gy, ctX + ctW, gy, g === 0 ? PDF_COLORS.SLATE : PDF_COLORS.SOFT_RED, 0.6);
    textRight(String(Math.round((maxC * g) / 3)), ctX - 4, gy - 2, 6.2, false, PDF_COLORS.MUTED);
  }
  if (cTrend.length > 0) {
    const cStep = ctW / cTrend.length;
    const cbw = Math.max(3, Math.min(16, cStep * 0.54));
    const cStride = Math.max(1, Math.ceil(cTrend.length / 8));
    cTrend.forEach((d, i) => {
      const bh = Number(d.count || 0) <= 0 ? 0 : (Number(d.count) / maxC) * ctH;
      const cx = ctX + (i + 0.5) * cStep;
      if (bh > 0) fillRect(cx - cbw / 2, ctY, cbw, bh, PDF_COLORS.RED);
      if (i % cStride === 0 || i === cTrend.length - 1) {
        textCenter(String(d.label || ''), cx, ctY - 11, 6, false, PDF_COLORS.MUTED);
      }
    });
  }

  // Right: Reasons + Actors
  const crX = MARGIN + 380;
  const crW = CONTENT_W - 392;
  text('Distribusi Alasan & Pihak Pembatalan', crX, ctY + ctH + 10, 8, true, PDF_COLORS.TEXT);
  let ry = ctY + ctH - 8;
  cancelReasons.slice(0, 4).forEach((r) => {
    text(truncateText(r.reason, 42), crX, ry, 7, false, PDF_COLORS.TEXT);
    textRight(`${fmtNum(r.count)} (${Number(r.pct || 0).toFixed(1)}%)`, crX + crW, ry, 7, true, PDF_COLORS.RED);
    fillRect(crX, ry - 8, crW, 5, PDF_COLORS.SOFT_RED);
    fillRect(crX, ry - 8, Math.max(2, (crW * Number(r.pct || 0)) / 100), 5, PDF_COLORS.RED);
    ry -= 22;
  });
  // Actors segmented bar
  ry -= 4;
  text('Pihak Pembatal:', crX, ry, 7.2, true, PDF_COLORS.TEXT);
  fillRect(crX, ry - 11, crW, 7, PDF_COLORS.GRAY_LIGHT);
  let ax = crX;
  cancelActors.forEach((a) => {
    const w = (Number(a.pct || 0) / 100) * crW;
    if (w > 0) {
      fillRect(ax, ry - 11, w, 7, hexToPdfColor(a.color));
      ax += w;
    }
  });
  let alx = crX;
  cancelActors.forEach((a) => {
    fillRect(alx, ry - 22, 6, 6, hexToPdfColor(a.color));
    text(`${a.label}: ${fmtNum(a.count)} (${Number(a.pct || 0).toFixed(1)}%)`, alx + 9, ry - 22, 6.8, false, PDF_COLORS.TEXT);
    alx += 125;
  });

  curY -= cancelBoxH + 14;

  // Helper for paginated tables
  const renderPaginatedTable = (sectionTitle, cols, dataRows, headerColor = PDF_COLORS.DEEP_EMERALD, totalRow = null) => {
    if (curY < 90) {
      pages.push(cmds);
      cmds = [];
      drawContHeader();
      curY = PAGE_H - MARGIN - 46;
    }
    const drawHeader = () => {
      text(sectionTitle, MARGIN, curY - 4, 9.5, true, PDF_COLORS.TEXT);
      curY -= 24;
      fillRect(MARGIN, curY, CONTENT_W, 18, headerColor);
      let cx = MARGIN;
      cols.forEach((col) => {
        if (col.align === 'center') textCenter(col.label, cx + col.w / 2, curY + 6, 7, true, PDF_COLORS.WHITE);
        else if (col.align === 'right') textRight(col.label, cx + col.w - 4, curY + 6, 7, true, PDF_COLORS.WHITE);
        else text(col.label, cx + 4, curY + 6, 7, true, PDF_COLORS.WHITE);
        cx += col.w;
      });
    };
    drawHeader();

    if (dataRows.length === 0) {
      curY -= 18;
      fillRect(MARGIN, curY, CONTENT_W, 18, PDF_COLORS.ZEBRA);
      strokeRect(MARGIN, curY, CONTENT_W, 18, PDF_COLORS.BORDER, 0.3);
      textCenter('Tidak ada data pada periode dan filter aktif.', MARGIN + CONTENT_W / 2, curY + 6, 7.5, false, PDF_COLORS.MUTED);
      curY -= 14;
      return;
    }

    dataRows.forEach((vals, idx) => {
      if (curY < 56) {
        pages.push(cmds);
        cmds = [];
        drawContHeader();
        curY = PAGE_H - MARGIN - 46;
        drawHeader();
      }
      curY -= 16;
      fillRect(MARGIN, curY, CONTENT_W, 16, idx % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
      strokeRect(MARGIN, curY, CONTENT_W, 16, PDF_COLORS.BORDER, 0.3);
      let cx = MARGIN;
      cols.forEach((col, cIdx) => {
        const val = truncateText(vals[cIdx] ?? '', col.maxChars || 30);
        if (col.align === 'center') textCenter(val, cx + col.w / 2, curY + 5, 6.8, false, PDF_COLORS.TEXT);
        else if (col.align === 'right') textRight(val, cx + col.w - 4, curY + 5, 6.8, false, PDF_COLORS.TEXT);
        else text(val, cx + 4, curY + 5, 6.8, false, PDF_COLORS.TEXT);
        cx += col.w;
      });
    });

    if (totalRow) {
      if (curY < 56) {
        pages.push(cmds);
        cmds = [];
        drawContHeader();
        curY = PAGE_H - MARGIN - 46;
        drawHeader();
      }
      curY -= 18;
      fillRect(MARGIN, curY, CONTENT_W, 18, PDF_COLORS.HL_EMERALD);
      strokeRect(MARGIN, curY, CONTENT_W, 18, PDF_COLORS.DEEP_EMERALD, 0.5);
      let cx = MARGIN;
      cols.forEach((col, cIdx) => {
        const val = String(totalRow[cIdx] ?? '');
        if (col.align === 'center') textCenter(val, cx + col.w / 2, curY + 6, 7, true, PDF_COLORS.DEEP_EMERALD);
        else if (col.align === 'right') textRight(val, cx + col.w - 4, curY + 6, 7, true, PDF_COLORS.DEEP_EMERALD);
        else text(val, cx + 4, curY + 6, 7, true, PDF_COLORS.DEEP_EMERALD);
        cx += col.w;
      });
    }
    curY -= 18;
  };

  // E. Ringkasan Berdasarkan Periode
  renderPaginatedTable(
    'E. Ringkasan Transaksi Berdasarkan Periode',
    [
      { label: 'No', w: 30, align: 'center' },
      { label: 'Tanggal / Interval', w: 140, align: 'left', maxChars: 24 },
      { label: 'Total', w: 70, align: 'right' },
      { label: 'Berhasil', w: 75, align: 'right' },
      { label: 'Proses', w: 75, align: 'right' },
      { label: 'Batal', w: 70, align: 'right' },
      { label: 'Blm Bayar', w: 80, align: 'right' },
      { label: '% Batal', w: 80, align: 'right' },
      { label: 'Nominal Batal', w: 160, align: 'right' },
    ],
    trend.map((t, idx) => [
      String(idx + 1),
      String(t.date || t.label),
      fmtNum(t.total),
      fmtNum(t.completed),
      fmtNum(t.inProcess),
      fmtNum(t.cancelled),
      fmtNum(t.unpaid),
      `${Number(t.total || 0) > 0 ? ((Number(t.cancelled || 0) / Number(t.total)) * 100).toFixed(1) : '0.0'}%`,
      fmtRp(t.cancelledAmount),
    ]),
    PDF_COLORS.DEEP_EMERALD,
    [
      '',
      'TOTAL',
      fmtNum(k.total),
      fmtNum(k.completed),
      fmtNum(k.inProcess),
      fmtNum(k.cancelled),
      fmtNum(k.unpaid),
      `${Number(k.cancelledPct || 0).toFixed(1)}%`,
      fmtRp(k.cancelledAmount),
    ]
  );

  // F. Rincian Transaksi
  renderPaginatedTable(
    `F. Rincian Transaksi (${rows.length} transaksi)`,
    [
      { label: 'No', w: 28, align: 'center' },
      { label: 'Nomor Pesanan', w: 112, align: 'left', maxChars: 20 },
      { label: 'Tanggal & Waktu', w: 88, align: 'center', maxChars: 17 },
      { label: 'Jenis', w: 56, align: 'left', maxChars: 10 },
      { label: 'Meja', w: 40, align: 'center', maxChars: 6 },
      { label: 'Kasir', w: 106, align: 'left', maxChars: 18 },
      { label: 'Qty', w: 36, align: 'right' },
      { label: 'Metode', w: 48, align: 'center' },
      { label: 'Total Nominal', w: 94, align: 'right' },
      { label: 'Bayar', w: 84, align: 'center', maxChars: 14 },
      { label: 'Status', w: 88, align: 'center', maxChars: 14 },
    ],
    rows.map((r, idx) => [
      String(idx + 1),
      r.orderId,
      r.createdAt,
      r.orderType,
      r.orderType === 'Dine In' && r.tableNumber !== '-' ? r.tableNumber : '-',
      r.cashier,
      fmtNum(r.itemCount),
      r.paymentMethod,
      fmtRp(r.totalAmount),
      PAY_STATUS_ID[r.paymentStatus] || r.paymentStatus,
      ORDER_STATUS_ID[r.orderStatus] || r.orderStatus,
    ]),
    PDF_COLORS.DEEP_BLUE
  );

  // G. Detail Pesanan
  const detailItems = [];
  rows.forEach((r) => {
    (r.items || []).forEach((it) => {
      detailItems.push([
        r.orderId,
        r.createdAt,
        it.name,
        it.category || 'Lainnya',
        fmtNum(it.quantity),
        fmtRp(it.unitPrice),
        fmtRp(it.subtotal),
        ORDER_STATUS_ID[r.orderStatus] || r.orderStatus,
      ]);
    });
  });
  renderPaginatedTable(
    `G. Detail Pesanan (${detailItems.length} item menu)`,
    [
      { label: 'Nomor Pesanan', w: 116, align: 'left', maxChars: 21 },
      { label: 'Tanggal WIB', w: 88, align: 'center', maxChars: 17 },
      { label: 'Nama Menu', w: 176, align: 'left', maxChars: 34 },
      { label: 'Kategori', w: 72, align: 'left', maxChars: 12 },
      { label: 'Qty', w: 44, align: 'right' },
      { label: 'Harga Historis', w: 96, align: 'right' },
      { label: 'Subtotal', w: 98, align: 'right' },
      { label: 'Status', w: 90, align: 'center', maxChars: 14 },
    ],
    detailItems,
    PDF_COLORS.DEEP_EMERALD
  );

  // H. Rincian Pembatalan
  renderPaginatedTable(
    `H. Rincian Pembatalan (${cancelledRows.length} pesanan)`,
    [
      { label: 'Nomor Pesanan', w: 118, align: 'left', maxChars: 21 },
      { label: 'Waktu Pembatalan', w: 92, align: 'center', maxChars: 17 },
      { label: 'Pihak Pembatal', w: 90, align: 'center', maxChars: 15 },
      { label: 'Alasan Pembatalan', w: 220, align: 'left', maxChars: 42 },
      { label: 'Keterangan', w: 140, align: 'left', maxChars: 26 },
      { label: 'Nominal Batal', w: 120, align: 'right' },
    ],
    cancelledRows.map((r) => [
      r.orderId,
      r.cancelledAt || 'Tidak Tercatat',
      r.cancelledBy || 'Tidak Tercatat',
      r.cancelReason || 'Tidak Tercatat',
      r.cancelNote || 'Tidak Tercatat',
      fmtRp(r.totalAmount),
    ]),
    PDF_COLORS.DEEP_RED,
    cancelledRows.length > 0
      ? ['', '', '', `TOTAL POTENSI TIDAK TEREALISASI (${cancelledRows.length})`, '', fmtRp(k.cancelledAmount)]
      : null
  );

  pages.push(cmds);
  const totalPages = pages.length;

  // Assemble PDF 1.4
  const enc = new TextEncoder();
  const chunks = [];
  let byteLen = 0;
  const pushBytes = (u8) => {
    chunks.push(u8);
    byteLen += u8.length;
  };
  const pushStr = (s) => pushBytes(enc.encode(s));

  const objects = [];
  const addObj = (bodyParts) => {
    objects.push(bodyParts);
    return objects.length;
  };
  const fontRegId = addObj(['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']);
  const fontBoldId = addObj(['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>']);
  let imgObjId = null;
  if (logoJpeg && logoJpeg.bytes) {
    imgObjId = addObj([
      `<< /Type /XObject /Subtype /Image /Width ${logoJpeg.width} /Height ${logoJpeg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoJpeg.bytes.length} >>\nstream\n`,
      logoJpeg.bytes,
      '\nendstream',
    ]);
  }
  const pagesId = addObj(['']);
  const pageIds = pages.map((pageCmds, idx) => {
    const footer = [
      `${PDF_COLORS.BORDER} RG 0.6 w ${MARGIN} 32 m ${PAGE_W - MARGIN} 32 l S`,
      `BT /F1 7.5 Tf ${PDF_COLORS.MUTED} rg ${MARGIN} 19 Td (${sanitizePdfText('Mie Elon Musk Omnichannel POS - Laporan Transaksi Resmi')}) Tj ET`,
      `BT /F1 7.5 Tf ${PDF_COLORS.MUTED} rg ${PAGE_W - MARGIN - 72} 19 Td (${sanitizePdfText(`Halaman ${idx + 1} dari ${totalPages}`)}) Tj ET`,
    ];
    const streamStr = [...pageCmds, ...footer].join('\n');
    const streamBytes = enc.encode(streamStr);
    const contentId = addObj([`<< /Length ${streamBytes.length} >>\nstream\n`, streamBytes, '\nendstream']);
    const xObjRes = imgObjId ? ` /XObject << /Im1 ${imgObjId} 0 R >>` : '';
    return addObj([
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontRegId} 0 R /F2 ${fontBoldId} 0 R >>${xObjRes} >> /Contents ${contentId} 0 R >>`,
    ]);
  });

  objects[pagesId - 1] = [`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`];
  const catalogId = addObj([`<< /Type /Catalog /Pages ${pagesId} 0 R >>`]);

  pushStr('%PDF-1.4\n');
  const offsets = [0];
  objects.forEach((parts, idx) => {
    offsets.push(byteLen);
    pushStr(`${idx + 1} 0 obj\n`);
    parts.forEach((p) => (typeof p === 'string' ? pushStr(p) : pushBytes(p)));
    pushStr('\nendobj\n');
  });
  const xrefPos = byteLen;
  pushStr(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= objects.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const out = new Uint8Array(byteLen);
  let pos = 0;
  chunks.forEach((c) => {
    out.set(c, pos);
    pos += c.length;
  });
  return out;
}
