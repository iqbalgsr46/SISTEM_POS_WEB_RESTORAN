import ExcelJS from 'exceljs';
import {
  renderOrderTypeBarChartPng,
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
  SOFT_BLUE: 'FFEFF6FF',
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

const TOTAL_BORDER = {
  top: { style: 'thin', color: { argb: COLORS.EMERALD } },
  bottom: { style: 'double', color: { argb: COLORS.DEEP_EMERALD } },
  left: { style: 'thin', color: { argb: COLORS.BORDER } },
  right: { style: 'thin', color: { argb: COLORS.BORDER } },
};

const FMT_CURRENCY = '"Rp"#,##0';
const FMT_INT = '#,##0';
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

function sanitizeExcelText(val) {
  if (val === null || val === undefined) return '';
  const str = String(val);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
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
  if (s.y === e.y && s.m === e.m && s.d === e.d) return `${s.d} ${months[s.m]} ${s.y}`;
  if (s.y === e.y && s.m === e.m) return `${s.d} – ${e.d} ${months[e.m]} ${e.y}`;
  return `${s.d} ${months[s.m]} ${s.y} – ${e.d} ${months[e.m]} ${e.y}`;
}

export function buildPenjualanFilename(period, ext = 'xlsx') {
  const clean = (s) => String(s || '').replace(/[^0-9]/g, '');
  const s = clean(period?.start) || new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const e = clean(period?.end) || s;
  const prefix = ext === 'xlsx' ? 'Penjualan_MieElonMusk' : 'Laporan_Penjualan_MieElonMusk';
  return `${prefix}_${s}-${e}.${ext}`;
}

function styleCardTitle(ws, row, startCol, endCol, title, colorArgb = COLORS.TEXT_PRIMARY) {
  if (endCol > startCol) ws.mergeCells(row, startCol, row, endCol);
  const c = ws.getCell(row, startCol);
  c.value = title;
  c.font = { name: 'Calibri', size: 12, bold: true, color: { argb: colorArgb } };
  c.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(row).height = 24;
}

function styleSpanHeader(ws, row, segments, bgArgb, height = 26) {
  ws.getRow(row).height = height;
  segments.forEach(({ startCol, endCol, label, align = 'left' }) => {
    if (endCol > startCol) ws.mergeCells(row, startCol, row, endCol);
    for (let c = startCol; c <= endCol; c++) {
      const cell = ws.getCell(row, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.border = THIN_BORDER;
    }
    const head = ws.getCell(row, startCol);
    head.value = label;
    head.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: COLORS.WHITE } };
    head.alignment = { vertical: 'middle', horizontal: align, indent: align === 'left' ? 1 : 0 };
  });
}

function styleSpanRow(ws, row, segments, { isAlt = false, bgOverride = null, borderOverride = null, height = 22 } = {}) {
  ws.getRow(row).height = height;
  const bg = bgOverride || (isAlt ? COLORS.ZEBRA : COLORS.WHITE);
  const border = borderOverride || THIN_BORDER;
  segments.forEach(({ startCol, endCol, value, align = 'left', numFmt = null, bold = false, color = null, size = 10.5 }) => {
    if (endCol > startCol) ws.mergeCells(row, startCol, row, endCol);
    for (let c = startCol; c <= endCol; c++) {
      const cell = ws.getCell(row, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = border;
    }
    const cell = ws.getCell(row, startCol);
    cell.value = value;
    cell.font = { name: 'Calibri', size, bold, color: { argb: color || COLORS.TEXT_PRIMARY } };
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

export async function buildPenjualanWorkbook({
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

  const ws = wb.addWorksheet('02_Penjualan', {
    views: [{ showGridLines: false, state: 'frozen', ySplit: 6 }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.35, right: 0.35, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  ws.columns = Array.from({ length: 26 }, (_, idx) => {
    if (idx === 0) return { width: 10 };
    if (idx === 16) return { width: 2.4 };
    return { width: 6.8 };
  });

  const hasCompare = Boolean(period?.compareLabel && period.compareLabel !== 'Tanpa Perbandingan');
  const orderTypeLabel =
    filters?.orderType === 'DINE_IN' ? 'Dine In' : filters?.orderType === 'TAKEAWAY' ? 'Takeaway' : 'Semua Jenis Pesanan';
  const paymentLabel =
    filters?.paymentMethod === 'CASH' ? 'Cash' : filters?.paymentMethod === 'QRIS' ? 'QRIS' : 'Semua Pembayaran';
  const modeLabel = meta?.isSimulation ? 'Simulasi' : 'Produksi';
  const compareLabel = hasCompare ? period.compareLabel : 'Tanpa Perbandingan';
  const presetLabel = PRESET_LABELS[String(period?.preset || 'MONTH').toUpperCase()] || 'Bulan Ini';
  const periodLabel = formatPeriodRange(period?.start, period?.end);

  // ==================== HEADER (A1:Z6) ====================
  ws.getRow(1).height = 24;
  ws.getRow(2).height = 22;
  ws.getRow(3).height = 20;
  ws.getRow(4).height = 20;
  for (let r = 1; r <= 4; r++) {
    for (let c = 1; c <= 7; c++) ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.DARK_BRAND } };
    for (let c = 8; c <= 18; c++) ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_EMERALD } };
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
    ws.addImage(imgId, { tl: { col: 0.2, row: 0.3 }, ext: { width: 62, height: 62 }, editAs: 'oneCell' });
  }
  ws.getCell('C1').value = 'MIE ELON MUSK';
  ws.getCell('C1').font = { name: 'Calibri', size: 17, bold: true, color: { argb: COLORS.GOLD_BRAND } };
  ws.getCell('C1').alignment = { vertical: 'bottom', horizontal: 'left' };
  ws.getCell('C3').value = 'OMNICHANNEL POS · SALES ANALYTICS';
  ws.getCell('C3').font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: COLORS.WHITE } };
  ws.getCell('C3').alignment = { vertical: 'top', horizontal: 'left' };

  ws.mergeCells('H1:R2');
  ws.mergeCells('H3:R4');
  ws.getCell('H1').value = 'LAPORAN PENJUALAN';
  ws.getCell('H1').font = { name: 'Calibri', size: 22, bold: true, color: { argb: COLORS.DEEP_EMERALD } };
  ws.getCell('H1').alignment = { vertical: 'bottom', horizontal: 'center' };
  ws.getCell('H3').value = `Periode: ${periodLabel}`;
  ws.getCell('H3').font = { name: 'Calibri', size: 12, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
  ws.getCell('H3').alignment = { vertical: 'top', horizontal: 'center' };

  [
    ['S1:Z1', `Mode Data: ${modeLabel}`],
    ['S2:Z2', `Diekspor oleh: ${sanitizeExcelText(exportedBy)}`],
    ['S3:Z3', `Perbandingan: ${sanitizeExcelText(compareLabel)}`],
    ['S4:Z4', `Waktu Export: ${formatWibNow()}`],
  ].forEach(([rng, txt]) => {
    ws.mergeCells(rng);
    const c = ws.getCell(rng.split(':')[0]);
    c.value = txt;
    c.font = { name: 'Calibri', size: 10, color: { argb: COLORS.TEXT_PRIMARY } };
    c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  });

  ws.mergeCells('A5:Z6');
  ws.getRow(5).height = 14;
  ws.getRow(6).height = 14;
  for (let r = 5; r <= 6; r++) {
    for (let c = 1; c <= 26; c++) {
      ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.GRAY_LIGHT } };
      ws.getCell(r, c).border = {
        top: r === 5 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        bottom: r === 6 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
      };
    }
  }
  ws.getCell('A5').value = `Filter Aktif: ${presetLabel} (${periodLabel})  |  ${orderTypeLabel}  |  ${paymentLabel}  |  ${sanitizeExcelText(compareLabel)}`;
  ws.getCell('A5').font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
  ws.getCell('A5').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(7).height = 10;

  // ==================== ROW 8–20: A (KPI) + B (TREN PENJUALAN) + C (JENIS PESANAN) ====================
  const k = data?.kpis || {};
  styleCardTitle(ws, 8, 1, 7, 'A. Ringkasan Keuangan');
  styleSpanHeader(
    ws,
    9,
    hasCompare
      ? [
          { startCol: 1, endCol: 3, label: 'Indikator', align: 'left' },
          { startCol: 4, endCol: 5, label: 'Aktual', align: 'right' },
          { startCol: 6, endCol: 6, label: 'Pembanding', align: 'right' },
          { startCol: 7, endCol: 7, label: '%', align: 'right' },
        ]
      : [
          { startCol: 1, endCol: 4, label: 'Indikator', align: 'left' },
          { startCol: 5, endCol: 7, label: 'Nilai', align: 'right' },
        ],
    COLORS.DEEP_EMERALD,
    26
  );

  [
    { label: 'Pendapatan Kotor', obj: k.grossSales, fmt: FMT_CURRENCY, hl: true },
    { label: 'Pendapatan Bersih', obj: k.netSales, fmt: FMT_CURRENCY, hl: true },
    { label: 'Total Transaksi', obj: k.orders, fmt: FMT_INT, hl: false },
    { label: 'Rata-rata Transaksi', obj: k.aov, fmt: FMT_CURRENCY, hl: false },
    { label: 'Total Diskon', obj: k.discountTotal, fmt: FMT_CURRENCY, hl: false },
  ].forEach((item, idx) => {
    const r = 10 + idx;
    const val = Number(item.obj?.value ?? 0);
    const prev = Number(item.obj?.prev ?? 0);
    const bgOverride = item.hl ? COLORS.HIGHLIGHT_EMERALD : idx % 2 === 1 ? COLORS.SOFT_EMERALD : COLORS.WHITE;
    if (hasCompare) {
      styleSpanRow(
        ws,
        r,
        [
          { startCol: 1, endCol: 3, value: item.label, align: 'left', bold: item.hl },
          { startCol: 4, endCol: 5, value: val, align: 'right', numFmt: item.fmt, bold: true, color: COLORS.DEEP_EMERALD },
          { startCol: 6, endCol: 6, value: prev, align: 'right', numFmt: item.fmt, color: COLORS.MUTED, size: 10 },
          { startCol: 7, endCol: 7, value: { formula: `IFERROR((D${r}-F${r})/F${r},0)` }, align: 'right', numFmt: FMT_PCT, bold: true, size: 10 },
        ],
        { bgOverride, height: 23 }
      );
    } else {
      styleSpanRow(
        ws,
        r,
        [
          { startCol: 1, endCol: 4, value: item.label, align: 'left', bold: item.hl },
          { startCol: 5, endCol: 7, value: val, align: 'right', numFmt: item.fmt, bold: true, color: item.hl ? COLORS.DEEP_EMERALD : COLORS.TEXT_PRIMARY },
        ],
        { bgOverride, height: 23 }
      );
    }
  });

  // B. Tren Penjualan (I8:P20)
  styleCardTitle(ws, 8, 9, 16, 'B. Tren Penjualan');
  applyBoxBorder(ws, 9, 9, 20, 16);
  const trend = Array.isArray(data?.trend) ? data.trend : [];
  const trendPng = await renderTrendAreaChartPng(
    trend.map((t) => ({ ...t, revenue: t.net, compareRevenue: t.compareNet })),
    hasCompare
  );
  if (trendPng) {
    const imgId = wb.addImage({ buffer: trendPng, extension: 'png' });
    ws.addImage(imgId, { tl: { col: 8.05, row: 8.2 }, ext: { width: 390, height: 174 }, editAs: 'oneCell' });
  }

  // C. Distribusi Jenis Pesanan (R8:Z20)
  styleCardTitle(ws, 8, 18, 26, 'C. Distribusi Jenis Pesanan');
  const byOrderType = Array.isArray(data?.byOrderType) ? data.byOrderType : [];
  styleSpanHeader(
    ws,
    9,
    [
      { startCol: 18, endCol: 20, label: 'Jenis', align: 'left' },
      { startCol: 21, endCol: 21, label: 'Trx', align: 'right' },
      { startCol: 22, endCol: 22, label: '%', align: 'right' },
      { startCol: 23, endCol: 26, label: 'Pendapatan', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    24
  );
  byOrderType.slice(0, 2).forEach((ot, idx) => {
    const r = 10 + idx;
    styleSpanRow(
      ws,
      r,
      [
        { startCol: 18, endCol: 20, value: sanitizeExcelText(ot.label), align: 'left', bold: true, size: 10 },
        { startCol: 21, endCol: 21, value: Number(ot.orders ?? 0), align: 'right', numFmt: FMT_INT, size: 10 },
        { startCol: 22, endCol: 22, value: { formula: `IFERROR(W${r}/SUM($W$10:$W$11),0)` }, align: 'right', numFmt: FMT_PCT, size: 10 },
        { startCol: 23, endCol: 26, value: Number(ot.revenue ?? 0), align: 'right', numFmt: FMT_CURRENCY, bold: true, size: 10 },
      ],
      { isAlt: idx % 2 === 1, height: 22 }
    );
  });
  applyBoxBorder(ws, 12, 18, 20, 26);
  const otPng = await renderOrderTypeBarChartPng(byOrderType.map((o) => ({ label: o.label, count: o.orders })));
  if (otPng) {
    const imgId = wb.addImage({ buffer: otPng, extension: 'png' });
    ws.addImage(imgId, { tl: { col: 17.2, row: 11.4 }, ext: { width: 325, height: 104 }, editAs: 'oneCell' });
  }

  ws.getRow(21).height = 10;

  // ==================== ROW 22–29: D (KATEGORI) + E (TARGET) + F (PER HARI) ====================
  const byCategory = Array.isArray(data?.byCategory) ? data.byCategory : [];
  styleCardTitle(ws, 22, 1, 7, 'D. Penjualan per Kategori');
  styleSpanHeader(
    ws,
    23,
    [
      { startCol: 1, endCol: 3, label: 'Kategori', align: 'left' },
      { startCol: 4, endCol: 4, label: 'Qty', align: 'right' },
      { startCol: 5, endCol: 5, label: '%', align: 'right' },
      { startCol: 6, endCol: 7, label: 'Pendapatan', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    24
  );
  const catCount = Math.max(1, Math.min(5, byCategory.length));
  for (let i = 0; i < catCount; i++) {
    const c = byCategory[i];
    const r = 24 + i;
    styleSpanRow(
      ws,
      r,
      [
        { startCol: 1, endCol: 3, value: c ? sanitizeExcelText(c.category) : 'Belum Tersedia', align: 'left', size: 10 },
        { startCol: 4, endCol: 4, value: c ? Number(c.qty ?? 0) : 0, align: 'right', numFmt: FMT_INT, size: 10 },
        { startCol: 5, endCol: 5, value: c ? Number(c.pct ?? 0) / 100 : 0, align: 'right', numFmt: FMT_PCT, size: 10 },
        { startCol: 6, endCol: 7, value: c ? Number(c.revenue ?? 0) : 0, align: 'right', numFmt: FMT_CURRENCY, bold: true, size: 10 },
      ],
      { isAlt: i % 2 === 1, height: 22 }
    );
  }
  if (byCategory.length > 0) {
    ws.addConditionalFormatting({
      ref: `D24:D${23 + catCount}`,
      rules: [{ type: 'dataBar', cfvo: [{ type: 'min' }, { type: 'max' }], color: { argb: COLORS.EMERALD }, showValue: true }],
    });
  }

  // E. Analisis Pencapaian Target (I22:P29)
  const tp = data?.targetPerformance || {};
  styleCardTitle(ws, 22, 9, 16, 'E. Pencapaian Target', COLORS.DEEP_BLUE);
  styleSpanHeader(
    ws,
    23,
    [
      { startCol: 9, endCol: 12, label: 'Indikator Target', align: 'left' },
      { startCol: 13, endCol: 16, label: 'Nilai / Status', align: 'right' },
    ],
    COLORS.DEEP_BLUE,
    24
  );
  const tpRows = tp.configured
    ? [
        ['Target Penjualan', Number(tp.periodTarget ?? 0), FMT_CURRENCY],
        ['Pendapatan Bersih', Number(tp.actualNet ?? 0), FMT_CURRENCY],
        ['Pencapaian (%)', Number(tp.achievementPct ?? 0) / 100, FMT_PCT],
        [tp.surplus > 0 ? 'Kelebihan Target' : 'Kekurangan Target', tp.surplus > 0 ? Number(tp.surplus) : Number(tp.shortfall ?? 0), FMT_CURRENCY],
        ['Status', tp.status, null],
      ]
    : [
        ['Status', tp.status || 'Target Belum Ditetapkan', null],
        ['Pendapatan Bersih', Number(tp.actualNet ?? 0), FMT_CURRENCY],
      ];
  tpRows.forEach(([lbl, val, fmt], idx) => {
    styleSpanRow(
      ws,
      24 + idx,
      [
        { startCol: 9, endCol: 12, value: lbl, align: 'left', size: 10 },
        { startCol: 13, endCol: 16, value: val, align: 'right', numFmt: fmt, bold: true, size: 10 },
      ],
      { isAlt: idx % 2 === 1, height: 22 }
    );
  });

  // F. Penjualan per Hari (R22:Z30)
  const byDay = Array.isArray(data?.byDay) ? data.byDay : [];
  styleCardTitle(ws, 22, 18, 26, 'F. Penjualan per Hari', COLORS.ROYAL_BLUE);
  styleSpanHeader(
    ws,
    23,
    [
      { startCol: 18, endCol: 20, label: 'Hari', align: 'left' },
      { startCol: 21, endCol: 22, label: 'Trx', align: 'right' },
      { startCol: 23, endCol: 26, label: 'Pendapatan', align: 'right' },
    ],
    COLORS.ROYAL_BLUE,
    24
  );
  byDay.forEach((d, idx) => {
    styleSpanRow(
      ws,
      24 + idx,
      [
        { startCol: 18, endCol: 20, value: d.day, align: 'left', size: 9.5, bold: d.inPeriod },
        { startCol: 21, endCol: 22, value: d.inPeriod ? Number(d.orders ?? 0) : 'Di luar periode', align: 'right', numFmt: d.inPeriod ? FMT_INT : null, size: 9.5 },
        { startCol: 23, endCol: 26, value: d.inPeriod ? Number(d.revenue ?? 0) : 0, align: 'right', numFmt: FMT_CURRENCY, size: 9.5, bold: d.inPeriod },
      ],
      { isAlt: idx % 2 === 1, height: 20 }
    );
  });

  // ==================== ROW 32+: G (PER JAM) & H (RINCIAN PENJUALAN) ====================
  let row = 32;
  const byHour = Array.isArray(data?.byHour) ? data.byHour : [];
  styleCardTitle(ws, row, 1, 26, 'G. Penjualan per Jam Operasional (09:00–23:00 WIB)');
  row += 1;
  styleSpanHeader(
    ws,
    row,
    [
      { startCol: 1, endCol: 5, label: 'Interval Jam (WIB)', align: 'left' },
      { startCol: 6, endCol: 10, label: 'Status Operasional', align: 'center' },
      { startCol: 11, endCol: 16, label: 'Jumlah Transaksi', align: 'right' },
      { startCol: 17, endCol: 26, label: 'Pendapatan', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    24
  );
  row += 1;
  const gStart = row;
  byHour.forEach((h, idx) => {
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 5, value: h.interval, align: 'left' },
        { startCol: 6, endCol: 10, value: h.isOperational ? 'Jam Operasional' : 'Luar Operasional', align: 'center', size: 10 },
        { startCol: 11, endCol: 16, value: Number(h.orders ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 17, endCol: 26, value: Number(h.revenue ?? 0), align: 'right', numFmt: FMT_CURRENCY, bold: true },
      ],
      { isAlt: idx % 2 === 1, height: 21 }
    );
    row += 1;
  });
  if (byHour.length > 0) {
    const gEnd = row - 1;
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 10, value: 'TOTAL PER JAM', align: 'left', bold: true },
        { startCol: 11, endCol: 16, value: { formula: `SUM(K${gStart}:K${gEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 17, endCol: 26, value: { formula: `SUM(Q${gStart}:Q${gEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true, color: COLORS.DEEP_EMERALD },
      ],
      { bgOverride: COLORS.HIGHLIGHT_EMERALD, borderOverride: TOTAL_BORDER, height: 23 }
    );
    row += 2;
  }

  // H. Tabel Rincian Penjualan
  styleCardTitle(ws, row, 1, 26, 'H. Rincian Penjualan per Interval');
  row += 1;
  styleSpanHeader(
    ws,
    row,
    [
      { startCol: 1, endCol: 1, label: 'No', align: 'center' },
      { startCol: 2, endCol: 5, label: 'Tanggal / Interval', align: 'left' },
      { startCol: 6, endCol: 7, label: 'Trx', align: 'right' },
      { startCol: 8, endCol: 9, label: 'Pelanggan', align: 'right' },
      { startCol: 10, endCol: 11, label: 'Produk', align: 'right' },
      { startCol: 12, endCol: 15, label: 'Pendapatan Kotor', align: 'right' },
      { startCol: 16, endCol: 18, label: 'Diskon', align: 'right' },
      { startCol: 19, endCol: 22, label: 'Pendapatan Bersih', align: 'right' },
      { startCol: 23, endCol: 26, label: 'Rata-rata', align: 'right' },
    ],
    COLORS.DEEP_EMERALD,
    25
  );
  row += 1;
  const hStart = row;
  trend.forEach((t, idx) => {
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 1, value: idx + 1, align: 'center', numFmt: FMT_INT },
        { startCol: 2, endCol: 5, value: sanitizeExcelText(t.date || t.label), align: 'left' },
        { startCol: 6, endCol: 7, value: Number(t.orders ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 8, endCol: 9, value: Number(t.customers ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 10, endCol: 11, value: Number(t.productsSold ?? 0), align: 'right', numFmt: FMT_INT },
        { startCol: 12, endCol: 15, value: Number(t.gross ?? 0), align: 'right', numFmt: FMT_CURRENCY },
        { startCol: 16, endCol: 18, value: Number(t.discount ?? 0), align: 'right', numFmt: FMT_CURRENCY },
        { startCol: 19, endCol: 22, value: { formula: `L${row}-P${row}` }, align: 'right', numFmt: FMT_CURRENCY, bold: true },
        { startCol: 23, endCol: 26, value: { formula: `IFERROR(S${row}/F${row},0)` }, align: 'right', numFmt: FMT_CURRENCY },
      ],
      { isAlt: idx % 2 === 1, height: 22 }
    );
    row += 1;
  });
  if (trend.length > 0) {
    const hEnd = row - 1;
    styleSpanRow(
      ws,
      row,
      [
        { startCol: 1, endCol: 1, value: '', align: 'center' },
        { startCol: 2, endCol: 5, value: 'GRAND TOTAL', align: 'left', bold: true },
        { startCol: 6, endCol: 7, value: { formula: `SUM(F${hStart}:F${hEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 8, endCol: 9, value: { formula: `SUM(H${hStart}:H${hEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 10, endCol: 11, value: { formula: `SUM(J${hStart}:J${hEnd})` }, align: 'right', numFmt: FMT_INT, bold: true },
        { startCol: 12, endCol: 15, value: { formula: `SUM(L${hStart}:L${hEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true },
        { startCol: 16, endCol: 18, value: { formula: `SUM(P${hStart}:P${hEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true },
        { startCol: 19, endCol: 22, value: { formula: `SUM(S${hStart}:S${hEnd})` }, align: 'right', numFmt: FMT_CURRENCY, bold: true, color: COLORS.DEEP_EMERALD },
        { startCol: 23, endCol: 26, value: { formula: `IFERROR(S${row}/F${row},0)` }, align: 'right', numFmt: FMT_CURRENCY, bold: true },
      ],
      { bgOverride: COLORS.HIGHLIGHT_EMERALD, borderOverride: TOTAL_BORDER, height: 24 }
    );
  }
  ws.pageSetup.printArea = `A1:Z${row}`;

  // ==================== WORKSHEET 2: Detail_Transaksi ====================
  const wsTx = wb.addWorksheet('Detail_Transaksi', {
    views: [{ showGridLines: true, state: 'frozen', ySplit: 2 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  wsTx.columns = [
    { width: 6 },
    { width: 20 },
    { width: 18 },
    { width: 14 },
    { width: 14 },
    { width: 18 },
    { width: 12 },
    { width: 18 },
    { width: 14 },
    { width: 18 },
    { width: 14 },
  ];

  wsTx.mergeCells('A1:K1');
  const txTitle = wsTx.getCell('A1');
  txTitle.value = `DETAIL TRANSAKSI PENJUALAN  |  ${periodLabel}  |  ${modeLabel}`;
  txTitle.font = { name: 'Calibri', size: 13, bold: true, color: { argb: COLORS.GOLD_BRAND } };
  txTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.DARK_BRAND } };
  txTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsTx.getRow(1).height = 26;

  const txHeaders = [
    'No', 'No. Transaksi', 'Tanggal & Waktu (WIB)', 'Jenis Pesanan', 'Metode Pembayaran',
    'Kasir', 'Jumlah Produk', 'Pendapatan Kotor', 'Diskon', 'Pendapatan Bersih', 'Status Pembayaran',
  ];
  wsTx.getRow(2).height = 24;
  txHeaders.forEach((lbl, idx) => {
    const c = wsTx.getCell(2, idx + 1);
    c.value = lbl;
    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.WHITE } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.DEEP_EMERALD } };
    c.alignment = { vertical: 'middle', horizontal: idx >= 6 && idx <= 9 ? 'right' : 'left' };
    c.border = THIN_BORDER;
  });

  const txs = Array.isArray(data?.transactions) ? data.transactions : [];
  txs.forEach((tx, idx) => {
    const r = 3 + idx;
    wsTx.getRow(r).height = 20;
    const vals = [
      idx + 1,
      sanitizeExcelText(tx.orderNumber),
      sanitizeExcelText(tx.dateTime),
      sanitizeExcelText(tx.orderType),
      sanitizeExcelText(tx.paymentMethod),
      sanitizeExcelText(tx.cashier),
      Number(tx.itemCount ?? 0),
      Number(tx.gross ?? 0),
      Number(tx.discount ?? 0),
      { formula: `H${r}-I${r}` },
      sanitizeExcelText(tx.paymentStatus || 'Berhasil'),
    ];
    vals.forEach((v, cIdx) => {
      const c = wsTx.getCell(r, cIdx + 1);
      c.value = v;
      c.font = { name: 'Calibri', size: 10, color: { argb: COLORS.TEXT_PRIMARY } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 1 ? COLORS.ZEBRA : COLORS.WHITE } };
      c.alignment = { vertical: 'middle', horizontal: cIdx >= 6 && cIdx <= 9 ? 'right' : cIdx === 0 ? 'center' : 'left' };
      if (cIdx === 6 || cIdx === 0) c.numFmt = FMT_INT;
      if (cIdx >= 7 && cIdx <= 9) c.numFmt = FMT_CURRENCY;
      c.border = THIN_BORDER;
    });
  });

  if (txs.length > 0) {
    const lastTxRow = 2 + txs.length;
    const totRow = lastTxRow + 1;
    wsTx.autoFilter = { from: { row: 2, column: 1 }, to: { row: lastTxRow, column: 11 } };
    wsTx.getRow(totRow).height = 23;
    const totVals = [
      '', 'GRAND TOTAL', '', '', '', '',
      { formula: `SUM(G3:G${lastTxRow})` },
      { formula: `SUM(H3:H${lastTxRow})` },
      { formula: `SUM(I3:I${lastTxRow})` },
      { formula: `SUM(J3:J${lastTxRow})` },
      '',
    ];
    totVals.forEach((v, cIdx) => {
      const c = wsTx.getCell(totRow, cIdx + 1);
      c.value = v;
      c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.DEEP_EMERALD } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.HIGHLIGHT_EMERALD } };
      c.alignment = { vertical: 'middle', horizontal: cIdx >= 6 && cIdx <= 9 ? 'right' : 'left' };
      if (cIdx === 6) c.numFmt = FMT_INT;
      if (cIdx >= 7 && cIdx <= 9) c.numFmt = FMT_CURRENCY;
      c.border = TOTAL_BORDER;
    });
  }

  return wb;
}
