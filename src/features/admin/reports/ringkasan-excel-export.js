import ExcelJS from 'exceljs';
import {
  renderOrderTypeBarChartPng,
  renderPaymentDoughnutChartPng,
  renderTrendAreaChartPng,
} from './excel-chart-renderer.js';

const COLORS = {
  DARK_BRAND: 'FF14181F',
  GOLD_BRAND: 'FFFFC400',
  DEEP_EMERALD: 'FF047857',
  EMERALD: 'FF059669',
  SOFT_EMERALD: 'FFECFDF5',
  HIGHLIGHT_EMERALD: 'FFD1FAE5',
  ROYAL_BLUE: 'FF2563EB',
  DEEP_BLUE: 'FF1D4ED8',
  DEEP_RED: 'FFB91C1C',
  SOFT_RED: 'FFFEE2E2',
  TEXT_PRIMARY: 'FF1E293B',
  MUTED: 'FF64748B',
  BORDER: 'FFCBD5E1',
  ZEBRA: 'FFF8FAFC',
  GRAY_LIGHT: 'FFF1F5F9',
  WHITE: 'FFFFFFFF',
};

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: COLORS.BORDER } },
  left: { style: 'thin', color: { argb: COLORS.BORDER } },
  bottom: { style: 'thin', color: { argb: COLORS.BORDER } },
  right: { style: 'thin', color: { argb: COLORS.BORDER } },
};

const HORIZ_BORDER = {
  top: { style: 'thin', color: { argb: COLORS.BORDER } },
  bottom: { style: 'thin', color: { argb: COLORS.BORDER } },
  left: { style: 'thin', color: { argb: COLORS.BORDER } },
  right: { style: 'thin', color: { argb: COLORS.BORDER } },
};

const TOTAL_BORDER_EMERALD = {
  top: { style: 'thin', color: { argb: COLORS.EMERALD } },
  bottom: { style: 'double', color: { argb: COLORS.DEEP_EMERALD } },
  left: { style: 'thin', color: { argb: COLORS.BORDER } },
  right: { style: 'thin', color: { argb: COLORS.BORDER } },
};

const TOTAL_BORDER_RED = {
  top: { style: 'thin', color: { argb: COLORS.DEEP_RED } },
  bottom: { style: 'double', color: { argb: COLORS.DEEP_RED } },
  left: { style: 'thin', color: { argb: COLORS.BORDER } },
  right: { style: 'thin', color: { argb: COLORS.BORDER } },
};

// Indonesian currency format: Rp19.677.800 (thousand separator adapts to Excel ID locale)
const FMT_CURRENCY = '"Rp"#,##0';
const FMT_INT = '#,##0';
const FMT_DEC = '#,##0.0';
const FMT_PCT = '0.0%';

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

export function sanitizeExcelText(val) {
  if (val === null || val === undefined) return '';
  const str = String(val);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

export function formatPresetLabel(preset) {
  const key = String(preset || 'MONTH').toUpperCase();
  return PRESET_LABELS[key] || 'Bulan Ini';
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
  if (s.y === e.y && s.m === e.m && s.d === e.d) {
    return `${s.d} ${months[s.m]} ${s.y}`;
  }
  if (s.y === e.y && s.m === e.m) {
    return `${s.d} – ${e.d} ${months[e.m]} ${e.y}`;
  }
  return `${s.d} ${months[s.m]} ${s.y} – ${e.d} ${months[e.m]} ${e.y}`;
}

export function buildRingkasanFilename(period) {
  const clean = (s) => String(s || '').replace(/[^0-9]/g, '');
  const s = clean(period?.start) || new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const e = clean(period?.end) || s;
  return `Ringkasan_MieElonMusk_${s}-${e}.xlsx`;
}

function styleCardTitle(ws, row, startCol, endCol, title, colorArgb = COLORS.TEXT_PRIMARY) {
  if (endCol > startCol) ws.mergeCells(row, startCol, row, endCol);
  const cell = ws.getCell(row, startCol);
  cell.value = title;
  cell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: colorArgb } };
  cell.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(row).height = 24;
}

function styleSpanHeader(ws, row, segments, bgArgb, height = 27) {
  ws.getRow(row).height = height;
  segments.forEach(({ startCol, endCol, label, align = 'left' }) => {
    if (endCol > startCol) ws.mergeCells(row, startCol, row, endCol);
    for (let c = startCol; c <= endCol; c++) {
      const cell = ws.getCell(row, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.border = HORIZ_BORDER;
    }
    const head = ws.getCell(row, startCol);
    head.value = label;
    head.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: COLORS.WHITE } };
    head.alignment = { vertical: 'middle', horizontal: align, indent: align === 'left' ? 1 : 0 };
  });
}

function styleSpanRow(
  ws,
  row,
  segments,
  { isAlt = false, bgOverride = null, borderOverride = null, height = 23, fontSize = 10.5 } = {}
) {
  ws.getRow(row).height = height;
  const bg = bgOverride || (isAlt ? COLORS.ZEBRA : COLORS.WHITE);
  const border = borderOverride || HORIZ_BORDER;
  segments.forEach(({ startCol, endCol, value, align = 'left', numFmt = null, bold = false, color = null, size = null }) => {
    if (endCol > startCol) ws.mergeCells(row, startCol, row, endCol);
    for (let c = startCol; c <= endCol; c++) {
      const cell = ws.getCell(row, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = border;
    }
    const cell = ws.getCell(row, startCol);
    cell.value = value;
    cell.font = {
      name: 'Calibri',
      size: size || fontSize,
      bold,
      color: { argb: color || COLORS.TEXT_PRIMARY },
    };
    cell.alignment = { vertical: 'middle', horizontal: align, indent: align === 'left' ? 1 : 0 };
    if (numFmt) cell.numFmt = numFmt;
  });
}

function applyBoxBorder(ws, r1, c1, r2, c2) {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.WHITE } };
      cell.border = {
        top: r === r1 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        bottom: r === r2 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        left: c === c1 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        right: c === c2 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
      };
    }
  }
}

function addGrowthConditionalFormatting(ws, ref) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      {
        type: 'cellIs',
        operator: 'greaterThan',
        formulae: [0],
        priority: 1,
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: COLORS.SOFT_EMERALD } },
          font: { bold: true, color: { argb: COLORS.DEEP_EMERALD } },
        },
      },
      {
        type: 'cellIs',
        operator: 'lessThan',
        formulae: [0],
        priority: 2,
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: COLORS.SOFT_RED } },
          font: { bold: true, color: { argb: COLORS.DEEP_RED } },
        },
      },
    ],
  });
}

/**
 * Build Executive Business Report ExcelJS Workbook (`01_Ringkasan`).
 */
export async function buildRingkasanWorkbook({
  period = {},
  filters = {},
  meta = {},
  data = {},
  exportedBy = 'Administrator POS',
  logoBuffer = null,
}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Mie Elon Musk Omnichannel POS';
  wb.lastModifiedBy = sanitizeExcelText(exportedBy);
  wb.created = new Date();

  const ws = wb.addWorksheet('01_Ringkasan', {
    views: [{ showGridLines: false, state: 'frozen', ySplit: 6 }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.35, right: 0.35, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  // 26 columns A..Z:
  // A=12 (Hari/Rank), B..P=6.8 (15 uniform Heatmap cols), Q=2.4 (gutter), R..Z=6.8 (9 right-panel cols)
  ws.columns = Array.from({ length: 26 }, (_, idx) => {
    if (idx === 0) return { width: 12 };
    if (idx === 16) return { width: 2.4 }; // Col Q gutter
    return { width: 6.8 };
  });

  const hasCompare = Boolean(period?.compareLabel && period.compareLabel !== 'Tanpa Perbandingan');
  const orderTypeLabel =
    filters?.orderType === 'DINE_IN' ? 'Dine In' : filters?.orderType === 'TAKEAWAY' ? 'Takeaway' : 'Semua Jenis Pesanan';
  const paymentLabel =
    filters?.paymentMethod === 'CASH' ? 'Cash' : filters?.paymentMethod === 'QRIS' ? 'QRIS' : 'Semua Pembayaran';
  const modeLabel = meta?.isSimulation ? 'Simulasi' : 'Produksi';
  const compareLabel = hasCompare ? period.compareLabel : 'Tanpa Perbandingan';
  const presetLabel = formatPresetLabel(period?.preset);
  const periodLabel = formatPeriodRange(period?.start, period?.end);

  // ==================== 1. HEADER & BRANDING (A1:Z6) ====================
  ws.getRow(1).height = 24;
  ws.getRow(2).height = 22;
  ws.getRow(3).height = 20;
  ws.getRow(4).height = 20;

  for (let r = 1; r <= 4; r++) {
    // A1:G4 -> Dark Branding Card (#14181F)
    for (let c = 1; c <= 7; c++) {
      ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.DARK_BRAND } };
    }
    // H1:R4 -> Center Title Card (Soft Emerald #ECFDF5)
    for (let c = 8; c <= 18; c++) {
      ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_EMERALD } };
    }
    // S1:Z4 -> Metadata Card (#F8FAFC with border)
    for (let c = 19; c <= 26; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.ZEBRA } };
      cell.border = {
        top: r === 1 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        bottom: r === 4 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        left: c === 19 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        right: c === 26 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
      };
    }
  }

  ws.mergeCells('A1:B4');
  ws.mergeCells('C1:G2');
  ws.mergeCells('C3:G4');
  if (logoBuffer) {
    const imgId = wb.addImage({ buffer: logoBuffer, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 0.25, row: 0.3 },
      ext: { width: 64, height: 64 },
      editAs: 'oneCell',
    });
  }
  const brandCell = ws.getCell('C1');
  brandCell.value = 'MIE ELON MUSK';
  brandCell.font = { name: 'Calibri', size: 17, bold: true, color: { argb: COLORS.GOLD_BRAND } };
  brandCell.alignment = { vertical: 'bottom', horizontal: 'left' };

  const subBrand = ws.getCell('C3');
  subBrand.value = 'OMNICHANNEL POS · FINANCIAL ANALYTICS';
  subBrand.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: COLORS.WHITE } };
  subBrand.alignment = { vertical: 'top', horizontal: 'left' };

  // Title RINGKASAN LAPORAN 22pt bold centered + Period 12pt
  ws.mergeCells('H1:R2');
  ws.mergeCells('H3:R4');
  const titleCell = ws.getCell('H1');
  titleCell.value = 'RINGKASAN LAPORAN';
  titleCell.font = { name: 'Calibri', size: 22, bold: true, color: { argb: COLORS.DEEP_EMERALD } };
  titleCell.alignment = { vertical: 'bottom', horizontal: 'center' };

  const periodCell = ws.getCell('H3');
  periodCell.value = `Periode: ${periodLabel}`;
  periodCell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
  periodCell.alignment = { vertical: 'top', horizontal: 'center' };

  // Metadata 10.5pt consistent alignment
  const metaRows = [
    ['S1:Z1', `Mode Data: ${modeLabel}`],
    ['S2:Z2', `Diekspor oleh: ${sanitizeExcelText(exportedBy)}`],
    ['S3:Z3', `Perbandingan: ${sanitizeExcelText(compareLabel)}`],
    ['S4:Z4', `Waktu Export: ${formatWibNow()}`],
  ];
  metaRows.forEach(([range, txt]) => {
    ws.mergeCells(range);
    const c = ws.getCell(range.split(':')[0]);
    c.value = txt;
    c.font = { name: 'Calibri', size: 10, bold: false, color: { argb: COLORS.TEXT_PRIMARY } };
    c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  });

  // Applied Filters Bar (A5:Z6) — no internal codes
  ws.mergeCells('A5:Z6');
  ws.getRow(5).height = 14;
  ws.getRow(6).height = 14;
  for (let r = 5; r <= 6; r++) {
    for (let c = 1; c <= 26; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.GRAY_LIGHT } };
      cell.border = {
        top: r === 5 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        bottom: r === 6 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
      };
    }
  }
  const filterBar = ws.getCell('A5');
  filterBar.value = `Filter Aktif: ${presetLabel} (${periodLabel})  |  ${orderTypeLabel}  |  ${paymentLabel}  |  ${sanitizeExcelText(compareLabel)}`;
  filterBar.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
  filterBar.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  ws.getRow(7).height = 10;

  // ==================== ROW 8–20: AREA ANALISIS UTAMA ====================
  // A. Ringkasan Utama (A8:G14 — compact, NOT stretched vertically)
  styleCardTitle(ws, 8, 1, 7, 'A. Ringkasan Utama');
  const kpis = data?.kpis || {};
  if (hasCompare) {
    styleSpanHeader(
      ws,
      9,
      [
        { startCol: 1, endCol: 3, label: 'Indikator', align: 'left' },
        { startCol: 4, endCol: 5, label: 'Aktual', align: 'right' },
        { startCol: 6, endCol: 6, label: 'Pembanding', align: 'right' },
        { startCol: 7, endCol: 7, label: '%', align: 'right' },
      ],
      COLORS.DEEP_EMERALD,
      27
    );
  } else {
    styleSpanHeader(
      ws,
      9,
      [
        { startCol: 1, endCol: 4, label: 'Indikator', align: 'left' },
        { startCol: 5, endCol: 7, label: 'Nilai', align: 'right' },
      ],
      COLORS.DEEP_EMERALD,
      27
    );
  }

  const kpiItems = [
    { label: 'Total Pendapatan', obj: kpis.revenue, fmt: FMT_CURRENCY, isHighlight: true },
    { label: 'Total Transaksi', obj: kpis.orders, fmt: FMT_INT, isHighlight: false },
    { label: 'Total Pelanggan', obj: kpis.customers, fmt: FMT_INT, isHighlight: false },
    { label: 'Produk Terjual', obj: kpis.productsSold, fmt: FMT_INT, isHighlight: false },
    { label: 'Rata-rata Transaksi', obj: kpis.aov, fmt: FMT_CURRENCY, isHighlight: false },
  ];

  kpiItems.forEach((item, idx) => {
    const r = 10 + idx;
    const val = Number(item.obj?.value ?? 0);
    const prev = Number(item.obj?.prev ?? 0);
    const bgOverride = item.isHighlight
      ? COLORS.HIGHLIGHT_EMERALD
      : idx % 2 === 1
        ? COLORS.SOFT_EMERALD
        : COLORS.WHITE;
    if (hasCompare) {
      styleSpanRow(
        ws,
        r,
        [
          { startCol: 1, endCol: 3, value: item.label, align: 'left', size: 11, bold: item.isHighlight },
          { startCol: 4, endCol: 5, value: val, align: 'right', numFmt: item.fmt, size: 11.5, bold: true, color: COLORS.DEEP_EMERALD },
          { startCol: 6, endCol: 6, value: prev, align: 'right', numFmt: item.fmt, size: 10, color: COLORS.MUTED },
          { startCol: 7, endCol: 7, value: { formula: `IFERROR((D${r}-F${r})/F${r},0)` }, align: 'right', numFmt: FMT_PCT, size: 10, bold: true },
        ],
        { bgOverride, height: 23 }
      );
    } else {
      styleSpanRow(
        ws,
        r,
        [
          { startCol: 1, endCol: 4, value: item.label, align: 'left', size: 11, bold: item.isHighlight },
          { startCol: 5, endCol: 7, value: val, align: 'right', numFmt: item.fmt, size: 11.5, bold: true, color: item.isHighlight ? COLORS.DEEP_EMERALD : COLORS.TEXT_PRIMARY },
        ],
        { bgOverride, height: 23 }
      );
    }
  });
  if (hasCompare) {
    addGrowthConditionalFormatting(ws, 'G10:G14');
  }

  // B. Tren Pendapatan (I8:P20 — Chart Card, separated from A by blank col H)
  styleCardTitle(ws, 8, 9, 16, 'B. Tren Pendapatan');
  applyBoxBorder(ws, 9, 9, 20, 16);
  const trend = Array.isArray(data?.trend) ? data.trend : [];
  const trendPng = await renderTrendAreaChartPng(trend, hasCompare);
  if (trendPng) {
    const imgId = wb.addImage({ buffer: trendPng, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 8.05, row: 8.2 },
      ext: { width: 390, height: 174 },
      editAs: 'oneCell',
    });
  } else {
    ws.mergeCells('I9:P20');
    const c = ws.getCell('I9');
    c.value = 'Grafik Tren Pendapatan (tersedia pada export browser)';
    c.font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.MUTED } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
  }

  // C. Metode Pembayaran (R8:Z20 — Donut Chart + Compact Breakdown Table, separated by gutter col Q)
  styleCardTitle(ws, 8, 18, 26, 'C. Metode Pembayaran');
  applyBoxBorder(ws, 9, 18, 16, 26);
  const payments = Array.isArray(data?.payments) ? data.payments : [];
  const payPng = await renderPaymentDoughnutChartPng(payments);
  if (payPng) {
    const imgId = wb.addImage({ buffer: payPng, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 17.25, row: 8.2 },
      ext: { width: 320, height: 184 }, // Exact 340:195 ratio -> true circle, never oval
      editAs: 'oneCell',
    });
  } else {
    ws.mergeCells('R9:Z16');
    const c = ws.getCell('R9');
    c.value = 'Grafik Metode Pembayaran (tersedia pada export browser)';
    c.font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.MUTED } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
  }

  // Compact Payment Breakdown Table (R17:Z20)
  styleSpanHeader(
    ws,
    17,
    [
      { startCol: 18, endCol: 20, label: 'Metode', align: 'left' },
      { startCol: 21, endCol: 21, label: 'Trx', align: 'right' },
      { startCol: 22, endCol: 22, label: '%', align: 'right' },
      { startCol: 23, endCol: 26, label: 'Nominal', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    24
  );
  payments.slice(0, 2).forEach((pm, idx) => {
    const r = 18 + idx;
    styleSpanRow(
      ws,
      r,
      [
        { startCol: 18, endCol: 20, value: sanitizeExcelText(pm.method), align: 'left', bold: true, size: 10 },
        { startCol: 21, endCol: 21, value: Number(pm.count ?? 0), align: 'right', numFmt: FMT_INT, size: 10 },
        { startCol: 22, endCol: 22, value: { formula: `IFERROR(W${r}/SUM($W$18:$W$19),0)` }, align: 'right', numFmt: FMT_PCT, size: 10 },
        { startCol: 23, endCol: 26, value: Number(pm.amount ?? 0), align: 'right', numFmt: FMT_CURRENCY, size: 10, bold: true },
      ],
      { isAlt: idx % 2 === 1, height: 22 }
    );
  });
  styleSpanRow(
    ws,
    20,
    [
      { startCol: 18, endCol: 20, value: 'Total Pembayaran', align: 'left', bold: true, size: 10 },
      { startCol: 21, endCol: 21, value: { formula: 'SUM(U18:U19)' }, align: 'right', numFmt: FMT_INT, bold: true, size: 10 },
      { startCol: 22, endCol: 22, value: { formula: 'SUM(V18:V19)' }, align: 'right', numFmt: FMT_PCT, bold: true, size: 10 },
      { startCol: 23, endCol: 26, value: { formula: 'SUM(W18:W19)' }, align: 'right', numFmt: FMT_CURRENCY, bold: true, size: 10, color: COLORS.DEEP_EMERALD },
    ],
    { bgOverride: COLORS.HIGHLIGHT_EMERALD, borderOverride: TOTAL_BORDER_EMERALD, height: 22 }
  );

  ws.getRow(21).height = 12;

  // ==================== ROW 22–29: D, E, F WITH GUTTERS ====================
  // D. Top 5 Menu Terlaris (A22:G29, header #047857)
  styleCardTitle(ws, 22, 1, 7, 'D. Top 5 Menu Terlaris');
  styleSpanHeader(
    ws,
    23,
    [
      { startCol: 1, endCol: 1, label: '#', align: 'center' },
      { startCol: 2, endCol: 4, label: 'Nama Menu', align: 'left' },
      { startCol: 5, endCol: 5, label: 'Terjual', align: 'right' },
      { startCol: 6, endCol: 7, label: 'Pendapatan', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    26
  );
  const topMenus = Array.isArray(data?.topMenus) ? data.topMenus : [];
  for (let i = 0; i < 5; i++) {
    const m = topMenus[i];
    const r = 24 + i;
    styleSpanRow(
      ws,
      r,
      [
        { startCol: 1, endCol: 1, value: i + 1, align: 'center', numFmt: FMT_INT, bold: true },
        { startCol: 2, endCol: 4, value: m ? sanitizeExcelText(m.name) : 'Belum Tersedia', align: 'left' },
        { startCol: 5, endCol: 5, value: m ? Number(m.qty ?? 0) : 0, align: 'right', numFmt: FMT_INT },
        { startCol: 6, endCol: 7, value: m ? Number(m.revenue ?? 0) : 0, align: 'right', numFmt: FMT_CURRENCY },
      ],
      { isAlt: i % 2 === 1, height: 23 }
    );
  }
  styleSpanRow(
    ws,
    29,
    [
      { startCol: 1, endCol: 1, value: '', align: 'center' },
      { startCol: 2, endCol: 4, value: 'Total Top 5', align: 'left', bold: true },
      { startCol: 5, endCol: 5, value: { formula: 'SUM(E24:E28)' }, align: 'right', numFmt: FMT_INT, bold: true },
      { startCol: 6, endCol: 7, value: { formula: 'SUM(F24:F28)' }, align: 'right', numFmt: FMT_CURRENCY, bold: true, color: COLORS.DEEP_EMERALD },
    ],
    { bgOverride: COLORS.HIGHLIGHT_EMERALD, borderOverride: TOTAL_BORDER_EMERALD, height: 24 }
  );
  ws.addConditionalFormatting({
    ref: 'E24:E28',
    rules: [{ type: 'dataBar', cfvo: [{ type: 'min' }, { type: 'max' }], color: { argb: COLORS.EMERALD }, showValue: true }],
  });

  // E. 5 Menu Kurang Diminati (I22:P29, header #B91C1C, separated from D by col H)
  styleCardTitle(ws, 22, 9, 16, 'E. 5 Menu Kurang Diminati', COLORS.DEEP_RED);
  styleSpanHeader(
    ws,
    23,
    [
      { startCol: 9, endCol: 9, label: '#', align: 'center' },
      { startCol: 10, endCol: 13, label: 'Nama Menu', align: 'left' },
      { startCol: 14, endCol: 14, label: 'Terjual', align: 'right' },
      { startCol: 15, endCol: 16, label: 'Pendapatan', align: 'right' },
    ],
    COLORS.DEEP_RED,
    26
  );
  const lowMenus = Array.isArray(data?.lowMenus) ? data.lowMenus : [];
  for (let i = 0; i < 5; i++) {
    const m = lowMenus[i];
    const r = 24 + i;
    styleSpanRow(
      ws,
      r,
      [
        { startCol: 9, endCol: 9, value: i + 1, align: 'center', numFmt: FMT_INT, bold: true },
        { startCol: 10, endCol: 13, value: m ? sanitizeExcelText(m.name) : 'Belum Tersedia', align: 'left' },
        { startCol: 14, endCol: 14, value: m ? Number(m.qty ?? 0) : 0, align: 'right', numFmt: FMT_INT },
        { startCol: 15, endCol: 16, value: m ? Number(m.revenue ?? 0) : 0, align: 'right', numFmt: FMT_CURRENCY },
      ],
      { isAlt: i % 2 === 1, height: 23 }
    );
  }
  styleSpanRow(
    ws,
    29,
    [
      { startCol: 9, endCol: 9, value: '', align: 'center' },
      { startCol: 10, endCol: 13, value: 'Total 5 Kurang Diminati', align: 'left', bold: true },
      { startCol: 14, endCol: 14, value: { formula: 'SUM(N24:N28)' }, align: 'right', numFmt: FMT_INT, bold: true },
      { startCol: 15, endCol: 16, value: { formula: 'SUM(O24:O28)' }, align: 'right', numFmt: FMT_CURRENCY, bold: true, color: COLORS.DEEP_RED },
    ],
    { bgOverride: COLORS.SOFT_RED, borderOverride: TOTAL_BORDER_RED, height: 24 }
  );
  ws.addConditionalFormatting({
    ref: 'N24:N28',
    rules: [{ type: 'dataBar', cfvo: [{ type: 'min' }, { type: 'max' }], color: { argb: COLORS.DEEP_RED }, showValue: true }],
  });

  // F. Ringkasan Operasional (R22:Z29, header #1D4ED8, separated from E by gutter col Q)
  const heatmap = data?.heatmap || {};
  const op = data?.operational || {};
  const dayFullMap = {
    Sen: 'Senin', Sel: 'Selasa', Rab: 'Rabu', Kam: 'Kamis',
    Jum: 'Jumat', Sab: 'Sabtu', Min: 'Minggu',
  };
  const hmSummary = heatmap.summary || {};
  const peak = heatmap.peak;
  const quiet = heatmap.quiet;

  const busiestLabel =
    hmSummary.busiestDay && hmSummary.busiestDay !== '—'
      ? `${hmSummary.busiestDay}, ${hmSummary.busiestHour || '-'}`
      : peak
        ? `${dayFullMap[peak.dayLabel] || peak.dayLabel}, ${peak.hourLabel}`
        : 'Belum Tersedia';
  const quietestLabel =
    hmSummary.quietestDay && hmSummary.quietestDay !== '—'
      ? `${hmSummary.quietestDay}, ${hmSummary.quietestHour || '-'}`
      : quiet
        ? `${dayFullMap[quiet.dayLabel] || quiet.dayLabel}, ${quiet.hourLabel}`
        : 'Belum Tersedia';

  // Normalize heatmap cells from backend `heatmap.rows` (or fallback `heatmap.cells`)
  const normalizedCells = [];
  const cellLookup = new Map();
  let maxAvg = 0;
  if (Array.isArray(heatmap.rows) && heatmap.rows.length > 0) {
    heatmap.rows.forEach((rObj) => {
      const dName = rObj.dayName || dayFullMap[rObj.dayLabel] || 'Belum Tersedia';
      const occ = Number(rObj.occurrences ?? 0);
      (rObj.cells || []).forEach((c) => {
        const hr = Number(c.hour ?? 9);
        const avg = Number(c.avgOrders ?? 0);
        const orders = Number(c.orders ?? 0);
        const rev = Number(c.revenue ?? 0);
        const hStart = `${String(hr).padStart(2, '0')}:00`;
        const hEnd = `${String(hr + 1).padStart(2, '0')}:00`;
        cellLookup.set(`${dName}-${hr}`, avg);
        if (avg > maxAvg) maxAvg = avg;
        normalizedCells.push({
          dayName: dName,
          range: c.range || `${hStart} - ${hEnd}`,
          occurrences: occ,
          orders,
          avgOrders: avg,
          revenue: rev,
        });
      });
    });
  } else if (Array.isArray(heatmap.cells)) {
    const daysFallback = Array.isArray(heatmap.days) ? heatmap.days : ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    heatmap.cells.forEach((c) => {
      const dName = dayFullMap[c.dayLabel] || c.dayLabel || dayFullMap[daysFallback[c.dayIndex]] || 'Belum Tersedia';
      const hr = Number(c.hour ?? 9);
      const avg = Number(c.avgOrders ?? 0);
      const hStart = String(c.hourLabel || `${String(hr).padStart(2, '0')}:00`);
      const hEnd = `${String(hr + 1).padStart(2, '0')}:00`;
      cellLookup.set(`${dName}-${hr}`, avg);
      if (avg > maxAvg) maxAvg = avg;
      normalizedCells.push({
        dayName: dName,
        range: `${hStart} - ${hEnd}`,
        occurrences: Number(c.dayOccurrences ?? 0),
        orders: Number(c.totalOrders ?? 0),
        avgOrders: avg,
        revenue: Number(c.totalRevenue ?? 0),
      });
    });
  }

  styleCardTitle(ws, 22, 18, 26, 'F. Ringkasan Operasional', COLORS.DEEP_BLUE);
  styleSpanHeader(
    ws,
    23,
    [
      { startCol: 18, endCol: 22, label: 'Indikator Operasional', align: 'left' },
      { startCol: 23, endCol: 26, label: 'Hasil', align: 'right' },
    ],
    COLORS.DEEP_BLUE,
    26
  );
  const opItems = [
    ['Jam Teramai', busiestLabel, null],
    ['Jam Tersepi', quietestLabel, null],
    ['Pesanan Dibatalkan', op.cancelledCount !== null && op.cancelledCount !== undefined ? `${Number(op.cancelledCount)} transaksi` : 'Belum Tersedia', null],
    ['Rata-rata Waktu Layanan', op.avgServiceMin !== null && op.avgServiceMin !== undefined ? `${Number(op.avgServiceMin).toFixed(1)} menit` : 'Belum Tersedia', null],
    ['Okupansi Meja', op.historicalOccupancyPct !== null && op.historicalOccupancyPct !== undefined ? Number(op.historicalOccupancyPct) / 100 : 'Belum Tersedia', op.historicalOccupancyPct !== null && op.historicalOccupancyPct !== undefined ? FMT_PCT : null],
    ['Pesanan Terlambat', op.lateOrdersCount !== null && op.lateOrdersCount !== undefined ? `${Number(op.lateOrdersCount)} transaksi` : 'Belum Tersedia', null],
  ];
  opItems.forEach(([label, val, fmt], idx) => {
    styleSpanRow(
      ws,
      24 + idx,
      [
        { startCol: 18, endCol: 22, value: label, align: 'left' },
        { startCol: 23, endCol: 26, value: val, align: 'right', numFmt: fmt, bold: true },
      ],
      { isAlt: idx % 2 === 1, height: 23 }
    );
  });

  ws.getRow(30).height = 12;

  // ==================== ROW 31–40: G & H SIDE-BY-SIDE (GUTTER COL Q) ====================
  // G. Heatmap Keramaian (A31:P40)
  const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const hours = Array.isArray(heatmap.hours)
    ? heatmap.hours
    : Array.from({ length: 15 }, (_, i) => `${String(9 + i).padStart(2, '0')}:00`);

  styleCardTitle(ws, 31, 1, 16, 'G. Heatmap Keramaian (Rata-rata Pesanan per Jam)');
  ws.getRow(32).height = 24;
  ['Hari', ...hours].forEach((h, idx) => {
    const c = ws.getCell(32, idx + 1);
    c.value = h;
    c.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: COLORS.WHITE } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.DEEP_EMERALD } };
    c.alignment = { vertical: 'middle', horizontal: idx === 0 ? 'left' : 'center', indent: idx === 0 ? 1 : 0 };
    c.border = THIN_BORDER;
  });

  days.forEach((dayName, dIdx) => {
    const r = 33 + dIdx;
    ws.getRow(r).height = 22;
    const dayCell = ws.getCell(r, 1);
    dayCell.value = dayName;
    dayCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
    dayCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.ZEBRA } };
    dayCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    dayCell.border = THIN_BORDER;

    hours.forEach((hStr, hIdx) => {
      const hr = Number(String(hStr).split(':')[0]);
      const c = ws.getCell(r, 2 + hIdx);
      c.value = cellLookup.get(`${dayName}-${hr}`) ?? 0;
      c.numFmt = FMT_DEC;
      c.font = { name: 'Calibri', size: 9.5, color: { argb: COLORS.TEXT_PRIMARY } };
      c.alignment = { vertical: 'middle', horizontal: 'right' };
      c.border = THIN_BORDER;
    });
  });

  // Intensity legend row 40
  ws.getRow(40).height = 18;
  ws.mergeCells('A40:C40');
  const legTitle = ws.getCell('A40');
  legTitle.value = 'Legenda Intensitas:';
  legTitle.font = { name: 'Calibri', size: 9, bold: true, color: { argb: COLORS.MUTED } };
  legTitle.alignment = { vertical: 'middle', horizontal: 'left' };

  const legendSteps = [
    ['D40:E40', '0 (Sepi)', COLORS.GRAY_LIGHT, COLORS.MUTED],
    ['F40:G40', 'Rendah', COLORS.SOFT_EMERALD, COLORS.DEEP_EMERALD],
    ['H40:I40', 'Sedang', 'FFA7F3D0', COLORS.TEXT_PRIMARY],
    ['J40:K40', 'Ramai', 'FF34D399', COLORS.TEXT_PRIMARY],
    ['L40:M40', 'Puncak', COLORS.DEEP_EMERALD, COLORS.WHITE],
  ];
  legendSteps.forEach(([rng, txt, bg, fg]) => {
    ws.mergeCells(rng);
    const c = ws.getCell(rng.split(':')[0]);
    c.value = txt;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    c.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: fg } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.border = THIN_BORDER;
  });

  const q1 = Math.max(0.1, Number((maxAvg * 0.25).toFixed(2)));
  const q2 = Math.max(0.2, Number((maxAvg * 0.5).toFixed(2)));
  const q3 = Math.max(0.3, Number((maxAvg * 0.75).toFixed(2)));
  ws.addConditionalFormatting({
    ref: 'B33:P39',
    rules: [
      { type: 'cellIs', operator: 'equal', formulae: [0], priority: 1, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: COLORS.GRAY_LIGHT } }, font: { color: { argb: COLORS.MUTED } } } },
      { type: 'cellIs', operator: 'greaterThan', formulae: [q3], priority: 2, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: COLORS.DEEP_EMERALD } }, font: { bold: true, color: { argb: COLORS.WHITE } } } },
      { type: 'cellIs', operator: 'between', formulae: [q2, q3], priority: 3, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FF34D399' } }, font: { bold: true, color: { argb: COLORS.TEXT_PRIMARY } } } },
      { type: 'cellIs', operator: 'between', formulae: [q1, q2], priority: 4, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFA7F3D0' } }, font: { color: { argb: COLORS.TEXT_PRIMARY } } } },
      { type: 'cellIs', operator: 'between', formulae: [0.01, q1], priority: 5, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: COLORS.SOFT_EMERALD } }, font: { color: { argb: COLORS.DEEP_EMERALD } } } },
    ],
  });

  // H. Distribusi Jenis Pesanan (R31:Z40)
  styleCardTitle(ws, 31, 18, 26, 'H. Distribusi Jenis Pesanan');
  const orderTypes = Array.isArray(data?.orderTypes) ? data.orderTypes : [];
  styleSpanHeader(
    ws,
    32,
    [
      { startCol: 18, endCol: 20, label: 'Jenis', align: 'left' },
      { startCol: 21, endCol: 21, label: 'Order', align: 'right' },
      { startCol: 22, endCol: 22, label: '%', align: 'right' },
      { startCol: 23, endCol: 26, label: 'Pendapatan', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    24
  );
  orderTypes.slice(0, 2).forEach((ot, idx) => {
    const r = 33 + idx;
    styleSpanRow(
      ws,
      r,
      [
        { startCol: 18, endCol: 20, value: sanitizeExcelText(ot.label), align: 'left', bold: true, size: 10 },
        { startCol: 21, endCol: 21, value: Number(ot.count ?? 0), align: 'right', numFmt: FMT_INT, size: 10 },
        { startCol: 22, endCol: 22, value: { formula: `IFERROR(U${r}/SUM($U$33:$U$34),0)` }, align: 'right', numFmt: FMT_PCT, size: 10 },
        { startCol: 23, endCol: 26, value: Number(ot.revenue ?? 0), align: 'right', numFmt: FMT_CURRENCY, size: 10, bold: true },
      ],
      { isAlt: idx % 2 === 1, height: 22 }
    );
  });

  applyBoxBorder(ws, 35, 18, 40, 26);
  const otPng = await renderOrderTypeBarChartPng(orderTypes);
  if (otPng) {
    const imgId = wb.addImage({ buffer: otPng, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 17.2, row: 34.2 },
      ext: { width: 325, height: 104 },
      editAs: 'oneCell',
    });
  }

  // ==================== ROW 42+: TABEL PENDUKUNG & DETAIL (A:Z) ====================
  let row = 42;

  // I. Detail Penjualan (A..Z)
  styleCardTitle(ws, row, 1, 26, 'I. Detail Penjualan per Interval');
  row += 1;
  styleSpanHeader(
    ws,
    row,
    [
      { startCol: 1, endCol: 1, label: 'No', align: 'center' },
      { startCol: 2, endCol: 5, label: 'Tanggal / Waktu', align: 'left' },
      { startCol: 6, endCol: 7, label: 'Transaksi', align: 'right' },
      { startCol: 8, endCol: 9, label: 'Pelanggan', align: 'right' },
      { startCol: 10, endCol: 11, label: 'Produk Terjual', align: 'right' },
      { startCol: 12, endCol: 15, label: 'Penjualan Kotor', align: 'right' },
      { startCol: 16, endCol: 18, label: 'Diskon', align: 'right' },
      { startCol: 19, endCol: 22, label: 'Penjualan Bersih', align: 'right' },
      { startCol: 23, endCol: 26, label: 'Rata-rata Transaksi', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    25
  );
  row += 1;
  const iStart = row;
  trend.forEach((t, idx) => {
    const rev = Number(t.revenue ?? 0);
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 1, value: idx + 1, align: 'center', numFmt: FMT_INT },
        { startCol: 2, endCol: 5, value: sanitizeExcelText(t.date || t.label || 'Belum Tersedia'), align: 'left' },
        { startCol: 6, endCol: 7, value: Number(t.orders ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 8, endCol: 9, value: Number(t.customers ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 10, endCol: 11, value: Number(t.productsSold ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 12, endCol: 15, value: rev, align: 'right', numFmt: FMT_CURRENCY },
        { startCol: 16, endCol: 18, value: 0, align: 'right', numFmt: FMT_CURRENCY },
        { startCol: 19, endCol: 22, value: { formula: `L${row}-P${row}` }, align: 'right', numFmt: FMT_CURRENCY },
        { startCol: 23, endCol: 26, value: { formula: `IFERROR(S${row}/F${row},0)` }, align: 'right', numFmt: FMT_CURRENCY },
      ],
      { isAlt: idx % 2 === 1, height: 22 }
    );
    row += 1;
  });
  if (trend.length > 0) {
    const iEnd = row - 1;
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 1, value: '', align: 'center' },
        { startCol: 2, endCol: 5, value: 'GRAND TOTAL', align: 'left', bold: true },
        { startCol: 6, endCol: 7, value: { formula: `SUM(F${iStart}:F${iEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 8, endCol: 9, value: { formula: `SUM(H${iStart}:H${iEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 10, endCol: 11, value: { formula: `SUM(J${iStart}:J${iEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 12, endCol: 15, value: { formula: `SUM(L${iStart}:L${iEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true },
        { startCol: 16, endCol: 18, value: { formula: `SUM(P${iStart}:P${iEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true },
        { startCol: 19, endCol: 22, value: { formula: `SUM(S${iStart}:S${iEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true, color: COLORS.DEEP_EMERALD },
        { startCol: 23, endCol: 26, value: { formula: `IFERROR(S${row}/F${row},0)` }, align: 'right', numFmt: FMT_CURRENCY, bold: true },
      ],
      { bgOverride: COLORS.HIGHLIGHT_EMERALD, borderOverride: TOTAL_BORDER_EMERALD, height: 24 }
    );
    row += 2;
  }

  // J. Detail Penjualan per Kategori (A..Z)
  const catRows = Array.isArray(data?.categoryBreakdown) ? data.categoryBreakdown : [];
  styleCardTitle(ws, row, 1, 26, 'J. Detail Penjualan per Kategori');
  row += 1;
  styleSpanHeader(
    ws,
    row,
    [
      { startCol: 1, endCol: 1, label: 'No', align: 'center' },
      { startCol: 2, endCol: 7, label: 'Nama Kategori', align: 'left' },
      { startCol: 8, endCol: 11, label: 'Jumlah Jenis Menu', align: 'right' },
      { startCol: 12, endCol: 16, label: 'Produk Terjual', align: 'right' },
      { startCol: 17, endCol: 21, label: 'Total Pendapatan', align: 'right' },
      { startCol: 22, endCol: 26, label: 'Kontribusi (%)', align: 'right' },
    ],
    COLORS.DEEP_BLUE,
    25
  );
  row += 1;
  const jStart = row;
  const jTotalRow = jStart + catRows.length;
  catRows.forEach((cItem, idx) => {
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 1, value: idx + 1, align: 'center', numFmt: FMT_INT },
        { startCol: 2, endCol: 7, value: sanitizeExcelText(cItem.category), align: 'left' },
        { startCol: 8, endCol: 11, value: Number(cItem.menuCount ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 12, endCol: 16, value: Number(cItem.qty ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 17, endCol: 21, value: Number(cItem.revenue ?? 0), align: 'right', numFmt: FMT_CURRENCY },
        { startCol: 22, endCol: 26, value: { formula: `IFERROR(Q${row}/$Q$${jTotalRow},0)` }, align: 'right', numFmt: FMT_PCT },
      ],
      { isAlt: idx % 2 === 1, height: 22 }
    );
    row += 1;
  });
  if (catRows.length > 0) {
    const jEnd = row - 1;
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 1, value: '', align: 'center' },
        { startCol: 2, endCol: 7, value: 'TOTAL KATEGORI', align: 'left', bold: true },
        { startCol: 8, endCol: 11, value: { formula: `SUM(H${jStart}:H${jEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 12, endCol: 16, value: { formula: `SUM(L${jStart}:L${jEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 17, endCol: 21, value: { formula: `SUM(Q${jStart}:Q${jEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true, color: COLORS.DEEP_EMERALD },
        { startCol: 22, endCol: 26, value: { formula: `SUM(V${jStart}:V${jEnd})` }, align: 'right', numFmt: FMT_PCT, bold: true },
      ],
      { bgOverride: COLORS.HIGHLIGHT_EMERALD, borderOverride: TOTAL_BORDER_EMERALD, height: 24 }
    );
    row += 2;
  }

  // K. Detail Pembayaran per Interval (A..Z)
  const payDetail = Array.isArray(data?.paymentDetail) ? data.paymentDetail : [];
  styleCardTitle(ws, row, 1, 26, 'K. Detail Pembayaran (Cash & QRIS)');
  row += 1;
  styleSpanHeader(
    ws,
    row,
    [
      { startCol: 1, endCol: 4, label: 'Tanggal / Waktu', align: 'left' },
      { startCol: 5, endCol: 7, label: 'Trx Cash', align: 'right' },
      { startCol: 8, endCol: 11, label: 'Nominal Cash', align: 'right' },
      { startCol: 12, endCol: 14, label: 'Trx QRIS', align: 'right' },
      { startCol: 15, endCol: 19, label: 'Nominal QRIS', align: 'right' },
      { startCol: 20, endCol: 22, label: 'Total Trx', align: 'right' },
      { startCol: 23, endCol: 26, label: 'Total Nominal', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    25
  );
  row += 1;
  const kStart = row;
  payDetail.forEach((pd, idx) => {
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 4, value: sanitizeExcelText(pd.date || pd.label || 'Belum Tersedia'), align: 'left' },
        { startCol: 5, endCol: 7, value: Number(pd.cashCount ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 8, endCol: 11, value: Number(pd.cashAmount ?? 0), align: 'right', numFmt: FMT_CURRENCY },
        { startCol: 12, endCol: 14, value: Number(pd.qrisCount ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 15, endCol: 19, value: Number(pd.qrisAmount ?? 0), align: 'right', numFmt: FMT_CURRENCY },
        { startCol: 20, endCol: 22, value: { formula: `E${row}+L${row}` }, align: 'right', numFmt: FMT_INT },
        { startCol: 23, endCol: 26, value: { formula: `H${row}+O${row}` }, align: 'right', numFmt: FMT_CURRENCY },
      ],
      { isAlt: idx % 2 === 1, height: 22 }
    );
    row += 1;
  });
  if (payDetail.length > 0) {
    const kEnd = row - 1;
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 4, value: 'GRAND TOTAL', align: 'left', bold: true },
        { startCol: 5, endCol: 7, value: { formula: `SUM(E${kStart}:E${kEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 8, endCol: 11, value: { formula: `SUM(H${kStart}:H${kEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true },
        { startCol: 12, endCol: 14, value: { formula: `SUM(L${kStart}:L${kEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 15, endCol: 19, value: { formula: `SUM(O${kStart}:O${kEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true },
        { startCol: 20, endCol: 22, value: { formula: `SUM(T${kStart}:T${kEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 23, endCol: 26, value: { formula: `SUM(W${kStart}:W${kEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true, color: COLORS.DEEP_EMERALD },
      ],
      { bgOverride: COLORS.HIGHLIGHT_EMERALD, borderOverride: TOTAL_BORDER_EMERALD, height: 24 }
    );
    row += 2;
  }

  // L. Detail Keramaian per Jam (A..Z)
  styleCardTitle(ws, row, 1, 26, 'L. Detail Keramaian per Jam');
  row += 1;
  styleSpanHeader(
    ws,
    row,
    [
      { startCol: 1, endCol: 4, label: 'Hari', align: 'left' },
      { startCol: 5, endCol: 8, label: 'Interval Jam', align: 'center' },
      { startCol: 9, endCol: 13, label: 'Jumlah Hari Tercakup', align: 'right' },
      { startCol: 14, endCol: 17, label: 'Total Pesanan', align: 'right' },
      { startCol: 18, endCol: 21, label: 'Rata-rata Pesanan', align: 'right' },
      { startCol: 22, endCol: 26, label: 'Total Pendapatan', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    25
  );
  row += 1;
  const lStart = row;
  normalizedCells.forEach((cItem, idx) => {
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 4, value: cItem.dayName || 'Belum Tersedia', align: 'left' },
        { startCol: 5, endCol: 8, value: cItem.range, align: 'center' },
        { startCol: 9, endCol: 13, value: Number(cItem.occurrences ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 14, endCol: 17, value: Number(cItem.orders ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 18, endCol: 21, value: { formula: `IFERROR(N${row}/I${row},0)` }, align: 'right', numFmt: FMT_DEC },
        { startCol: 22, endCol: 26, value: Number(cItem.revenue ?? 0), align: 'right', numFmt: FMT_CURRENCY },
      ],
      { isAlt: idx % 2 === 1, height: 22 }
    );
    row += 1;
  });
  if (normalizedCells.length > 0) {
    const lEnd = row - 1;
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 4, value: 'TOTAL KERAMAIAN', align: 'left', bold: true },
        { startCol: 5, endCol: 8, value: '', align: 'center' },
        { startCol: 9, endCol: 13, value: { formula: `SUM(I${lStart}:I${lEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 14, endCol: 17, value: { formula: `SUM(N${lStart}:N${lEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 18, endCol: 21, value: { formula: `IFERROR(N${row}/I${row},0)` }, align: 'right', numFmt: FMT_DEC, bold: true },
        { startCol: 22, endCol: 26, value: { formula: `SUM(V${lStart}:V${lEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true, color: COLORS.DEEP_EMERALD },
      ],
      { bgOverride: COLORS.HIGHLIGHT_EMERALD, borderOverride: TOTAL_BORDER_EMERALD, height: 24 }
    );
  }

  ws.pageSetup.printArea = `A1:Z${row}`;
  return wb;
}
