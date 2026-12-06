import ExcelJS from 'exceljs';
import {
  renderDashboardHourlyBarPng,
  renderDashboardHourlyMultiPng,
  renderDashboardTargetDonutPng,
  renderDashboardTopMenusBarPng,
  renderOrderTypeBarChartPng,
  renderPaymentDoughnutChartPng,
} from './excel-chart-renderer.js';
import {
  buildDashboardFilename,
  formatPeriodRange,
  formatWibNow,
  formatWibTimeShort,
  loadLogoJpegBytes,
  sanitizeCsvText,
  sanitizeExcelText,
  triggerDownload,
} from './report-formatters.js';

const COLORS = {
  DARK_BRAND: 'FF101318',
  GOLD_BRAND: 'FFFFC400',
  NAVY_SECTION: 'FF1E3A5F',
  SOFT_BLUE_HDR: 'FFDBEAFE',
  SOFT_GOLD_TOTAL: 'FFFEF3C7',
  DEEP_EMERALD: 'FF047857',
  EMERALD: 'FF10B981',
  SOFT_EMERALD: 'FFECFDF5',
  ROYAL_BLUE: 'FF1D4ED8',
  SOFT_BLUE: 'FFEFF6FF',
  DEEP_RED: 'FFB91C1C',
  SOFT_RED: 'FFFEE2E2',
  AMBER_DARK: 'FFB45309',
  SOFT_AMBER: 'FFFEF3C7',
  VIOLET_DARK: 'FF6D28D9',
  SOFT_VIOLET: 'FFF5F3FF',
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
  top: { style: 'thin', color: { argb: COLORS.AMBER_DARK } },
  bottom: { style: 'double', color: { argb: COLORS.DARK_BRAND } },
  left: { style: 'thin', color: { argb: COLORS.BORDER } },
  right: { style: 'thin', color: { argb: COLORS.BORDER } },
};

const FMT_CURRENCY = '"Rp"#,##0';
const FMT_INT = '#,##0';
const FMT_PCT = '0.0%';

function styleBanner(ws, colCount, wb, logoBuffer, { reportDate, isSimulation, exportedBy, snapshotTime }) {
  for (let r = 1; r <= 3; r++) {
    ws.getRow(r).height = r === 1 ? 26 : 19;
    for (let c = 1; c <= colCount; c++) {
      ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.DARK_BRAND } };
    }
  }
  ws.mergeCells(1, 2, 1, colCount);
  ws.getCell(1, 2).value = 'MIE ELON MUSK — OMNICHANNEL POS';
  ws.getCell(1, 2).font = { name: 'Calibri', size: 15, bold: true, color: { argb: COLORS.GOLD_BRAND } };
  ws.getCell(1, 2).alignment = { vertical: 'middle', horizontal: 'left' };

  ws.mergeCells(2, 2, 2, colCount);
  ws.getCell(2, 2).value = isSimulation
    ? 'LAPORAN DASHBOARD OPERASIONAL & ANALITIK [MODE SIMULASI]'
    : 'LAPORAN DASHBOARD OPERASIONAL & ANALITIK';
  ws.getCell(2, 2).font = { name: 'Calibri', size: 12, bold: true, color: { argb: COLORS.WHITE } };
  ws.getCell(2, 2).alignment = { vertical: 'middle', horizontal: 'left' };

  ws.mergeCells(3, 2, 3, colCount);
  ws.getCell(3, 2).value = `Tanggal: ${formatPeriodRange(reportDate, reportDate)} | Mode: ${isSimulation ? 'Simulasi' : 'Produksi'} | Snapshot Real-Time: ${snapshotTime} | Diekspor: ${exportedBy}`;
  ws.getCell(3, 2).font = { name: 'Calibri', size: 9.5, color: { argb: 'FFCBD5E1' } };
  ws.getCell(3, 2).alignment = { vertical: 'middle', horizontal: 'left' };

  if (logoBuffer) {
    const logoId = wb.addImage({ buffer: logoBuffer, extension: 'png' });
    ws.addImage(logoId, { tl: { col: 0.15, row: 0.15 }, ext: { width: 52, height: 52 } });
  }

  ws.getRow(4).height = 20;
  ws.mergeCells(4, 1, 4, colCount);
  const fCell = ws.getCell(4, 1);
  fCell.value = `Periode: Hari Ini (${reportDate}) • Zona Waktu: Asia/Jakarta (WIB) • Waktu Export: ${formatWibNow()}`;
  fCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
  fCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_BLUE_HDR } };
  fCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  for (let c = 1; c <= colCount; c++) {
    ws.getCell(4, c).border = { bottom: { style: 'medium', color: { argb: COLORS.GOLD_BRAND } } };
  }
}

function drawExecSectionHeader(ws, rowIdx, colCount, title) {
  ws.getRow(rowIdx).height = 24;
  ws.mergeCells(rowIdx, 1, rowIdx, colCount);
  const cell = ws.getCell(rowIdx, 1);
  cell.value = title;
  cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.WHITE } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.NAVY_SECTION } };
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  for (let c = 1; c <= colCount; c++) {
    ws.getCell(rowIdx, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.NAVY_SECTION } };
  }
}

function drawExecKpiCard(ws, { startCol, endCol, startRow, title, value, numFmt, subtitle, bgArgb, accentArgb, valueColorArgb }) {
  ws.getRow(startRow).height = 22;
  ws.mergeCells(startRow, startCol, startRow, endCol);
  const tCell = ws.getCell(startRow, startCol);
  tCell.value = title;
  tCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
  tCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  ws.getRow(startRow + 1).height = 18;
  ws.getRow(startRow + 2).height = 18;
  ws.getRow(startRow + 3).height = 14;
  ws.mergeCells(startRow + 1, startCol, startRow + 3, endCol);
  const vCell = ws.getCell(startRow + 1, startCol);
  vCell.value = value;
  if (numFmt) vCell.numFmt = numFmt;
  vCell.font = { name: 'Calibri', size: 24, bold: true, color: { argb: valueColorArgb } };
  vCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  ws.getRow(startRow + 4).height = 18;
  ws.mergeCells(startRow + 4, startCol, startRow + 4, endCol);
  const sCell = ws.getCell(startRow + 4, startCol);
  sCell.value = subtitle;
  sCell.font = { name: 'Calibri', size: 9, color: { argb: COLORS.MUTED } };
  sCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  for (let r = startRow; r <= startRow + 4; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.border = {
        top: r === startRow ? { style: 'thick', color: { argb: accentArgb } } : undefined,
        bottom: r === startRow + 4 ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        left: c === startCol ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
        right: c === endCol ? { style: 'thin', color: { argb: COLORS.BORDER } } : undefined,
      };
    }
  }
}

function styleExecTableHeader(ws, rowIdx, headers, startCol = 1) {
  const row = ws.getRow(rowIdx);
  row.height = 23;
  headers.forEach((h, idx) => {
    const cell = row.getCell(startCol + idx);
    cell.value = h.label;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_BLUE_HDR } };
    cell.alignment = { vertical: 'middle', horizontal: h.align || 'left', wrapText: true };
    cell.border = THIN_BORDER;
  });
}

function styleExecTotalRow(ws, rowIdx, startCol, endCol) {
  ws.getRow(rowIdx).height = 22;
  for (let c = startCol; c <= endCol; c++) {
    const cell = ws.getCell(rowIdx, c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.DARK_BRAND } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_GOLD_TOTAL } };
    cell.border = TOTAL_BORDER;
  }
}

function addFooterRow(ws, rowIdx, colCount) {
  ws.getRow(rowIdx).height = 18;
  ws.mergeCells(rowIdx, 1, rowIdx, colCount);
  const c = ws.getCell(rowIdx, 1);
  c.value = `Mie Elon Musk Omnichannel POS • Executive Dashboard Report • Dicetak ${formatWibNow()}`;
  c.font = { name: 'Calibri', size: 8.5, italic: true, color: { argb: COLORS.MUTED } };
  c.alignment = { vertical: 'middle', horizontal: 'right' };
}

function normalizeSnapshot({ report = {}, tables = [], mode = 'production', snapshotTime = formatWibTimeShort() }) {
  const isSimulation = mode === 'simulation' || report?.meta?.mode === 'simulation';
  const reportDate = report?.period?.start || new Date().toISOString().slice(0, 10);
  const summary = report?.summary || {};
  const tableSummary = summary?.tables || { totalActive: 0, available: 0, occupied: 0, occupancyPct: 0 };
  const salesChart = report?.salesChart || { points: [] };
  const points = Array.isArray(salesChart.points) ? salesChart.points : [];
  const dineVsTake = report?.dineInVsTakeaway || { dineIn: {}, takeaway: {} };
  const paymentMethods = report?.paymentMethods || { totalAmount: 0, totalCount: 0, items: [] };
  const salesTarget = report?.salesTarget || { configured: false, realization: 0, percentage: 0, difference: 0 };
  const liveOrders = report?.liveOrders || {};
  const servicePerf = report?.servicePerformance || {};
  const operational = report?.operational || {};
  const topMenus = Array.isArray(report?.topMenus?.items) ? report.topMenus.items.slice(0, 5) : [];

  return {
    isSimulation,
    reportDate,
    snapshotTime,
    summary,
    tableSummary,
    points,
    dineVsTake,
    paymentMethods,
    salesTarget,
    liveOrders,
    servicePerf,
    operational,
    topMenus,
    tables: Array.isArray(tables) ? tables : [],
  };
}

/* ============================================================================
 * 1. EXECUTIVE EXCEL WORKBOOK (5 WORKSHEETS)
 * ============================================================================ */
export async function buildDashboardWorkbook({
  report = {},
  tables = [],
  mode = 'production',
  exportedBy = 'Administrator POS',
  logoBuffer = null,
  snapshotTime = formatWibTimeShort(),
}) {
  const snap = normalizeSnapshot({ report, tables, mode, snapshotTime });
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Mie Elon Musk Omnichannel POS';
  wb.created = new Date();

  const bannerMeta = {
    reportDate: snap.reportDate,
    isSimulation: snap.isSimulation,
    exportedBy,
    snapshotTime: snap.snapshotTime,
  };

  /* ---- SHEET 1: 01_Ringkasan (A:P Executive Layout) ---- */
  const ws1 = wb.addWorksheet('01_Ringkasan', {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws1.columns = Array.from({ length: 16 }, () => ({ width: 10.5 }));
  styleBanner(ws1, 16, wb, logoBuffer, bannerMeta);

  drawExecSectionHeader(ws1, 6, 16, 'RINGKASAN KINERJA HARIAN');
  ws1.getRow(7).height = 8;

  drawExecKpiCard(ws1, {
    startCol: 1, endCol: 4, startRow: 8,
    title: 'Pendapatan Hari Ini',
    value: Number(snap.summary.revenue || 0),
    numFmt: FMT_CURRENCY,
    subtitle: 'Penjualan lunas valid (WIB)',
    bgArgb: COLORS.SOFT_EMERALD,
    accentArgb: COLORS.EMERALD,
    valueColorArgb: COLORS.DEEP_EMERALD,
  });
  drawExecKpiCard(ws1, {
    startCol: 5, endCol: 8, startRow: 8,
    title: 'Total Order',
    value: Number(snap.summary.ordersCount || 0),
    numFmt: FMT_INT,
    subtitle: 'Transaksi valid hari ini',
    bgArgb: COLORS.SOFT_BLUE,
    accentArgb: COLORS.ROYAL_BLUE,
    valueColorArgb: COLORS.ROYAL_BLUE,
  });
  drawExecKpiCard(ws1, {
    startCol: 9, endCol: 12, startRow: 8,
    title: 'Ketersediaan Meja (Real-Time)',
    value: `${snap.tableSummary.available || 0} / ${snap.tableSummary.totalActive || 0}`,
    numFmt: null,
    subtitle: `Okupansi ${snap.tableSummary.occupancyPct || 0}% • ${snap.snapshotTime}`,
    bgArgb: COLORS.SOFT_AMBER,
    accentArgb: COLORS.AMBER_DARK,
    valueColorArgb: COLORS.AMBER_DARK,
  });
  drawExecKpiCard(ws1, {
    startCol: 13, endCol: 16, startRow: 8,
    title: 'Jumlah Pelanggan',
    value: Number(snap.summary.customers || 0),
    numFmt: FMT_INT,
    subtitle: 'Total tamu tercatat hari ini',
    bgArgb: COLORS.SOFT_VIOLET,
    accentArgb: COLORS.VIOLET_DARK,
    valueColorArgb: COLORS.VIOLET_DARK,
  });

  ws1.getRow(13).height = 10;
  drawExecSectionHeader(ws1, 14, 16, 'PENJUALAN DAN PENCAPAIAN TARGET');
  ws1.getRow(15).height = 8;

  for (let r = 16; r <= 32; r++) ws1.getRow(r).height = 17;
  const [hourlyPng, targetDonutPng] = await Promise.all([
    renderDashboardHourlyBarPng(snap.points),
    renderDashboardTargetDonutPng(snap.salesTarget.percentage || 0, Boolean(snap.salesTarget.configured)),
  ]);

  if (hourlyPng) {
    const imgId = wb.addImage({ buffer: hourlyPng, extension: 'png' });
    ws1.addImage(imgId, { tl: { col: 0.1, row: 15.1 }, ext: { width: 690, height: 280 } });
  }
  if (targetDonutPng) {
    const imgId = wb.addImage({ buffer: targetDonutPng, extension: 'png' });
    ws1.addImage(imgId, { tl: { col: 10.2, row: 15.1 }, ext: { width: 340, height: 185 } });
  }

  const tgtConfigured = Boolean(snap.salesTarget.configured);
  const tgtPct = Number(snap.salesTarget.percentage || 0);
  const tgtReached = tgtPct >= 100;

  ws1.mergeCells(27, 11, 27, 16);
  ws1.getCell(27, 11).value = tgtConfigured ? `${tgtPct.toFixed(1)}%` : 'Belum Diatur';
  ws1.getCell(27, 11).font = {
    name: 'Calibri',
    size: 22,
    bold: true,
    color: { argb: !tgtConfigured ? COLORS.MUTED : tgtReached ? COLORS.DEEP_EMERALD : COLORS.AMBER_DARK },
  };
  ws1.getCell(27, 11).alignment = { horizontal: 'center', vertical: 'middle' };

  const targetMiniRows = [
    ['Target Harian', tgtConfigured ? Number(snap.salesTarget.periodTarget || 0) : 0, FMT_CURRENCY],
    ['Realisasi', Number(snap.salesTarget.realization || 0), FMT_CURRENCY],
    ['Selisih Target', tgtConfigured ? Number(snap.salesTarget.difference || 0) : 0, FMT_CURRENCY],
    ['Progress Bar', tgtConfigured ? Math.min(1, Math.max(0, tgtPct / 100)) : 0, FMT_PCT],
  ];
  targetMiniRows.forEach((tr, idx) => {
    const r = 28 + idx;
    ws1.mergeCells(r, 11, r, 13);
    ws1.mergeCells(r, 14, r, 16);
    ws1.getCell(r, 11).value = tr[0];
    ws1.getCell(r, 11).font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
    ws1.getCell(r, 14).value = tr[1];
    ws1.getCell(r, 14).numFmt = tr[2];
    ws1.getCell(r, 14).font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
    ws1.getCell(r, 14).alignment = { horizontal: 'right', vertical: 'middle' };
    for (let c = 11; c <= 16; c++) {
      ws1.getCell(r, c).border = THIN_BORDER;
      ws1.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
    }
  });
  ws1.addConditionalFormatting({
    ref: 'N31:P31',
    rules: [{
      type: 'dataBar',
      cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }],
      color: { argb: tgtReached ? COLORS.EMERALD : COLORS.AMBER_DARK },
      showValue: true,
    }],
  });

  ws1.getRow(33).height = 10;
  drawExecSectionHeader(ws1, 34, 16, 'RINGKASAN OPERASIONAL');
  ws1.getRow(35).height = 8;

  styleExecTableHeader(ws1, 36, [
    { label: 'Aspek Snapshot (Real-Time)', align: 'left' },
    { label: 'Rincian / Status', align: 'left' },
    { label: 'Jumlah', align: 'right' },
    { label: 'Keterangan', align: 'left' },
  ]);
  ws1.mergeCells(36, 1, 36, 4);
  ws1.mergeCells(36, 5, 36, 9);
  ws1.mergeCells(36, 10, 36, 11);
  ws1.mergeCells(36, 12, 36, 16);

  const opSummaryRows = [
    ['Meja Tersedia', 'Siap ditempati tamu', Number(snap.tableSummary.available || 0), `Dari ${snap.tableSummary.totalActive || 0} meja aktif (${snap.snapshotTime})`],
    ['Meja Terisi', 'Sedang melayani pelanggan', Number(snap.tableSummary.occupied || 0), `Okupansi ${snap.tableSummary.occupancyPct || 0}%`],
    ['Live Order: Dapur (COOKING)', 'Pesanan sedang dimasak', Number(snap.liveOrders.kitchen?.count || 0), 'Antrean aktif dapur'],
    ['Live Order: Siap Saji (READY)', 'Pesanan siap diantar / diambil', Number(snap.liveOrders.ready?.count || 0), 'Menunggu pengantaran'],
    ['Live Order: Selesai Hari Ini', 'Pesanan selesai dilayani', Number(snap.liveOrders.completedToday?.count || 0), 'Status COMPLETED'],
    ['Jam Puncak & Pembatalan', snap.operational.peakHour ? `Puncak: ${snap.operational.peakHour.range || snap.operational.peakHour.hour} (${snap.operational.peakHour.orderCount ?? snap.operational.peakHour.orders ?? 0} order)` : 'Belum ada jam puncak', Number(snap.operational.cancelledOrders?.count || 0), `Batal hari ini | Menu habis: ${snap.operational.unavailableMenus?.count || 0}`],
  ];
  opSummaryRows.forEach((or, idx) => {
    const r = 37 + idx;
    ws1.getRow(r).height = 20;
    ws1.mergeCells(r, 1, r, 4);
    ws1.mergeCells(r, 5, r, 9);
    ws1.mergeCells(r, 10, r, 11);
    ws1.mergeCells(r, 12, r, 16);
    ws1.getCell(r, 1).value = or[0]; ws1.getCell(r, 1).font = { bold: true };
    ws1.getCell(r, 5).value = or[1];
    ws1.getCell(r, 10).value = or[2]; ws1.getCell(r, 10).numFmt = FMT_INT; ws1.getCell(r, 10).alignment = { horizontal: 'right', vertical: 'middle' };
    ws1.getCell(r, 12).value = or[3]; ws1.getCell(r, 12).font = { color: { argb: COLORS.MUTED } };
    for (let c = 1; c <= 16; c++) {
      ws1.getCell(r, c).border = THIN_BORDER;
      ws1.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
    }
  });
  addFooterRow(ws1, 44, 16);
  ws1.pageSetup.printArea = 'A1:P44';

  /* ---- SHEET 2: 02_Penjualan ---- */
  const ws2 = wb.addWorksheet('02_Penjualan', {
    views: [{ showGridLines: false, state: 'frozen', ySplit: 7 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws2.columns = [
    { width: 8 }, { width: 18 }, { width: 20 }, { width: 16 }, { width: 18 }, { width: 18 }, { width: 20 },
  ];
  styleBanner(ws2, 7, wb, logoBuffer, bannerMeta);
  drawExecSectionHeader(ws2, 6, 7, 'RINCIAN PENJUALAN PER JAM (WIB)');
  styleExecTableHeader(ws2, 7, [
    { label: 'No', align: 'center' },
    { label: 'Jam Operasional', align: 'center' },
    { label: 'Pendapatan per Jam', align: 'right' },
    { label: 'Jumlah Order', align: 'right' },
    { label: 'Produk Terjual', align: 'right' },
    { label: 'Rata-rata / Order', align: 'right' },
    { label: 'Status Jam', align: 'left' },
  ]);
  ws2.autoFilter = { from: 'A7', to: 'G7' };

  snap.points.forEach((p, idx) => {
    const r = 8 + idx;
    const row = ws2.getRow(r);
    row.height = 19;
    const rev = Number(p.revenue || 0);
    const ord = Number(p.orders || 0);
    row.values = [
      idx + 1,
      p.label,
      rev,
      ord,
      Number(p.items || 0),
      { formula: `IF(D${r}>0,C${r}/D${r},0)`, result: ord > 0 ? Math.round(rev / ord) : 0 },
      ord > 0 ? 'Aktif' : 'Belum ada transaksi',
    ];
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(3).numFmt = FMT_CURRENCY;
    row.getCell(4).numFmt = FMT_INT;
    row.getCell(5).numFmt = FMT_INT;
    row.getCell(6).numFmt = FMT_CURRENCY;
    for (let c = 1; c <= 7; c++) {
      row.getCell(c).border = THIN_BORDER;
      row.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
    }
  });

  const pTotR = 8 + snap.points.length;
  ws2.getCell(pTotR, 2).value = 'TOTAL HARI INI';
  if (snap.points.length > 0) {
    ws2.getCell(pTotR, 3).value = { formula: `SUM(C8:C${pTotR - 1})` }; ws2.getCell(pTotR, 3).numFmt = FMT_CURRENCY;
    ws2.getCell(pTotR, 4).value = { formula: `SUM(D8:D${pTotR - 1})` }; ws2.getCell(pTotR, 4).numFmt = FMT_INT;
    ws2.getCell(pTotR, 5).value = { formula: `SUM(E8:E${pTotR - 1})` }; ws2.getCell(pTotR, 5).numFmt = FMT_INT;
    ws2.getCell(pTotR, 6).value = { formula: `IF(D${pTotR}>0,C${pTotR}/D${pTotR},0)` }; ws2.getCell(pTotR, 6).numFmt = FMT_CURRENCY;
  }
  styleExecTotalRow(ws2, pTotR, 1, 7);

  const otTitleR = pTotR + 2;
  drawExecSectionHeader(ws2, otTitleR, 7, 'GRAFIK VOLUME ORDER/PRODUK & DISTRIBUSI DINE IN VS TAKEAWAY');
  const [multiPng, otPng] = await Promise.all([
    renderDashboardHourlyMultiPng(snap.points),
    renderOrderTypeBarChartPng([
      { label: 'Dine In', count: Number(snap.dineVsTake.dineIn?.count || 0) },
      { label: 'Takeaway', count: Number(snap.dineVsTake.takeaway?.count || 0) },
    ]),
  ]);
  for (let r = otTitleR + 1; r <= otTitleR + 12; r++) ws2.getRow(r).height = 18;
  if (multiPng) {
    const imgId = wb.addImage({ buffer: multiPng, extension: 'png' });
    ws2.addImage(imgId, { tl: { col: 0.1, row: otTitleR + 0.2 }, ext: { width: 470, height: 205 } });
  }
  if (otPng) {
    const imgId = wb.addImage({ buffer: otPng, extension: 'png' });
    ws2.addImage(imgId, { tl: { col: 4.1, row: otTitleR + 0.2 }, ext: { width: 340, height: 115 } });
  }
  addFooterRow(ws2, otTitleR + 14, 7);
  ws2.pageSetup.printArea = `A1:G${otTitleR + 14}`;

  /* ---- SHEET 3: 03_Pembayaran ---- */
  const ws3 = wb.addWorksheet('03_Pembayaran', {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws3.columns = Array.from({ length: 8 }, () => ({ width: 16 }));
  styleBanner(ws3, 8, wb, logoBuffer, bannerMeta);
  drawExecSectionHeader(ws3, 6, 8, 'RINGKASAN PEMBAYARAN CASH & QRIS');

  const payItems = Array.isArray(snap.paymentMethods.items) ? snap.paymentMethods.items : [];
  const cashItem = payItems.find((p) => p.method === 'CASH') || { count: 0, amount: 0, amountPct: 0 };
  const qrisItem = payItems.find((p) => p.method === 'QRIS') || { count: 0, amount: 0, amountPct: 0 };

  drawExecKpiCard(ws3, {
    startCol: 1, endCol: 4, startRow: 8,
    title: 'Pembayaran Cash',
    value: Number(cashItem.amount || 0),
    numFmt: FMT_CURRENCY,
    subtitle: `${cashItem.count || 0} transaksi (${cashItem.amountPct || 0}%)`,
    bgArgb: COLORS.SOFT_EMERALD,
    accentArgb: COLORS.EMERALD,
    valueColorArgb: COLORS.DEEP_EMERALD,
  });
  drawExecKpiCard(ws3, {
    startCol: 5, endCol: 8, startRow: 8,
    title: 'Pembayaran QRIS',
    value: Number(qrisItem.amount || 0),
    numFmt: FMT_CURRENCY,
    subtitle: `${qrisItem.count || 0} transaksi (${qrisItem.amountPct || 0}%)`,
    bgArgb: COLORS.SOFT_BLUE,
    accentArgb: COLORS.ROYAL_BLUE,
    valueColorArgb: COLORS.ROYAL_BLUE,
  });

  drawExecSectionHeader(ws3, 14, 8, 'RINCIAN & PROPORSI PEMBAYARAN');
  styleExecTableHeader(ws3, 15, [
    { label: 'No', align: 'center' },
    { label: 'Metode Pembayaran', align: 'left' },
    { label: 'Jumlah Transaksi', align: 'right' },
    { label: 'Nominal Pembayaran', align: 'right' },
    { label: 'Kontribusi (%)', align: 'right' },
    { label: 'Keterangan', align: 'left' },
  ]);
  ws3.mergeCells(15, 6, 15, 8);
  payItems.forEach((pm, idx) => {
    const r = 16 + idx;
    ws3.getRow(r).height = 20;
    ws3.mergeCells(r, 6, r, 8);
    ws3.getCell(r, 1).value = idx + 1; ws3.getCell(r, 1).alignment = { horizontal: 'center', vertical: 'middle' };
    ws3.getCell(r, 2).value = pm.method; ws3.getCell(r, 2).font = { bold: true };
    ws3.getCell(r, 3).value = Number(pm.count || 0); ws3.getCell(r, 3).numFmt = FMT_INT;
    ws3.getCell(r, 4).value = Number(pm.amount || 0); ws3.getCell(r, 4).numFmt = FMT_CURRENCY;
    ws3.getCell(r, 5).value = Number(pm.amountPct || 0) / 100; ws3.getCell(r, 5).numFmt = FMT_PCT;
    ws3.getCell(r, 6).value = 'Pembayaran lunas hari ini';
    for (let c = 1; c <= 8; c++) {
      ws3.getCell(r, c).border = THIN_BORDER;
      ws3.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
    }
  });
  const payTotR = 16 + payItems.length;
  ws3.mergeCells(payTotR, 6, payTotR, 8);
  ws3.getCell(payTotR, 2).value = 'TOTAL PEMBAYARAN';
  if (payItems.length > 0) {
    ws3.getCell(payTotR, 3).value = { formula: `SUM(C16:C${payTotR - 1})` }; ws3.getCell(payTotR, 3).numFmt = FMT_INT;
    ws3.getCell(payTotR, 4).value = { formula: `SUM(D16:D${payTotR - 1})` }; ws3.getCell(payTotR, 4).numFmt = FMT_CURRENCY;
    ws3.getCell(payTotR, 5).value = { formula: `SUM(E16:E${payTotR - 1})` }; ws3.getCell(payTotR, 5).numFmt = FMT_PCT;
  }
  styleExecTotalRow(ws3, payTotR, 1, 8);

  const payDonutPng = await renderPaymentDoughnutChartPng(payItems.map((pm) => ({ label: pm.method, amount: pm.amount })));
  if (payDonutPng) {
    const imgId = wb.addImage({ buffer: payDonutPng, extension: 'png' });
    ws3.addImage(imgId, { tl: { col: 0.2, row: payTotR + 1.2 }, ext: { width: 350, height: 200 } });
  }
  addFooterRow(ws3, payTotR + 13, 8);
  ws3.pageSetup.printArea = `A1:H${payTotR + 13}`;

  /* ---- SHEET 4: 04_Operasional ---- */
  const ws4 = wb.addWorksheet('04_Operasional', {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws4.columns = Array.from({ length: 6 }, () => ({ width: 20 }));
  styleBanner(ws4, 6, wb, logoBuffer, bannerMeta);

  drawExecSectionHeader(ws4, 6, 6, `RINGKASAN KETERSEDIAAN MEJA (SNAPSHOT REAL-TIME: ${snap.snapshotTime})`);
  drawExecKpiCard(ws4, {
    startCol: 1, endCol: 2, startRow: 8,
    title: 'Total Meja Aktif',
    value: Number(snap.tableSummary.totalActive || 0),
    numFmt: FMT_INT,
    subtitle: 'Kapasitas restoran',
    bgArgb: COLORS.SOFT_BLUE,
    accentArgb: COLORS.ROYAL_BLUE,
    valueColorArgb: COLORS.ROYAL_BLUE,
  });
  drawExecKpiCard(ws4, {
    startCol: 3, endCol: 4, startRow: 8,
    title: 'Meja Tersedia',
    value: Number(snap.tableSummary.available || 0),
    numFmt: FMT_INT,
    subtitle: 'Siap dipakai tamu',
    bgArgb: COLORS.SOFT_EMERALD,
    accentArgb: COLORS.EMERALD,
    valueColorArgb: COLORS.DEEP_EMERALD,
  });
  drawExecKpiCard(ws4, {
    startCol: 5, endCol: 6, startRow: 8,
    title: 'Meja Terisi',
    value: Number(snap.tableSummary.occupied || 0),
    numFmt: FMT_INT,
    subtitle: `Okupansi ${snap.tableSummary.occupancyPct || 0}%`,
    bgArgb: COLORS.SOFT_AMBER,
    accentArgb: COLORS.AMBER_DARK,
    valueColorArgb: COLORS.AMBER_DARK,
  });

  drawExecSectionHeader(ws4, 14, 6, 'VISUALISASI DENAH MEJA (HIJAU = TERSEDIA | MERAH = TERISI | KUNING = DIBERSIHKAN)');
  let floorRow = 15;
  for (let i = 0; i < snap.tables.length; i += 6) {
    ws4.getRow(floorRow).height = 24;
    for (let j = 0; j < 6; j++) {
      const t = snap.tables[i + j];
      const cell = ws4.getCell(floorRow, j + 1);
      if (!t) continue;
      const st = String(t.status || 'available').toLowerCase();
      cell.value = `Meja ${t.number} (${st === 'occupied' ? 'Terisi' : st === 'cleaning' ? 'Bersih2' : 'Tersedia'})`;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: st === 'occupied' ? COLORS.DEEP_RED : st === 'cleaning' ? COLORS.AMBER_DARK : COLORS.DEEP_EMERALD } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st === 'occupied' ? COLORS.SOFT_RED : st === 'cleaning' ? COLORS.SOFT_AMBER : COLORS.SOFT_EMERALD } };
      cell.border = THIN_BORDER;
    }
    floorRow++;
  }

  const liveStart = floorRow + 1;
  drawExecSectionHeader(ws4, liveStart, 6, `LIVE ORDER & PERFORMA PELAYANAN (SNAPSHOT ${snap.snapshotTime})`);
  styleExecTableHeader(ws4, liveStart + 1, [
    { label: 'Kategori', align: 'left' },
    { label: 'Indikator', align: 'left' },
    { label: 'Nilai Aktual', align: 'right' },
    { label: 'Target / Batas', align: 'center' },
    { label: 'Waktu Snapshot', align: 'center' },
    { label: 'Keterangan', align: 'left' },
  ]);
  const opDetails = [
    ['Live Order', 'Pesanan Masuk', Number(snap.liveOrders.incoming?.count || 0), '-', snap.snapshotTime, 'Menunggu konfirmasi'],
    ['Live Order', 'Diterima Kasir', Number(snap.liveOrders.accepted?.count || 0), '-', snap.snapshotTime, 'Diterima kasir'],
    ['Live Order', 'Diproses Dapur (COOKING)', Number(snap.liveOrders.kitchen?.count || 0), '-', snap.snapshotTime, 'Sedang dimasak'],
    ['Live Order', 'Siap Saji (READY)', Number(snap.liveOrders.ready?.count || 0), '-', snap.snapshotTime, 'Siap diantar / diambil'],
    ['Live Order', 'Selesai Hari Ini (COMPLETED)', Number(snap.liveOrders.completedToday?.count || 0), '-', snap.snapshotTime, 'Pesanan tuntas hari ini'],
    ['Pelayanan', 'Respons Kasir', snap.servicePerf.cashierAvgMin !== null && snap.servicePerf.cashierAvgMin !== undefined ? `${snap.servicePerf.cashierAvgMin} mnt` : '—', `${snap.servicePerf.targets?.cashierMaxMinutes || 2} mnt`, snap.snapshotTime, 'Rata-rata harian'],
    ['Pelayanan', 'Proses Dapur', snap.servicePerf.kitchenAvgMin !== null && snap.servicePerf.kitchenAvgMin !== undefined ? `${snap.servicePerf.kitchenAvgMin} mnt` : '—', `${snap.servicePerf.targets?.kitchenMaxMinutes || 10} mnt`, snap.snapshotTime, 'Rata-rata harian'],
    ['Pelayanan', 'Penyelesaian Pesanan', snap.servicePerf.completionAvgMin !== null && snap.servicePerf.completionAvgMin !== undefined ? `${snap.servicePerf.completionAvgMin} mnt` : '—', `${snap.servicePerf.targets?.completionMaxMinutes || 15} mnt`, snap.snapshotTime, `${snap.servicePerf.validCompletedCount || 0} order selesai`],
  ];
  opDetails.forEach((od, idx) => {
    const r = liveStart + 2 + idx;
    ws4.getRow(r).height = 19;
    ws4.getRow(r).values = od;
    for (let c = 1; c <= 6; c++) {
      ws4.getCell(r, c).border = THIN_BORDER;
      ws4.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
    }
  });
  const opEndR = liveStart + 2 + opDetails.length;
  addFooterRow(ws4, opEndR + 1, 6);
  ws4.pageSetup.printArea = `A1:F${opEndR + 1}`;

  /* ---- SHEET 5: 05_Menu ---- */
  const ws5 = wb.addWorksheet('05_Menu', {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws5.columns = [{ width: 12 }, { width: 34 }, { width: 18 }, { width: 22 }, { width: 18 }];
  styleBanner(ws5, 5, wb, logoBuffer, bannerMeta);
  drawExecSectionHeader(ws5, 6, 5, 'TOP 5 MENU TERLARIS HARI INI');
  styleExecTableHeader(ws5, 7, [
    { label: 'Ranking', align: 'center' },
    { label: 'Nama Menu', align: 'left' },
    { label: 'Jumlah Terjual', align: 'right' },
    { label: 'Pendapatan', align: 'right' },
    { label: 'Persentase Top', align: 'right' },
  ]);

  snap.topMenus.forEach((m, idx) => {
    const r = 8 + idx;
    ws5.getRow(r).height = 20;
    ws5.getCell(r, 1).value = m.rank || idx + 1; ws5.getCell(r, 1).alignment = { horizontal: 'center', vertical: 'middle' };
    ws5.getCell(r, 2).value = sanitizeExcelText(m.name); ws5.getCell(r, 2).font = { bold: true };
    ws5.getCell(r, 3).value = Number(m.quantitySold || 0); ws5.getCell(r, 3).numFmt = FMT_INT;
    ws5.getCell(r, 4).value = Number(m.totalRevenue || 0); ws5.getCell(r, 4).numFmt = FMT_CURRENCY;
    ws5.getCell(r, 5).value = Number(m.barPct || 0) / 100; ws5.getCell(r, 5).numFmt = FMT_PCT;
    for (let c = 1; c <= 5; c++) {
      ws5.getCell(r, c).border = THIN_BORDER;
      ws5.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
    }
  });
  const mTotR = 8 + snap.topMenus.length;
  ws5.getCell(mTotR, 2).value = 'TOTAL TOP 5 MENU';
  if (snap.topMenus.length > 0) {
    ws5.getCell(mTotR, 3).value = { formula: `SUM(C8:C${mTotR - 1})` }; ws5.getCell(mTotR, 3).numFmt = FMT_INT;
    ws5.getCell(mTotR, 4).value = { formula: `SUM(D8:D${mTotR - 1})` }; ws5.getCell(mTotR, 4).numFmt = FMT_CURRENCY;
  }
  styleExecTotalRow(ws5, mTotR, 1, 5);

  const menuBarPng = await renderDashboardTopMenusBarPng(snap.topMenus);
  if (menuBarPng) {
    const imgId = wb.addImage({ buffer: menuBarPng, extension: 'png' });
    ws5.addImage(imgId, { tl: { col: 0.1, row: mTotR + 1.2 }, ext: { width: 450, height: 210 } });
  }
  addFooterRow(ws5, mTotR + 13, 5);
  ws5.pageSetup.printArea = `A1:E${mTotR + 13}`;

  return wb;
}

/* ============================================================================
 * 2. VECTOR PDF 1.4 (A4 LANDSCAPE)
 * ============================================================================ */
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

export function buildDashboardPdfBytes({
  report = {},
  tables = [],
  mode = 'production',
  exportedBy = 'Administrator POS',
  logoJpeg = null,
  snapshotTime = formatWibTimeShort(),
}) {
  const snap = normalizeSnapshot({ report, tables, mode, snapshotTime });
  const PAGE_W = 842;
  const PAGE_H = 595;
  const MARGIN = 31;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const C = {
    DARK: '0.078 0.094 0.122',
    GOLD: '1 0.769 0',
    DEEP_EMERALD: '0.016 0.471 0.341',
    EMERALD: '0.063 0.725 0.506',
    SOFT_EMERALD: '0.925 0.992 0.961',
    BLUE: '0.231 0.51 0.965',
    SOFT_BLUE: '0.937 0.965 1',
    AMBER: '0.851 0.467 0.024',
    SOFT_AMBER: '0.996 0.953 0.78',
    VIOLET: '0.486 0.227 0.929',
    SOFT_VIOLET: '0.961 0.953 1',
    TEXT: '0.118 0.161 0.231',
    MUTED: '0.392 0.455 0.545',
    BORDER: '0.796 0.835 0.882',
    ZEBRA: '0.973 0.98 0.988',
    GRAY: '0.945 0.961 0.976',
    WHITE: '1 1 1',
  };

  const pages = [];
  let cmds = [];
  const fillRect = (x, y, w, h, rgb) => { if (w > 0 && h > 0) cmds.push(`${rgb} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`); };
  const strokeRect = (x, y, w, h, rgb, lw = 0.6) => cmds.push(`${rgb} RG ${lw} w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  const drawLine = (x1, y1, x2, y2, rgb, lw = 0.6) => cmds.push(`${rgb} RG ${lw} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  const text = (str, x, y, size = 9, bold = false, rgb = C.TEXT) => cmds.push(`BT ${bold ? '/F2' : '/F1'} ${size} Tf ${rgb} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${sanitizePdfText(str)}) Tj ET`);
  const textRight = (str, rx, y, size = 9, bold = false, rgb = C.TEXT) => {
    const estW = sanitizePdfText(str).length * size * (bold ? 0.54 : 0.49);
    text(str, rx - estW, y, size, bold, rgb);
  };
  const textCenter = (str, cx, y, size = 9, bold = false, rgb = C.TEXT) => {
    const estW = sanitizePdfText(str).length * size * (bold ? 0.54 : 0.49);
    text(str, cx - estW / 2, y, size, bold, rgb);
  };

  // Page 1: Header + 4 KPIs + Hourly Sales Chart + Target + Payment & Order Type Distributions
  fillRect(MARGIN, PAGE_H - MARGIN - 62, CONTENT_W, 62, C.DARK);
  fillRect(MARGIN, PAGE_H - MARGIN - 64, CONTENT_W, 2.5, C.GOLD);
  if (logoJpeg) cmds.push(`q 44 0 0 44 ${MARGIN + 12} ${PAGE_H - MARGIN - 53} cm /Im1 Do Q`);
  const hx = logoJpeg ? MARGIN + 66 : MARGIN + 14;
  text('MIE ELON MUSK - OMNICHANNEL POS', hx, PAGE_H - MARGIN - 20, 12.5, true, C.GOLD);
  text(snap.isSimulation ? 'LAPORAN DASHBOARD OPERASIONAL & ANALITIK [SIMULASI]' : 'LAPORAN DASHBOARD OPERASIONAL & ANALITIK', hx, PAGE_H - MARGIN - 36, 10.5, true, C.WHITE);
  text(`Hari Ini (${snap.reportDate}) | Snapshot: ${snap.snapshotTime} | Diekspor: ${exportedBy} | ${formatWibNow()}`, hx, PAGE_H - MARGIN - 51, 7.8, false, '0.8 0.84 0.88');

  const kpiY = PAGE_H - MARGIN - 128;
  const kw = (CONTENT_W - 3 * 10) / 4;
  const kpis = [
    { label: 'Pendapatan Hari Ini (Harian)', val: fmtRp(snap.summary.revenue), bg: C.SOFT_EMERALD, fg: C.DEEP_EMERALD },
    { label: 'Total Order (Harian)', val: `${Math.round(Number(snap.summary.ordersCount || 0)).toLocaleString('id-ID')} Order`, bg: C.SOFT_BLUE, fg: C.BLUE },
    { label: `Ketersediaan Meja (RT ${snap.snapshotTime})`, val: `${snap.tableSummary.available || 0} / ${snap.tableSummary.totalActive || 0} Tersedia`, bg: C.SOFT_AMBER, fg: C.AMBER },
    { label: 'Jumlah Pelanggan (Harian)', val: `${Math.round(Number(snap.summary.customers || 0)).toLocaleString('id-ID')} Orang`, bg: C.SOFT_VIOLET, fg: C.VIOLET },
  ];
  kpis.forEach((kp, idx) => {
    const kx = MARGIN + idx * (kw + 10);
    fillRect(kx, kpiY, kw, 52, kp.bg);
    strokeRect(kx, kpiY, kw, 52, C.BORDER, 0.5);
    fillRect(kx, kpiY + 49, kw, 3, kp.fg);
    text(kp.label, kx + 8, kpiY + 34, 7.2, true, C.MUTED);
    text(kp.val, kx + 8, kpiY + 14, 11, true, kp.fg);
  });

  // Hourly Chart (Left 475pt) + Distributions & Target (Right 295pt)
  const visY = kpiY - 245;
  const chartW = 475;
  fillRect(MARGIN, visY, chartW, 234, C.WHITE);
  strokeRect(MARGIN, visY, chartW, 234, C.BORDER, 0.6);
  text('Grafik Penjualan per Jam Hari Ini (WIB)', MARGIN + 10, visY + 216, 9.5, true, C.TEXT);

  const pL = MARGIN + 48;
  const pB = visY + 28;
  const pW = chartW - 64;
  const pH = 170;
  const maxRev = Math.max(10000, ...snap.points.map((p) => Number(p.revenue || 0))) * 1.15;
  for (let g = 0; g <= 4; g++) {
    const gy = pB + (pH * g) / 4;
    drawLine(pL, gy, pL + pW, gy, g === 0 ? C.BORDER : C.GRAY, g === 0 ? 0.8 : 0.5);
    textRight(fmtRp((maxRev * g) / 4), pL - 5, gy - 2.5, 6.2, false, C.MUTED);
  }
  if (snap.points.length > 0) {
    const step = pW / snap.points.length;
    const bw = Math.max(4, Math.min(20, step * 0.56));
    const stride = Math.max(1, Math.ceil(snap.points.length / 10));
    snap.points.forEach((p, i) => {
      const bh = Number(p.revenue || 0) <= 0 ? 0 : (Number(p.revenue) / maxRev) * pH;
      const cx = pL + (i + 0.5) * step;
      if (bh > 0) fillRect(cx - bw / 2, pB, bw, bh, C.EMERALD);
      if (i % stride === 0 || i === snap.points.length - 1) textCenter(String(p.label || ''), cx, pB - 12, 6.2, false, C.MUTED);
    });
  }

  const rx = MARGIN + chartW + 10;
  const rw = CONTENT_W - chartW - 10;
  // Target Box
  fillRect(rx, visY + 158, rw, 76, C.WHITE);
  strokeRect(rx, visY + 158, rw, 76, C.BORDER, 0.6);
  text('Target & Pencapaian Hari Ini', rx + 10, visY + 218, 9, true, C.TEXT);
  text(`Target: ${snap.salesTarget.configured ? fmtRp(snap.salesTarget.periodTarget) : 'Belum diatur'}`, rx + 10, visY + 198, 7.8, false, C.MUTED);
  text(`Realisasi: ${fmtRp(snap.salesTarget.realization)} (${snap.salesTarget.configured ? snap.salesTarget.percentage : 0}%)`, rx + 10, visY + 180, 8.2, true, C.DEEP_EMERALD);
  // Payment Box
  fillRect(rx, visY + 79, rw, 72, C.WHITE);
  strokeRect(rx, visY + 79, rw, 72, C.BORDER, 0.6);
  text('Distribusi Pembayaran (Cash vs QRIS)', rx + 10, visY + 136, 9, true, C.TEXT);
  let py = visY + 116;
  (snap.paymentMethods.items || []).forEach((pm) => {
    text(`${pm.method}: ${pm.count} trx`, rx + 10, py, 7.8, false, C.TEXT);
    textRight(`${fmtRp(pm.amount)} (${pm.amountPct}%)`, rx + rw - 10, py, 7.8, true, C.BLUE);
    py -= 16;
  });
  // Order Type Box
  fillRect(rx, visY, rw, 72, C.WHITE);
  strokeRect(rx, visY, rw, 72, C.BORDER, 0.6);
  text('Distribusi Jenis Pesanan', rx + 10, visY + 57, 9, true, C.TEXT);
  text(`Dine In: ${snap.dineVsTake.dineIn?.count || 0} trx (${snap.dineVsTake.dineIn?.percentage || 0}%)`, rx + 10, visY + 37, 7.8, false, C.TEXT);
  textRight(fmtRp(snap.dineVsTake.dineIn?.revenue || 0), rx + rw - 10, visY + 37, 7.8, true, C.DEEP_EMERALD);
  text(`Takeaway: ${snap.dineVsTake.takeaway?.count || 0} trx (${snap.dineVsTake.takeaway?.percentage || 0}%)`, rx + 10, visY + 20, 7.8, false, C.TEXT);
  textRight(fmtRp(snap.dineVsTake.takeaway?.revenue || 0), rx + rw - 10, visY + 20, 7.8, true, C.BLUE);

  // Page 1 Bottom: Live Order & Service Performance Snapshot
  const botY = visY - 110;
  fillRect(MARGIN, botY, CONTENT_W, 98, C.ZEBRA);
  strokeRect(MARGIN, botY, CONTENT_W, 98, C.BORDER, 0.6);
  text(`Ringkasan Live Order & Performa Pelayanan (Snapshot ${snap.snapshotTime})`, MARGIN + 10, botY + 80, 9.2, true, C.TEXT);
  text(`Live Order: Masuk (${snap.liveOrders.incoming?.count || 0}) | Diterima (${snap.liveOrders.accepted?.count || 0}) | Dapur (${snap.liveOrders.kitchen?.count || 0}) | Siap Saji (${snap.liveOrders.ready?.count || 0}) | Selesai (${snap.liveOrders.completedToday?.count || 0})`, MARGIN + 10, botY + 60, 8, false, C.TEXT);
  text(`Performa Pelayanan: Respons Kasir ${snap.servicePerf.cashierAvgMin ?? '-'} mnt | Proses Dapur ${snap.servicePerf.kitchenAvgMin ?? '-'} mnt | Penyelesaian ${snap.servicePerf.completionAvgMin ?? '-'} mnt`, MARGIN + 10, botY + 42, 8, false, C.TEXT);
  text(`Operasional: Peak Hour ${snap.operational.peakHour ? `${snap.operational.peakHour.range || snap.operational.peakHour.hour} (${snap.operational.peakHour.orderCount ?? snap.operational.peakHour.orders ?? 0} order)` : '-'} | Batal ${snap.operational.cancelledOrders?.count || 0} | Menu Habis ${snap.operational.unavailableMenus?.count || 0}`, MARGIN + 10, botY + 24, 8, false, C.MUTED);

  pages.push(cmds);
  cmds = [];

  // Page 2: Top 5 Menus + Hourly Table + Table Statuses
  fillRect(MARGIN, PAGE_H - MARGIN - 28, CONTENT_W, 28, C.DARK);
  fillRect(MARGIN, PAGE_H - MARGIN - 30, CONTENT_W, 2, C.GOLD);
  text(snap.isSimulation ? 'MIE ELON MUSK - LAPORAN DASHBOARD [SIMULASI]' : 'MIE ELON MUSK - LAPORAN DASHBOARD', MARGIN + 10, PAGE_H - MARGIN - 18, 10, true, C.GOLD);
  textRight(`Hari Ini (${snap.reportDate})`, PAGE_W - MARGIN - 10, PAGE_H - MARGIN - 18, 8.5, false, C.WHITE);

  let curY = PAGE_H - MARGIN - 48;
  text('Top 5 Menu Terlaris Hari Ini', MARGIN, curY, 9.5, true, C.TEXT);
  curY -= 20;
  fillRect(MARGIN, curY, CONTENT_W, 18, C.DEEP_EMERALD);
  textCenter('Rank', MARGIN + 25, curY + 6, 7.2, true, C.WHITE);
  text('Nama Menu', MARGIN + 60, curY + 6, 7.2, true, C.WHITE);
  textRight('Terjual', MARGIN + 540, curY + 6, 7.2, true, C.WHITE);
  textRight('Pendapatan', MARGIN + 760, curY + 6, 7.2, true, C.WHITE);
  snap.topMenus.forEach((m, idx) => {
    curY -= 16;
    fillRect(MARGIN, curY, CONTENT_W, 16, idx % 2 === 1 ? C.ZEBRA : C.WHITE);
    strokeRect(MARGIN, curY, CONTENT_W, 16, C.BORDER, 0.3);
    textCenter(String(m.rank || idx + 1), MARGIN + 25, curY + 5, 7, false, C.TEXT);
    text(truncateText(m.name, 55), MARGIN + 60, curY + 5, 7, true, C.TEXT);
    textRight(String(m.quantitySold || 0), MARGIN + 540, curY + 5, 7, false, C.TEXT);
    textRight(fmtRp(m.totalRevenue || 0), MARGIN + 760, curY + 5, 7, true, C.DEEP_EMERALD);
  });

  curY -= 24;
  text(`Rincian Penjualan per Jam (${snap.reportDate})`, MARGIN, curY, 9.5, true, C.TEXT);
  curY -= 20;
  fillRect(MARGIN, curY, CONTENT_W, 18, C.BLUE);
  textCenter('Jam (WIB)', MARGIN + 70, curY + 6, 7.2, true, C.WHITE);
  textRight('Pendapatan', MARGIN + 340, curY + 6, 7.2, true, C.WHITE);
  textRight('Order', MARGIN + 520, curY + 6, 7.2, true, C.WHITE);
  textRight('Produk Terjual', MARGIN + 740, curY + 6, 7.2, true, C.WHITE);
  snap.points.forEach((p, idx) => {
    curY -= 15;
    if (curY < 50) return;
    fillRect(MARGIN, curY, CONTENT_W, 15, idx % 2 === 1 ? C.ZEBRA : C.WHITE);
    strokeRect(MARGIN, curY, CONTENT_W, 15, C.BORDER, 0.3);
    textCenter(String(p.label || ''), MARGIN + 70, curY + 4.5, 7, false, C.TEXT);
    textRight(fmtRp(p.revenue || 0), MARGIN + 340, curY + 4.5, 7, false, C.TEXT);
    textRight(String(p.orders || 0), MARGIN + 520, curY + 4.5, 7, false, C.TEXT);
    textRight(String(p.items || 0), MARGIN + 740, curY + 4.5, 7, false, C.TEXT);
  });

  pages.push(cmds);
  const totalPages = pages.length;

  const enc = new TextEncoder();
  const chunks = [];
  let byteLen = 0;
  const pushBytes = (u8) => { chunks.push(u8); byteLen += u8.length; };
  const pushStr = (s) => pushBytes(enc.encode(s));
  const objects = [];
  const addObj = (bodyParts) => { objects.push(bodyParts); return objects.length; };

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
      `${C.BORDER} RG 0.6 w ${MARGIN} 32 m ${PAGE_W - MARGIN} 32 l S`,
      `BT /F1 7.5 Tf ${C.MUTED} rg ${MARGIN} 19 Td (${sanitizePdfText('Mie Elon Musk Omnichannel POS - Laporan Dashboard Resmi')}) Tj ET`,
      `BT /F1 7.5 Tf ${C.MUTED} rg ${PAGE_W - MARGIN - 72} 19 Td (${sanitizePdfText(`Halaman ${idx + 1} dari ${totalPages}`)}) Tj ET`,
    ];
    const streamBytes = enc.encode([...pageCmds, ...footer].join('\n'));
    const contentId = addObj([`<< /Length ${streamBytes.length} >>\nstream\n`, streamBytes, '\nendstream']);
    const xObjRes = imgObjId ? ` /XObject << /Im1 ${imgObjId} 0 R >>` : '';
    return addObj([`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontRegId} 0 R /F2 ${fontBoldId} 0 R >>${xObjRes} >> /Contents ${contentId} 0 R >>`]);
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
  for (let i = 1; i <= objects.length; i++) pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  pushStr(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const out = new Uint8Array(byteLen);
  let pos = 0;
  chunks.forEach((c) => { out.set(c, pos); pos += c.length; });
  return out;
}

/* ============================================================================
 * 3. STRUCTURED CSV (UTF-8 BOM, 9 EXACT COLUMNS)
 * ============================================================================ */
export function buildDashboardCsvContent({
  report = {},
  tables = [],
  mode = 'production',
  snapshotTime = formatWibTimeShort(),
}) {
  const snap = normalizeSnapshot({ report, tables, mode, snapshotTime });
  const modeLabel = snap.isSimulation ? 'Simulasi' : 'Produksi';
  const headers = [
    'Kelompok Indikator',
    'Nama Indikator',
    'Dimensi atau Rincian',
    'Nilai',
    'Satuan',
    'Tanggal Laporan',
    'Waktu Pengambilan Data',
    'Jenis Data',
    'Mode',
  ];

  const lines = [headers.join(',')];
  const push = (grp, name, dim, val, unit, kind) => {
    lines.push([
      sanitizeCsvText(grp),
      sanitizeCsvText(name),
      sanitizeCsvText(dim),
      sanitizeCsvText(val),
      sanitizeCsvText(unit),
      sanitizeCsvText(snap.reportDate),
      sanitizeCsvText(snap.snapshotTime),
      sanitizeCsvText(kind),
      sanitizeCsvText(modeLabel),
    ].join(','));
  };

  push('KPI Utama', 'Pendapatan Hari Ini', 'Total Penjualan Lunas', Math.round(Number(snap.summary.revenue || 0)), 'IDR', 'Harian');
  push('KPI Utama', 'Total Order', 'Transaksi Valid', Math.round(Number(snap.summary.ordersCount || 0)), 'Order', 'Harian');
  push('KPI Utama', 'Ketersediaan Meja', 'Meja Tersedia', Number(snap.tableSummary.available || 0), 'Meja', 'Real-Time');
  push('KPI Utama', 'Ketersediaan Meja', 'Meja Terisi', Number(snap.tableSummary.occupied || 0), 'Meja', 'Real-Time');
  push('KPI Utama', 'Jumlah Pelanggan', 'Total Tamu', Math.round(Number(snap.summary.customers || 0)), 'Orang', 'Harian');

  if (snap.salesTarget.configured) {
    push('Target Penjualan', 'Target Harian', 'Target Ditetapkan', Math.round(Number(snap.salesTarget.periodTarget || 0)), 'IDR', 'Harian');
    push('Target Penjualan', 'Realisasi Target', 'Persentase Pencapaian', Number(snap.salesTarget.percentage || 0), '%', 'Harian');
  }

  snap.points.forEach((p) => {
    push('Penjualan per Jam', 'Pendapatan per Jam', p.label, Math.round(Number(p.revenue || 0)), 'IDR', 'Harian');
    push('Penjualan per Jam', 'Order per Jam', p.label, Number(p.orders || 0), 'Order', 'Harian');
    push('Penjualan per Jam', 'Produk Terjual per Jam', p.label, Number(p.items || 0), 'Pcs', 'Harian');
  });

  (snap.paymentMethods.items || []).forEach((pm) => {
    push('Pembayaran', `Nominal ${pm.method}`, `${pm.count} transaksi (${pm.amountPct}%)`, Math.round(Number(pm.amount || 0)), 'IDR', 'Harian');
  });

  push('Jenis Pesanan', 'Dine In', `${snap.dineVsTake.dineIn?.count || 0} order (${snap.dineVsTake.dineIn?.percentage || 0}%)`, Math.round(Number(snap.dineVsTake.dineIn?.revenue || 0)), 'IDR', 'Harian');
  push('Jenis Pesanan', 'Takeaway', `${snap.dineVsTake.takeaway?.count || 0} order (${snap.dineVsTake.takeaway?.percentage || 0}%)`, Math.round(Number(snap.dineVsTake.takeaway?.revenue || 0)), 'IDR', 'Harian');

  push('Live Order', 'Pesanan Masuk', 'Status PENDING', Number(snap.liveOrders.incoming?.count || 0), 'Order', 'Real-Time');
  push('Live Order', 'Diterima Kasir', 'Status ACCEPTED', Number(snap.liveOrders.accepted?.count || 0), 'Order', 'Real-Time');
  push('Live Order', 'Diproses Dapur', 'Status COOKING', Number(snap.liveOrders.kitchen?.count || 0), 'Order', 'Real-Time');
  push('Live Order', 'Siap Saji', 'Status READY', Number(snap.liveOrders.ready?.count || 0), 'Order', 'Real-Time');
  push('Live Order', 'Selesai Hari Ini', 'Status COMPLETED', Number(snap.liveOrders.completedToday?.count || 0), 'Order', 'Real-Time');

  snap.tables.forEach((t) => {
    push('Status Meja', `Meja ${t.number}`, String(t.status || 'available').toUpperCase(), t.status === 'occupied' ? 1 : 0, 'OccupiedFlag', 'Real-Time');
  });

  if (snap.servicePerf.cashierAvgMin !== null && snap.servicePerf.cashierAvgMin !== undefined) {
    push('Performa Pelayanan', 'Rata-rata Respons Kasir', 'Aktual', Number(snap.servicePerf.cashierAvgMin), 'Menit', 'Harian');
  }
  if (snap.servicePerf.kitchenAvgMin !== null && snap.servicePerf.kitchenAvgMin !== undefined) {
    push('Performa Pelayanan', 'Rata-rata Proses Dapur', 'Aktual', Number(snap.servicePerf.kitchenAvgMin), 'Menit', 'Harian');
  }
  if (snap.servicePerf.completionAvgMin !== null && snap.servicePerf.completionAvgMin !== undefined) {
    push('Performa Pelayanan', 'Rata-rata Penyelesaian', 'Aktual', Number(snap.servicePerf.completionAvgMin), 'Menit', 'Harian');
  }

  snap.topMenus.forEach((m, idx) => {
    push('Top 5 Menu', m.name, `Ranking ${m.rank || idx + 1}`, Number(m.quantitySold || 0), 'Pcs', 'Harian');
  });

  push('Operasional', 'Pesanan Dibatalkan', 'Hari Ini', Number(snap.operational.cancelledOrders?.count || 0), 'Order', 'Harian');
  push('Operasional', 'Menu Stok Habis', 'Saat Ini', Number(snap.operational.unavailableMenus?.count || 0), 'Menu', 'Real-Time');

  return '\uFEFF' + lines.join('\r\n');
}

/* ============================================================================
 * 4. UNIFIED DASHBOARD EXPORT HANDLER
 * ============================================================================ */
export async function exportDashboardReport({
  format,
  report = {},
  tables = [],
  mode = 'production',
  exportedBy = 'Administrator POS',
}) {
  const isSim = mode === 'simulation' || report?.meta?.mode === 'simulation';
  const reportDate = report?.period?.start || new Date().toISOString().slice(0, 10);
  const snapshotTime = formatWibTimeShort();

  if (format === 'csv') {
    const csvContent = buildDashboardCsvContent({ report, tables, mode, snapshotTime });
    triggerDownload(
      new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }),
      buildDashboardFilename(reportDate, isSim, 'csv')
    );
    return;
  }

  if (format === 'pdf') {
    const logoJpeg = await loadLogoJpegBytes('/images/icon-dinein-bowl.png');
    const pdfBytes = buildDashboardPdfBytes({ report, tables, mode, exportedBy, logoJpeg, snapshotTime });
    triggerDownload(
      new Blob([pdfBytes], { type: 'application/pdf' }),
      buildDashboardFilename(reportDate, isSim, 'pdf')
    );
    return;
  }

  let logoBuffer = null;
  try {
    const res = await fetch('/images/icon-dinein-bowl.png');
    if (res.ok) logoBuffer = await res.arrayBuffer();
  } catch {
    logoBuffer = null;
  }
  const wb = await buildDashboardWorkbook({ report, tables, mode, exportedBy, logoBuffer, snapshotTime });
  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    buildDashboardFilename(reportDate, isSim, 'xlsx')
  );
}
