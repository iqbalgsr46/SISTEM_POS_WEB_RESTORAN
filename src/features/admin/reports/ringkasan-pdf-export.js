/**
 * Pure Vector PDF 1.4 Generator for Ringkasan Executive Business Report.
 * - A4 Landscape (842 x 595 pt), 11mm (~31pt) margins
 * - True vector charts (Area/Line, Bezier Donut, Horizontal Bars, Heatmap)
 * - Selectable & copyable Helvetica / Helvetica-Bold text
 * - Dynamic multi-page pagination with repeating table headers & Page X of Y footer
 */

const PAGE_W = 842;
const PAGE_H = 595;
const MARGIN = 31;
const CONTENT_W = PAGE_W - MARGIN * 2; // 780 pt

const PDF_COLORS = {
  DARK: '0.078 0.094 0.122',         // #14181F
  GOLD: '1 0.769 0',                 // #FFC400
  DEEP_EMERALD: '0.016 0.471 0.341', // #047857
  EMERALD: '0.02 0.588 0.412',       // #059669
  SOFT_EMERALD: '0.925 0.992 0.961', // #ECFDF5
  HL_EMERALD: '0.82 0.98 0.898',     // #D1FAE5
  ROYAL_BLUE: '0.145 0.388 0.922',   // #2563EB
  DEEP_BLUE: '0.114 0.306 0.847',    // #1D4ED8
  DEEP_RED: '0.725 0.11 0.11',       // #B91C1C
  SOFT_RED: '0.996 0.886 0.886',     // #FEE2E2
  TEXT: '0.118 0.161 0.231',         // #1E293B
  MUTED: '0.392 0.455 0.545',        // #64748B
  BORDER: '0.796 0.835 0.882',       // #CBD5E1
  ZEBRA: '0.973 0.98 0.988',         // #F8FAFC
  GRAY_LIGHT: '0.945 0.961 0.976',   // #F1F5F9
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

const DAY_FULL_MAP = {
  Sen: 'Senin',
  Sel: 'Selasa',
  Rab: 'Rabu',
  Kam: 'Kamis',
  Jum: 'Jumat',
  Sab: 'Sabtu',
  Min: 'Minggu',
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
  const n = Math.round(Number(val || 0));
  return `Rp${n.toLocaleString('id-ID')}`;
}

function fmtCompactRp(val) {
  const n = Number(val || 0);
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toFixed(1)}M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(1)}Jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)}Rb`;
  return `Rp${Math.round(n)}`;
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

/**
 * Approximate PDF Donut slice using 4-segment cubic Bezier curves.
 */
function buildDonutSlicePath(cx, cy, rOuter, rInner, startAngle, endAngle) {
  const span = endAngle - startAngle;
  if (span <= 0.001) return '';
  const segs = Math.max(1, Math.ceil(span / (Math.PI / 2)));
  const step = span / segs;

  const cmds = [];
  const x0 = cx + rOuter * Math.cos(startAngle);
  const y0 = cy + rOuter * Math.sin(startAngle);
  cmds.push(`${x0.toFixed(2)} ${y0.toFixed(2)} m`);

  for (let i = 0; i < segs; i++) {
    const a1 = startAngle + i * step;
    const a2 = a1 + step;
    const k = (4 / 3) * Math.tan(step / 4);
    const cp1x = cx + rOuter * (Math.cos(a1) - k * Math.sin(a1));
    const cp1y = cy + rOuter * (Math.sin(a1) + k * Math.cos(a1));
    const cp2x = cx + rOuter * (Math.cos(a2) + k * Math.sin(a2));
    const cp2y = cy + rOuter * (Math.sin(a2) - k * Math.cos(a2));
    const ex = cx + rOuter * Math.cos(a2);
    const ey = cy + rOuter * Math.sin(a2);
    cmds.push(`${cp1x.toFixed(2)} ${cp1y.toFixed(2)} ${cp2x.toFixed(2)} ${cp2y.toFixed(2)} ${ex.toFixed(2)} ${ey.toFixed(2)} c`);
  }

  const ixEnd = cx + rInner * Math.cos(endAngle);
  const iyEnd = cy + rInner * Math.sin(endAngle);
  cmds.push(`${ixEnd.toFixed(2)} ${iyEnd.toFixed(2)} l`);

  for (let i = segs - 1; i >= 0; i--) {
    const a1 = startAngle + (i + 1) * step;
    const a2 = startAngle + i * step;
    const k = (4 / 3) * Math.tan(-step / 4);
    const cp1x = cx + rInner * (Math.cos(a1) - k * Math.sin(a1));
    const cp1y = cy + rInner * (Math.sin(a1) + k * Math.cos(a1));
    const cp2x = cx + rInner * (Math.cos(a2) + k * Math.sin(a2));
    const cp2y = cy + rInner * (Math.sin(a2) - k * Math.cos(a2));
    const ex = cx + rInner * Math.cos(a2);
    const ey = cy + rInner * Math.sin(a2);
    cmds.push(`${cp1x.toFixed(2)} ${cp1y.toFixed(2)} ${cp2x.toFixed(2)} ${cp2y.toFixed(2)} ${ex.toFixed(2)} ${ey.toFixed(2)} c`);
  }
  cmds.push('h f');
  return cmds.join(' ');
}

/**
 * Build Ringkasan PDF bytes (Uint8Array). Pure function usable in browser & Node.
 */
export function buildRingkasanPdfBytes({
  period = {},
  filters = {},
  meta = {},
  data = {},
  exportedBy = 'Administrator POS',
  activeMetric = 'revenue',
  logoJpeg = null,
}) {
  const hasCompare = Boolean(period?.compareLabel && period.compareLabel !== 'Tanpa Perbandingan');
  const presetLabel = PRESET_LABELS[String(period?.preset || 'MONTH').toUpperCase()] || 'Bulan Ini';
  const periodLabel = formatPeriodRange(period?.start, period?.end);
  const orderTypeLabel =
    filters?.orderType === 'DINE_IN'
      ? 'Dine In'
      : filters?.orderType === 'TAKEAWAY'
        ? 'Takeaway'
        : 'Semua Jenis Pesanan';
  const paymentLabel =
    filters?.paymentMethod === 'CASH'
      ? 'Cash'
      : filters?.paymentMethod === 'QRIS'
        ? 'QRIS'
        : 'Semua Pembayaran';
  const modeLabel = meta?.isSimulation ? 'Simulasi' : 'Produksi';
  const compareLabel = hasCompare ? period.compareLabel : 'Tanpa Perbandingan';

  const pages = [];
  let cmds = [];

  const text = (str, x, y, size = 8.5, bold = false, rgb = PDF_COLORS.TEXT) => {
    cmds.push(`BT ${bold ? '/F2' : '/F1'} ${size} Tf ${rgb} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${sanitizePdfText(str)}) Tj ET`);
  };
  const textRight = (str, rightX, y, size = 8.5, bold = false, rgb = PDF_COLORS.TEXT) => {
    const s = String(str ?? '');
    const estW = s.length * size * (bold ? 0.53 : 0.49);
    text(s, rightX - estW, y, size, bold, rgb);
  };
  const textCenter = (str, centerX, y, size = 8.5, bold = false, rgb = PDF_COLORS.TEXT) => {
    const s = String(str ?? '');
    const estW = s.length * size * (bold ? 0.53 : 0.49);
    text(s, centerX - estW / 2, y, size, bold, rgb);
  };
  const fillRect = (x, y, w, h, rgb) => {
    cmds.push(`${rgb} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };
  const strokeRect = (x, y, w, h, rgb = PDF_COLORS.BORDER, lw = 0.6) => {
    cmds.push(`${rgb} RG ${lw} w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };
  const line = (x1, y1, x2, y2, rgb = PDF_COLORS.BORDER, lw = 0.6, dashed = false) => {
    cmds.push(`${rgb} RG ${lw} w ${dashed ? '[4 3] 0 d' : '[] 0 d'} ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S [] 0 d`);
  };

  // ==================== PAGE 1 ====================
  // White canvas
  fillRect(0, 0, PAGE_W, PAGE_H, PDF_COLORS.WHITE);

  // Header Banner (y=512..564, h=52)
  fillRect(MARGIN, 512, 200, 52, PDF_COLORS.DARK);
  if (logoJpeg) {
    cmds.push(`q 40 0 0 40 ${MARGIN + 10} 518 cm /Im1 Do Q`);
  } else {
    fillRect(MARGIN + 12, 524, 28, 28, PDF_COLORS.GOLD);
    textCenter('M', MARGIN + 26, 534, 14, true, PDF_COLORS.DARK);
  }
  text('MIE ELON MUSK', MARGIN + 58, 542, 12.5, true, PDF_COLORS.GOLD);
  text('OMNICHANNEL POS', MARGIN + 58, 527, 8, true, PDF_COLORS.WHITE);

  // Center Title Card
  fillRect(MARGIN + 206, 512, 332, 52, PDF_COLORS.SOFT_EMERALD);
  strokeRect(MARGIN + 206, 512, 332, 52, PDF_COLORS.BORDER, 0.5);
  textCenter('RINGKASAN LAPORAN', MARGIN + 372, 540, 15, true, PDF_COLORS.DEEP_EMERALD);
  textCenter(`Periode: ${periodLabel}`, MARGIN + 372, 522, 9.5, true, PDF_COLORS.TEXT);

  // Right Metadata Card
  fillRect(MARGIN + 544, 512, 236, 52, PDF_COLORS.ZEBRA);
  strokeRect(MARGIN + 544, 512, 236, 52, PDF_COLORS.BORDER, 0.5);
  text(`Mode: ${modeLabel}  |  Oleh: ${truncateText(exportedBy, 20)}`, MARGIN + 552, 549, 8, false, PDF_COLORS.TEXT);
  text(`Perbandingan: ${truncateText(compareLabel, 28)}`, MARGIN + 552, 535, 8, false, PDF_COLORS.TEXT);
  text(`Diekspor: ${formatWibNow()}`, MARGIN + 552, 521, 7.5, false, PDF_COLORS.MUTED);

  // Applied Filters Strip
  fillRect(MARGIN, 490, CONTENT_W, 17, PDF_COLORS.GRAY_LIGHT);
  strokeRect(MARGIN, 490, CONTENT_W, 17, PDF_COLORS.BORDER, 0.5);
  text(
    `Filter Aktif: ${presetLabel} (${periodLabel})  |  ${orderTypeLabel}  |  ${paymentLabel}  |  ${compareLabel}`,
    MARGIN + 8,
    495.5,
    8,
    true,
    PDF_COLORS.TEXT
  );

  // ---- ROW 1: A (x=31,w=240), B (x=283,w=275), C (x=570,w=241) ----
  const r1TitleY = 472;
  const r1BoxTop = 466;
  const r1BoxH = 154;
  const r1BoxBot = r1BoxTop - r1BoxH; // 312

  // A. Ringkasan Utama
  text('A. Ringkasan Utama', MARGIN, r1TitleY, 10, true, PDF_COLORS.TEXT);
  const aW = 240;
  fillRect(MARGIN, r1BoxTop - 20, aW, 20, PDF_COLORS.DEEP_EMERALD);
  text('Indikator', MARGIN + 8, r1BoxTop - 13, 8.5, true, PDF_COLORS.WHITE);
  textRight(hasCompare ? 'Aktual (%)' : 'Nilai', MARGIN + aW - 8, r1BoxTop - 13, 8.5, true, PDF_COLORS.WHITE);

  const kpis = data?.kpis || {};
  const kpiList = [
    { label: 'Total Pendapatan', obj: kpis.revenue, isCur: true, hl: true },
    { label: 'Total Transaksi', obj: kpis.orders, isCur: false, hl: false },
    { label: 'Total Pelanggan', obj: kpis.customers, isCur: false, hl: false },
    { label: 'Produk Terjual', obj: kpis.productsSold, isCur: false, hl: false },
    { label: 'Rata-rata Transaksi', obj: kpis.aov, isCur: true, hl: false },
  ];
  kpiList.forEach((k, idx) => {
    const rowY = r1BoxTop - 20 - (idx + 1) * 26;
    const bg = k.hl ? PDF_COLORS.HL_EMERALD : idx % 2 === 1 ? PDF_COLORS.SOFT_EMERALD : PDF_COLORS.WHITE;
    fillRect(MARGIN, rowY, aW, 26, bg);
    strokeRect(MARGIN, rowY, aW, 26, PDF_COLORS.BORDER, 0.4);
    text(k.label, MARGIN + 8, rowY + 9, 8.5, k.hl, PDF_COLORS.TEXT);
    const val = Number(k.obj?.value ?? 0);
    const valStr = k.isCur ? fmtRp(val) : `${val.toLocaleString('id-ID')}`;
    const delta = k.obj?.deltaPct;
    const suffix =
      hasCompare && delta !== null && delta !== undefined
        ? ` (${delta > 0 ? '+' : ''}${Number(delta).toFixed(1)}%)`
        : '';
    textRight(`${valStr}${suffix}`, MARGIN + aW - 8, rowY + 9, 8.5, true, k.hl ? PDF_COLORS.DEEP_EMERALD : PDF_COLORS.TEXT);
  });

  // B. Tren Performa (Vector Area/Line Chart)
  const bX = MARGIN + 252;
  const bW = 275;
  const metricLabelMap = {
    revenue: 'Pendapatan',
    orders: 'Transaksi',
    customers: 'Pelanggan',
    productsSold: 'Produk Terjual',
  };
  const metricKey = activeMetric && metricLabelMap[activeMetric] ? activeMetric : 'revenue';
  const compareKeyMap = {
    revenue: 'compareRevenue',
    orders: 'compareOrders',
    customers: 'compareCustomers',
    productsSold: 'compareProductsSold',
  };
  text(`B. Tren Performa (${metricLabelMap[metricKey]})`, bX, r1TitleY, 10, true, PDF_COLORS.TEXT);
  fillRect(bX, r1BoxBot, bW, r1BoxH, PDF_COLORS.WHITE);
  strokeRect(bX, r1BoxBot, bW, r1BoxH, PDF_COLORS.BORDER, 0.6);

  const trend = Array.isArray(data?.trend) ? data.trend : [];
  const plotX = bX + 46;
  const plotY = r1BoxBot + 24;
  const plotW = bW - 58;
  const plotH = r1BoxH - 42;

  if (trend.length === 0) {
    textCenter('Tidak ada data pada periode ini', bX + bW / 2, r1BoxBot + r1BoxH / 2, 8.5, false, PDF_COLORS.MUTED);
  } else {
    const vals = trend.map((t) => Number(t[metricKey] ?? 0));
    const cmpVals = hasCompare ? trend.map((t) => Number(t[compareKeyMap[metricKey]] ?? 0)) : [];
    const maxV = Math.max(1, ...vals, ...cmpVals) * 1.12;

    for (let i = 0; i <= 4; i++) {
      const gy = plotY + (plotH * i) / 4;
      line(plotX, gy, plotX + plotW, gy, PDF_COLORS.BORDER, 0.4);
      const yLabel = metricKey === 'revenue' ? fmtCompactRp((maxV * i) / 4) : String(Math.round((maxV * i) / 4));
      textRight(yLabel, plotX - 4, gy - 3, 6.5, false, PDF_COLORS.MUTED);
    }

    const ptX = (idx) => (trend.length === 1 ? plotX + plotW / 2 : plotX + (idx / (trend.length - 1)) * plotW);
    const ptY = (v) => plotY + (v / maxV) * plotH;

    // Area Fill
    if (vals.length > 1) {
      const poly = [
        `${ptX(0).toFixed(2)} ${plotY.toFixed(2)} m`,
        ...vals.map((v, i) => `${ptX(i).toFixed(2)} ${ptY(v).toFixed(2)} l`),
        `${ptX(vals.length - 1).toFixed(2)} ${plotY.toFixed(2)} l h f`,
      ].join(' ');
      cmds.push(`${PDF_COLORS.SOFT_EMERALD} rg ${poly}`);
    }

    // Compare dashed line
    if (hasCompare && cmpVals.length > 1) {
      const cmpPath = cmpVals
        .map((v, i) => `${ptX(i).toFixed(2)} ${ptY(v).toFixed(2)} ${i === 0 ? 'm' : 'l'}`)
        .join(' ');
      cmds.push(`${PDF_COLORS.ROYAL_BLUE} RG 1.4 w [4 3] 0 d ${cmpPath} S [] 0 d`);
    }

    // Main Deep Emerald line
    if (vals.length > 1) {
      const mainPath = vals
        .map((v, i) => `${ptX(i).toFixed(2)} ${ptY(v).toFixed(2)} ${i === 0 ? 'm' : 'l'}`)
        .join(' ');
      cmds.push(`${PDF_COLORS.DEEP_EMERALD} RG 2 w ${mainPath} S`);
    }

    // Data point dots
    if (vals.length <= 24) {
      vals.forEach((v, i) => {
        const cx = ptX(i);
        const cy = ptY(v);
        fillRect(cx - 2, cy - 2, 4, 4, PDF_COLORS.DEEP_EMERALD);
      });
    }

    // X-axis labels
    const xStep = Math.max(1, Math.ceil(trend.length / 6));
    trend.forEach((t, i) => {
      if (i % xStep === 0 || i === trend.length - 1) {
        textCenter(truncateText(t.label || t.date || '', 7), ptX(i), r1BoxBot + 9, 6.5, false, PDF_COLORS.MUTED);
      }
    });
  }

  // C. Distribusi Metode Pembayaran (Vector Donut + Breakdown Table)
  const cX = MARGIN + 539;
  const cW = 241;
  text('C. Distribusi Metode Pembayaran', cX, r1TitleY, 10, true, PDF_COLORS.TEXT);
  fillRect(cX, r1BoxBot, cW, r1BoxH, PDF_COLORS.WHITE);
  strokeRect(cX, r1BoxBot, cW, r1BoxH, PDF_COLORS.BORDER, 0.6);

  const payments = Array.isArray(data?.payments) ? data.payments : [];
  const cashObj = payments.find((p) => String(p.method).toUpperCase() === 'CASH') || { amount: 0, count: 0 };
  const qrisObj = payments.find((p) => String(p.method).toUpperCase() === 'QRIS') || { amount: 0, count: 0 };
  const payTotal = Number(cashObj.amount || 0) + Number(qrisObj.amount || 0);
  const payCntTotal = Number(cashObj.count || 0) + Number(qrisObj.count || 0);

  const donutCx = cX + 55;
  const donutCy = r1BoxBot + 105;
  if (payTotal <= 0) {
    const fullRing = buildDonutSlicePath(donutCx, donutCy, 36, 22, 0, Math.PI * 1.999);
    cmds.push(`${PDF_COLORS.GRAY_LIGHT} rg ${fullRing}`);
  } else {
    const cashAngle = (Number(cashObj.amount || 0) / payTotal) * Math.PI * 2;
    const startA = Math.PI / 2;
    if (cashAngle > 0.01) {
      cmds.push(`${PDF_COLORS.EMERALD} rg ${buildDonutSlicePath(donutCx, donutCy, 36, 22, startA, startA + cashAngle)}`);
    }
    if (Math.PI * 2 - cashAngle > 0.01) {
      cmds.push(`${PDF_COLORS.ROYAL_BLUE} rg ${buildDonutSlicePath(donutCx, donutCy, 36, 22, startA + cashAngle, startA + Math.PI * 2)}`);
    }
  }
  textCenter('Total', donutCx, donutCy + 3, 6.5, false, PDF_COLORS.MUTED);
  textCenter(fmtCompactRp(payTotal), donutCx, donutCy - 7, 7.5, true, PDF_COLORS.TEXT);

  const cashPct = payTotal > 0 ? ((Number(cashObj.amount || 0) / payTotal) * 100).toFixed(1) : '0.0';
  const qrisPct = payTotal > 0 ? ((Number(qrisObj.amount || 0) / payTotal) * 100).toFixed(1) : '0.0';
  fillRect(cX + 106, donutCy + 14, 8, 8, PDF_COLORS.EMERALD);
  text(`Cash (${cashPct}%)`, cX + 118, donutCy + 15, 8, true, PDF_COLORS.TEXT);
  text(fmtRp(cashObj.amount), cX + 118, donutCy + 5, 7.5, false, PDF_COLORS.MUTED);
  fillRect(cX + 106, donutCy - 12, 8, 8, PDF_COLORS.ROYAL_BLUE);
  text(`QRIS (${qrisPct}%)`, cX + 118, donutCy - 11, 8, true, PDF_COLORS.TEXT);
  text(fmtRp(qrisObj.amount), cX + 118, donutCy - 21, 7.5, false, PDF_COLORS.MUTED);

  // Compact Breakdown Table inside C
  const ctY = r1BoxBot + 42;
  fillRect(cX, ctY, cW, 15, PDF_COLORS.DEEP_EMERALD);
  text('Metode', cX + 6, ctY + 4.5, 7, true, PDF_COLORS.WHITE);
  textRight('Trx', cX + 115, ctY + 4.5, 7, true, PDF_COLORS.WHITE);
  textRight('%', cX + 152, ctY + 4.5, 7, true, PDF_COLORS.WHITE);
  textRight('Nominal', cX + cW - 6, ctY + 4.5, 7, true, PDF_COLORS.WHITE);
  [
    { name: 'Cash', cnt: cashObj.count, pct: `${cashPct}%`, amt: cashObj.amount, hl: false },
    { name: 'QRIS', cnt: qrisObj.count, pct: `${qrisPct}%`, amt: qrisObj.amount, hl: false },
    { name: 'Total', cnt: payCntTotal, pct: payTotal > 0 ? '100.0%' : '0.0%', amt: payTotal, hl: true },
  ].forEach((pr, i) => {
    const ry = ctY - (i + 1) * 14;
    fillRect(cX, ry, cW, 14, pr.hl ? PDF_COLORS.HL_EMERALD : i % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
    strokeRect(cX, ry, cW, 14, PDF_COLORS.BORDER, 0.3);
    text(pr.name, cX + 6, ry + 4, 7, pr.hl, PDF_COLORS.TEXT);
    textRight(String(Number(pr.cnt || 0)), cX + 115, ry + 4, 7, pr.hl, PDF_COLORS.TEXT);
    textRight(pr.pct, cX + 152, ry + 4, 7, pr.hl, PDF_COLORS.TEXT);
    textRight(fmtRp(pr.amt), cX + cW - 6, ry + 4, 7, true, pr.hl ? PDF_COLORS.DEEP_EMERALD : PDF_COLORS.TEXT);
  });

  // ---- ROW 2: D (x=31,w=252), E (x=295,w=252), F (x=559,w=252) ----
  const r2TitleY = 286;
  const r2Top = 278;

  const drawMenuPanel = (x, w, title, headerRgb, totalBg, items, titleRgb = PDF_COLORS.TEXT) => {
    text(title, x, r2TitleY, 10, true, titleRgb);
    fillRect(x, r2Top - 20, w, 20, headerRgb);
    text('#', x + 7, r2Top - 13, 8, true, PDF_COLORS.WHITE);
    text('Nama Menu', x + 24, r2Top - 13, 8, true, PDF_COLORS.WHITE);
    textRight('Terjual', x + w - 76, r2Top - 13, 8, true, PDF_COLORS.WHITE);
    textRight('Pendapatan', x + w - 6, r2Top - 13, 8, true, PDF_COLORS.WHITE);

    let sumQty = 0;
    let sumRev = 0;
    for (let i = 0; i < 5; i++) {
      const m = items[i];
      const ry = r2Top - 20 - (i + 1) * 24;
      fillRect(x, ry, w, 24, i % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
      strokeRect(x, ry, w, 24, PDF_COLORS.BORDER, 0.4);
      const q = m ? Number(m.qty ?? 0) : 0;
      const r = m ? Number(m.revenue ?? 0) : 0;
      sumQty += q;
      sumRev += r;
      text(String(i + 1), x + 7, ry + 8, 8, true, PDF_COLORS.MUTED);
      text(truncateText(m ? m.name : 'Belum Tersedia', 21), x + 24, ry + 8, 8, false, PDF_COLORS.TEXT);
      textRight(String(q), x + w - 76, ry + 8, 8, false, PDF_COLORS.TEXT);
      textRight(fmtRp(r), x + w - 6, ry + 8, 8, true, PDF_COLORS.TEXT);
    }
    const totY = r2Top - 20 - 6 * 24;
    fillRect(x, totY, w, 24, totalBg);
    strokeRect(x, totY, w, 24, PDF_COLORS.BORDER, 0.5);
    text('Total', x + 24, totY + 8, 8.5, true, PDF_COLORS.TEXT);
    textRight(String(sumQty), x + w - 76, totY + 8, 8.5, true, PDF_COLORS.TEXT);
    textRight(fmtRp(sumRev), x + w - 6, totY + 8, 8.5, true, headerRgb);
  };

  drawMenuPanel(MARGIN, 252, 'D. Top 5 Menu Terlaris', PDF_COLORS.DEEP_EMERALD, PDF_COLORS.HL_EMERALD, Array.isArray(data?.topMenus) ? data.topMenus : []);
  drawMenuPanel(MARGIN + 264, 252, 'E. 5 Menu Kurang Diminati', PDF_COLORS.DEEP_RED, PDF_COLORS.SOFT_RED, Array.isArray(data?.lowMenus) ? data.lowMenus : [], PDF_COLORS.DEEP_RED);

  // F. Ringkasan Operasional
  const fX = MARGIN + 528;
  const fW = 252;
  const heatmap = data?.heatmap || {};
  const hmSum = heatmap.summary || {};
  const op = data?.operational || {};
  const busiestStr = hmSum.busiestDay && hmSum.busiestDay !== '—' ? `${hmSum.busiestDay}, ${hmSum.busiestHour || '-'}` : 'Belum Tersedia';
  const quietestStr = hmSum.quietestDay && hmSum.quietestDay !== '—' ? `${hmSum.quietestDay}, ${hmSum.quietestHour || '-'}` : 'Belum Tersedia';

  text('F. Ringkasan Operasional', fX, r2TitleY, 10, true, PDF_COLORS.DEEP_BLUE);
  fillRect(fX, r2Top - 20, fW, 20, PDF_COLORS.DEEP_BLUE);
  text('Indikator Operasional', fX + 8, r2Top - 13, 8, true, PDF_COLORS.WHITE);
  textRight('Hasil', fX + fW - 8, r2Top - 13, 8, true, PDF_COLORS.WHITE);

  const opRows = [
    ['Jam Teramai', busiestStr],
    ['Jam Tersepi', quietestStr],
    ['Pesanan Dibatalkan', op.cancelledCount !== null && op.cancelledCount !== undefined ? `${Number(op.cancelledCount)} transaksi` : 'Belum Tersedia'],
    ['Rata-rata Waktu Layanan', op.avgServiceMin !== null && op.avgServiceMin !== undefined ? `${Number(op.avgServiceMin).toFixed(1)} menit` : 'Belum Tersedia'],
    ['Okupansi Meja', op.historicalOccupancyPct !== null && op.historicalOccupancyPct !== undefined ? `${Number(op.historicalOccupancyPct).toFixed(1)}%` : 'Belum Tersedia'],
    ['Pesanan Terlambat', op.lateOrdersCount !== null && op.lateOrdersCount !== undefined ? `${Number(op.lateOrdersCount)} transaksi` : 'Belum Tersedia'],
  ];
  opRows.forEach(([lbl, val], idx) => {
    const ry = r2Top - 20 - (idx + 1) * 24;
    fillRect(fX, ry, fW, 24, idx % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
    strokeRect(fX, ry, fW, 24, PDF_COLORS.BORDER, 0.4);
    text(lbl, fX + 8, ry + 8, 8, false, PDF_COLORS.TEXT);
    textRight(val, fX + fW - 8, ry + 8, 8, true, PDF_COLORS.TEXT);
  });

  pages.push(cmds);

  // ==================== PAGE 2: HEATMAP (G), JENIS PESANAN (H), DETAIL PERFORMA (I) ====================
  cmds = [];
  const startNewPage = () => {
    fillRect(0, 0, PAGE_W, PAGE_H, PDF_COLORS.WHITE);
    fillRect(MARGIN, 540, CONTENT_W, 22, PDF_COLORS.DARK);
    text('MIE ELON MUSK · RINGKASAN LAPORAN', MARGIN + 10, 547.5, 9, true, PDF_COLORS.GOLD);
    textRight(`Periode: ${periodLabel}  |  ${modeLabel}`, PAGE_W - MARGIN - 10, 547.5, 8, false, PDF_COLORS.WHITE);
  };
  startNewPage();

  // G. Heatmap Jam Keramaian (x=31, w=504)
  text('G. Heatmap Jam Keramaian (Rata-rata Pesanan per Jam)', MARGIN, 522, 10, true, PDF_COLORS.TEXT);
  const hmX = MARGIN;
  const hmTop = 514;
  const dayColW = 54;
  const hrColW = 30; // 15 * 30 = 450 -> total 504pt
  const hours = Array.from({ length: 15 }, (_, i) => `${String(9 + i).padStart(2, '0')}:00`);
  fillRect(hmX, hmTop - 18, dayColW + 15 * hrColW, 18, PDF_COLORS.DEEP_EMERALD);
  text('Hari', hmX + 6, hmTop - 12, 7.5, true, PDF_COLORS.WHITE);
  hours.forEach((h, i) => {
    textCenter(h, hmX + dayColW + i * hrColW + hrColW / 2, hmTop - 12, 6.5, true, PDF_COLORS.WHITE);
  });

  const hmMap = new Map();
  let maxHm = 0;
  if (Array.isArray(heatmap.rows)) {
    heatmap.rows.forEach((rObj) => {
      (rObj.cells || []).forEach((c) => {
        const avg = Number(c.avgOrders ?? 0);
        hmMap.set(`${rObj.dayName}-${Number(c.hour)}`, avg);
        if (avg > maxHm) maxHm = avg;
      });
    });
  }

  const hmDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  hmDays.forEach((dName, dIdx) => {
    const ry = hmTop - 18 - (dIdx + 1) * 18;
    fillRect(hmX, ry, dayColW, 18, PDF_COLORS.ZEBRA);
    strokeRect(hmX, ry, dayColW, 18, PDF_COLORS.BORDER, 0.3);
    text(dName, hmX + 6, ry + 6, 7.5, true, PDF_COLORS.TEXT);

    hours.forEach((hStr, hIdx) => {
      const hr = Number(hStr.split(':')[0]);
      const val = hmMap.get(`${dName}-${hr}`) ?? 0;
      const ratio = maxHm > 0 ? val / maxHm : 0;
      const bg =
        val <= 0
          ? PDF_COLORS.GRAY_LIGHT
          : ratio >= 0.75
            ? PDF_COLORS.DEEP_EMERALD
            : ratio >= 0.5
              ? '0.204 0.827 0.6'
              : ratio >= 0.25
                ? '0.655 0.953 0.816'
                : PDF_COLORS.SOFT_EMERALD;
      const fg = val <= 0 ? PDF_COLORS.MUTED : ratio >= 0.75 ? PDF_COLORS.WHITE : PDF_COLORS.TEXT;
      const cx = hmX + dayColW + hIdx * hrColW;
      fillRect(cx, ry, hrColW, 18, bg);
      strokeRect(cx, ry, hrColW, 18, PDF_COLORS.BORDER, 0.3);
      textCenter(val.toFixed(1), cx + hrColW / 2, ry + 6, 6.8, ratio >= 0.75, fg);
    });
  });

  // Intensity legend
  const legY = hmTop - 18 - 7 * 18 - 16;
  text('Legenda:', hmX, legY + 3, 7.5, true, PDF_COLORS.MUTED);
  [
    { lbl: '0 (Sepi)', bg: PDF_COLORS.GRAY_LIGHT, fg: PDF_COLORS.MUTED },
    { lbl: 'Rendah', bg: PDF_COLORS.SOFT_EMERALD, fg: PDF_COLORS.DEEP_EMERALD },
    { lbl: 'Sedang', bg: '0.655 0.953 0.816', fg: PDF_COLORS.TEXT },
    { lbl: 'Ramai', bg: '0.204 0.827 0.6', fg: PDF_COLORS.TEXT },
    { lbl: 'Puncak', bg: PDF_COLORS.DEEP_EMERALD, fg: PDF_COLORS.WHITE },
  ].forEach((lg, i) => {
    const lx = hmX + 44 + i * 58;
    fillRect(lx, legY, 52, 12, lg.bg);
    strokeRect(lx, legY, 52, 12, PDF_COLORS.BORDER, 0.3);
    textCenter(lg.lbl, lx + 26, legY + 3.5, 6.5, true, lg.fg);
  });

  // H. Distribusi Jenis Pesanan (x=548, w=263)
  const hX = MARGIN + 517;
  const hW = 263;
  text('H. Distribusi Jenis Pesanan', hX, 522, 10, true, PDF_COLORS.TEXT);
  const orderTypes = Array.isArray(data?.orderTypes) ? data.orderTypes : [];
  const otTotal = orderTypes.reduce((acc, o) => acc + Number(o.count ?? 0), 0);
  fillRect(hX, hmTop - 18, hW, 18, PDF_COLORS.DEEP_EMERALD);
  text('Jenis', hX + 6, hmTop - 12, 7.5, true, PDF_COLORS.WHITE);
  textRight('Order', hX + 125, hmTop - 12, 7.5, true, PDF_COLORS.WHITE);
  textRight('%', hX + 168, hmTop - 12, 7.5, true, PDF_COLORS.WHITE);
  textRight('Pendapatan', hX + hW - 6, hmTop - 12, 7.5, true, PDF_COLORS.WHITE);

  orderTypes.slice(0, 2).forEach((ot, i) => {
    const ry = hmTop - 18 - (i + 1) * 20;
    const cnt = Number(ot.count ?? 0);
    const pct = otTotal > 0 ? ((cnt / otTotal) * 100).toFixed(1) : '0.0';
    fillRect(hX, ry, hW, 20, i % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
    strokeRect(hX, ry, hW, 20, PDF_COLORS.BORDER, 0.4);
    text(ot.label, hX + 6, ry + 7, 8, true, PDF_COLORS.TEXT);
    textRight(String(cnt), hX + 125, ry + 7, 8, false, PDF_COLORS.TEXT);
    textRight(`${pct}%`, hX + 168, ry + 7, 8, false, PDF_COLORS.TEXT);
    textRight(fmtRp(ot.revenue), hX + hW - 6, ry + 7, 8, true, PDF_COLORS.TEXT);
  });

  // Vector Horizontal Bar Chart inside H
  const hbTop = hmTop - 66;
  fillRect(hX, hbTop - 86, hW, 86, PDF_COLORS.WHITE);
  strokeRect(hX, hbTop - 86, hW, 86, PDF_COLORS.BORDER, 0.5);
  [
    { label: 'Dine In', color: PDF_COLORS.EMERALD, cnt: Number(orderTypes.find((o) => o.label === 'Dine In')?.count ?? 0) },
    { label: 'Takeaway', color: PDF_COLORS.ROYAL_BLUE, cnt: Number(orderTypes.find((o) => o.label === 'Takeaway')?.count ?? 0) },
  ].forEach((bar, i) => {
    const by = hbTop - 26 - i * 38;
    const pct = otTotal > 0 ? (bar.cnt / otTotal) * 100 : 0;
    text(bar.label, hX + 10, by + 11, 8, true, PDF_COLORS.TEXT);
    textRight(`${bar.cnt} (${pct.toFixed(1)}%)`, hX + hW - 10, by + 11, 7.5, false, PDF_COLORS.MUTED);
    fillRect(hX + 10, by - 3, hW - 20, 9, PDF_COLORS.GRAY_LIGHT);
    const fillW = Math.max(pct > 0 ? 4 : 0, ((hW - 20) * pct) / 100);
    if (fillW > 0) fillRect(hX + 10, by - 3, fillW, 9, bar.color);
  });

  // ---- SECTION I: DETAIL PERFORMA (Dynamic Pagination) ----
  let curY = legY - 24;
  const detCols = [
    { label: 'No', w: 32, align: 'center' },
    { label: 'Tanggal / Waktu', w: 138, align: 'left' },
    { label: 'Transaksi', w: 80, align: 'right' },
    { label: 'Pelanggan', w: 80, align: 'right' },
    { label: 'Produk Terjual', w: 92, align: 'right' },
    { label: 'Pendapatan', w: 128, align: 'right' },
    { label: 'Diskon', w: 92, align: 'right' },
    { label: 'Rata-rata Transaksi', w: 138, align: 'right' },
  ];

  const drawDetailHeader = () => {
    text('I. Detail Performa per Interval', MARGIN, curY + 6, 10, true, PDF_COLORS.TEXT);
    curY -= 18;
    fillRect(MARGIN, curY, CONTENT_W, 18, PDF_COLORS.DEEP_EMERALD);
    let cx = MARGIN;
    detCols.forEach((col) => {
      if (col.align === 'center') textCenter(col.label, cx + col.w / 2, curY + 6, 7.5, true, PDF_COLORS.WHITE);
      else if (col.align === 'right') textRight(col.label, cx + col.w - 6, curY + 6, 7.5, true, PDF_COLORS.WHITE);
      else text(col.label, cx + 6, curY + 6, 7.5, true, PDF_COLORS.WHITE);
      cx += col.w;
    });
  };

  drawDetailHeader();
  let sumOrd = 0;
  let sumCust = 0;
  let sumProd = 0;
  let sumRev = 0;

  if (trend.length === 0) {
    curY -= 20;
    fillRect(MARGIN, curY, CONTENT_W, 20, PDF_COLORS.ZEBRA);
    strokeRect(MARGIN, curY, CONTENT_W, 20, PDF_COLORS.BORDER, 0.4);
    textCenter('Tidak terdapat data transaksi pada periode ini.', MARGIN + CONTENT_W / 2, curY + 7, 8, false, PDF_COLORS.MUTED);
  } else {
    trend.forEach((t, idx) => {
      if (curY < 62) {
        pages.push(cmds);
        cmds = [];
        startNewPage();
        curY = 518;
        drawDetailHeader();
      }
      curY -= 17;
      const ord = Number(t.orders ?? 0);
      const cust = Number(t.customers ?? 0);
      const prod = Number(t.productsSold ?? 0);
      const rev = Number(t.revenue ?? 0);
      const aov = ord > 0 ? Math.round(rev / ord) : 0;
      sumOrd += ord;
      sumCust += cust;
      sumProd += prod;
      sumRev += rev;

      fillRect(MARGIN, curY, CONTENT_W, 17, idx % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
      strokeRect(MARGIN, curY, CONTENT_W, 17, PDF_COLORS.BORDER, 0.35);

      const vals = [
        String(idx + 1),
        String(t.date || t.label || 'Belum Tersedia'),
        ord.toLocaleString('id-ID'),
        cust.toLocaleString('id-ID'),
        prod.toLocaleString('id-ID'),
        fmtRp(rev),
        fmtRp(0),
        fmtRp(aov),
      ];
      let cx = MARGIN;
      detCols.forEach((col, cIdx) => {
        if (col.align === 'center') textCenter(vals[cIdx], cx + col.w / 2, curY + 5.5, 7.5, false, PDF_COLORS.TEXT);
        else if (col.align === 'right') textRight(vals[cIdx], cx + col.w - 6, curY + 5.5, 7.5, cIdx === 5, PDF_COLORS.TEXT);
        else text(vals[cIdx], cx + 6, curY + 5.5, 7.5, false, PDF_COLORS.TEXT);
        cx += col.w;
      });
    });

    // Grand Total Row
    if (curY < 56) {
      pages.push(cmds);
      cmds = [];
      startNewPage();
      curY = 518;
      drawDetailHeader();
    }
    curY -= 19;
    fillRect(MARGIN, curY, CONTENT_W, 19, PDF_COLORS.HL_EMERALD);
    strokeRect(MARGIN, curY, CONTENT_W, 19, PDF_COLORS.EMERALD, 0.6);
    const grandAov = sumOrd > 0 ? Math.round(sumRev / sumOrd) : 0;
    const totVals = [
      '',
      'GRAND TOTAL',
      sumOrd.toLocaleString('id-ID'),
      sumCust.toLocaleString('id-ID'),
      sumProd.toLocaleString('id-ID'),
      fmtRp(sumRev),
      fmtRp(0),
      fmtRp(grandAov),
    ];
    let cx = MARGIN;
    detCols.forEach((col, cIdx) => {
      if (col.align === 'right') textRight(totVals[cIdx], cx + col.w - 6, curY + 6, 8, true, cIdx === 5 ? PDF_COLORS.DEEP_EMERALD : PDF_COLORS.TEXT);
      else if (col.align === 'left') text(totVals[cIdx], cx + 6, curY + 6, 8, true, PDF_COLORS.DEEP_EMERALD);
      cx += col.w;
    });
  }

  pages.push(cmds);
  const totalPages = pages.length;

  // ==================== ASSEMBLE PDF 1.4 BYTES ====================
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
      `BT /F1 7.5 Tf ${PDF_COLORS.MUTED} rg ${MARGIN} 19 Td (${sanitizePdfText('Mie Elon Musk Omnichannel POS - Dokumen Laporan Resmi')}) Tj ET`,
      `BT /F1 7.5 Tf ${PDF_COLORS.MUTED} rg ${PAGE_W - MARGIN - 68} 19 Td (${sanitizePdfText(`Halaman ${idx + 1} dari ${totalPages}`)}) Tj ET`,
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
