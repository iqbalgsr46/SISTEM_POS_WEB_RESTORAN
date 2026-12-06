import ExcelJS from 'exceljs';
import {
  renderTxCancelBarChartPng,
  renderTxCancelReasonsBarPng,
  renderTxDonutChartPng,
  renderTxGroupedBarChartPng,
} from './excel-chart-renderer.js';

const COLORS = {
  DARK_BRAND: 'FF14181F',
  GOLD_BRAND: 'FFFFC400',
  DEEP_EMERALD: 'FF047857',
  EMERALD: 'FF059669',
  SOLID_EMERALD: 'FF10B981',
  SOFT_EMERALD: 'FFECFDF5',
  HIGHLIGHT_EMERALD: 'FFD1FAE5',
  ROYAL_BLUE: 'FF2563EB',
  SOLID_BLUE: 'FF3B82F6',
  SOFT_BLUE: 'FFEFF6FF',
  SOLID_RED: 'FFEF4444',
  DEEP_RED: 'FFB91C1C',
  SOFT_RED: 'FFFEE2E2',
  VIOLET: 'FF8B5CF6',
  SOFT_VIOLET: 'FFF5F3FF',
  AMBER: 'FFF59E0B',
  SOFT_AMBER: 'FFFEF3C7',
  SLATE: 'FF94A3B8',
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

export function buildTransaksiFilename(period, meta = {}, ext = 'xlsx') {
  const clean = (s) => String(s || '').replace(/[^0-9]/g, '');
  const s = clean(period?.start) || new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const e = clean(period?.end) || s;
  const simSuffix = meta?.mode === 'simulation' || meta?.isSimulation ? '_Simulasi' : '';
  return `MieElonMusk_Laporan_Transaksi_${s}-${e}${simSuffix}.${ext}`;
}

function buildFilterSummary(filters = {}, period = {}) {
  const parts = [];
  parts.push(
    filters?.orderType === 'DINE_IN'
      ? 'Dine In'
      : filters?.orderType === 'TAKEAWAY'
      ? 'Takeaway'
      : 'Semua Jenis Pesanan'
  );
  parts.push(
    filters?.paymentMethod === 'CASH'
      ? 'Cash'
      : filters?.paymentMethod === 'QRIS'
      ? 'QRIS'
      : 'Semua Pembayaran'
  );
  if (filters?.status && filters.status !== 'ALL') {
    parts.push(`Status: ${ORDER_STATUS_ID[filters.status] || filters.status}`);
  }
  if (filters?.paymentStatus && filters.paymentStatus !== 'ALL') {
    parts.push(`Bayar: ${PAY_STATUS_ID[filters.paymentStatus] || filters.paymentStatus}`);
  }
  if (filters?.cashier) {
    parts.push(`Kasir: ${filters.cashier}`);
  }
  if (period?.compareMode && period.compareMode !== 'none' && period?.compareStart) {
    parts.push(`Pembanding: ${formatPeriodRange(period.compareStart, period.compareEnd)}`);
  }
  return parts.join(' | ');
}

function styleBanner(ws, colCount, wb, logoBuffer, { period, filters, meta, exportedBy }) {
  const isSim = meta?.mode === 'simulation' || meta?.isSimulation;
  const presetLabel = PRESET_LABELS[String(period?.preset || 'THIS_MONTH').toUpperCase()] || 'Bulan Ini';
  const periodLabel = `${presetLabel} (${formatPeriodRange(period?.start, period?.end)})`;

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
  ws.getCell(2, 2).value = isSim ? 'LAPORAN TRANSAKSI [MODE SIMULASI]' : 'LAPORAN TRANSAKSI';
  ws.getCell(2, 2).font = { name: 'Calibri', size: 12, bold: true, color: { argb: COLORS.WHITE } };
  ws.getCell(2, 2).alignment = { vertical: 'middle', horizontal: 'left' };

  ws.mergeCells(3, 2, 3, colCount);
  ws.getCell(3, 2).value = `Periode: ${periodLabel} | Mode: ${isSim ? 'Simulasi' : 'Produksi'} | Diekspor oleh: ${exportedBy} | ${formatWibNow()}`;
  ws.getCell(3, 2).font = { name: 'Calibri', size: 9.5, color: { argb: 'FFCBD5E1' } };
  ws.getCell(3, 2).alignment = { vertical: 'middle', horizontal: 'left' };

  if (logoBuffer) {
    const logoId = wb.addImage({ buffer: logoBuffer, extension: 'png' });
    ws.addImage(logoId, { tl: { col: 0.15, row: 0.15 }, ext: { width: 52, height: 52 } });
  }

  ws.getRow(4).height = 20;
  ws.mergeCells(4, 1, 4, colCount);
  const fCell = ws.getCell(4, 1);
  fCell.value = `Filter Diterapkan: ${buildFilterSummary(filters, period)}`;
  fCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: COLORS.DEEP_EMERALD } };
  fCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_EMERALD } };
  fCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  for (let c = 1; c <= colCount; c++) {
    ws.getCell(4, c).border = { bottom: { style: 'medium', color: { argb: COLORS.GOLD_BRAND } } };
  }
}

function styleTableHeader(ws, rowIdx, headers, bgArgb = COLORS.DEEP_EMERALD) {
  const row = ws.getRow(rowIdx);
  row.height = 24;
  headers.forEach((h, idx) => {
    const cell = row.getCell(idx + 1);
    cell.value = h.label;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
    cell.alignment = { vertical: 'middle', horizontal: h.align || 'left', wrapText: true };
    cell.border = THIN_BORDER;
  });
}

function styleSectionTitle(ws, rowIdx, colCount, title) {
  ws.getRow(rowIdx).height = 22;
  ws.mergeCells(rowIdx, 1, rowIdx, colCount);
  const cell = ws.getCell(rowIdx, 1);
  cell.value = title;
  cell.font = { name: 'Calibri', size: 11.5, bold: true, color: { argb: COLORS.DARK_BRAND } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.GRAY_LIGHT } };
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  for (let c = 1; c <= colCount; c++) {
    ws.getCell(rowIdx, c).border = { bottom: { style: 'thin', color: { argb: COLORS.EMERALD } } };
  }
}

function addFooterRow(ws, rowIdx, colCount) {
  ws.getRow(rowIdx).height = 18;
  ws.mergeCells(rowIdx, 1, rowIdx, colCount);
  const c = ws.getCell(rowIdx, 1);
  c.value = `Mie Elon Musk Omnichannel POS • Dicetak ${formatWibNow()} • Zona Waktu Asia/Jakarta (WIB)`;
  c.font = { name: 'Calibri', size: 8.5, italic: true, color: { argb: COLORS.MUTED } };
  c.alignment = { vertical: 'middle', horizontal: 'right' };
}

export async function buildTransaksiWorkbook({
  period = {},
  filters = {},
  meta = {},
  data = {},
  exportedBy = 'Administrator POS',
  logoBuffer = null,
}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Mie Elon Musk Omnichannel POS';
  wb.created = new Date();

  const k = data?.kpis || {};
  const trend = Array.isArray(data?.trend) ? data.trend : [];
  const orderDist = Array.isArray(data?.orderStatusDistribution) ? data.orderStatusDistribution : [];
  const payDist = Array.isArray(data?.paymentStatusDistribution) ? data.paymentStatusDistribution : [];
  const cancellation = data?.cancellationAnalysis || {};
  const cancelReasons = Array.isArray(cancellation.reasons) ? cancellation.reasons : [];
  const cancelActors = Array.isArray(cancellation.actors) ? cancellation.actors : [];
  const rows = Array.isArray(data?.table?.rows) ? data.table.rows : [];
  const cancelledRows = rows.filter((r) => r.orderStatus === 'CANCELLED');

  /* ========================================================================
   * WORKSHEET 1: 01_Ringkasan
   * ======================================================================== */
  const ws1 = wb.addWorksheet('01_Ringkasan', {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws1.columns = [
    { width: 12 }, { width: 22 }, { width: 14 }, { width: 14 },
    { width: 14 }, { width: 14 }, { width: 14 }, { width: 16 },
    { width: 18 }, { width: 14 }, { width: 14 }, { width: 14 },
  ];
  styleBanner(ws1, 12, wb, logoBuffer, { period, filters, meta, exportedBy });

  // A. Ringkasan Utama
  styleSectionTitle(ws1, 6, 12, 'A. RINGKASAN UTAMA TRANSAKSI');
  const kpiCards = [
    { label: 'Total Transaksi', val: Number(k.total || 0), fmt: FMT_INT, bg: COLORS.SOFT_BLUE, fg: COLORS.ROYAL_BLUE },
    { label: 'Transaksi Berhasil', val: Number(k.completed || 0), fmt: FMT_INT, bg: COLORS.SOFT_EMERALD, fg: COLORS.DEEP_EMERALD },
    { label: 'Transaksi Dalam Proses', val: Number(k.inProcess || 0), fmt: FMT_INT, bg: COLORS.SOFT_BLUE, fg: COLORS.SOLID_BLUE },
    { label: 'Transaksi Dibatalkan', val: Number(k.cancelled || 0), fmt: FMT_INT, bg: COLORS.SOFT_RED, fg: COLORS.DEEP_RED },
    { label: 'Transaksi Belum Dibayar', val: Number(k.unpaid || 0), fmt: FMT_INT, bg: COLORS.SOFT_VIOLET, fg: COLORS.VIOLET },
    { label: 'Tingkat Pembatalan', val: Number(k.cancelledPct || 0) / 100, fmt: FMT_PCT, bg: COLORS.SOFT_RED, fg: COLORS.DEEP_RED },
    { label: 'Potensi Penjualan Tidak Terealisasi', val: Number(k.cancelledAmount || 0), fmt: FMT_CURRENCY, bg: COLORS.GRAY_LIGHT, fg: COLORS.TEXT_PRIMARY },
  ];
  styleTableHeader(ws1, 7, [
    { label: 'No', align: 'center' },
    { label: 'Indikator Utama', align: 'left' },
    { label: 'Nilai', align: 'right' },
    { label: 'Keterangan Bisnis', align: 'left' },
  ]);
  ws1.mergeCells(7, 4, 7, 12);

  const kpiNotes = [
    'Seluruh pesanan dalam periode & filter aktif (tanpa duplikasi join item)',
    'Pesanan berstatus selesai (COMPLETED)',
    'Pesanan aktif berstatus Dimasak / Siap Saji (COOKING / READY)',
    'Pesanan dibatalkan (CANCELLED), tidak masuk pendapatan',
    'Dimensi status pembayaran belum lunas (tidak dijumlahkan ke status pesanan)',
    'Rasio pesanan dibatalkan terhadap total pesanan periode aktif',
    'Total nominal historis pesanan dibatalkan (bukan kerugian bersih / refund)',
  ];
  kpiCards.forEach((item, idx) => {
    const r = 8 + idx;
    ws1.getRow(r).height = 20;
    ws1.mergeCells(r, 4, r, 12);
    ws1.getCell(r, 1).value = idx + 1;
    ws1.getCell(r, 1).alignment = { horizontal: 'center', vertical: 'middle' };
    ws1.getCell(r, 2).value = item.label;
    ws1.getCell(r, 2).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
    ws1.getCell(r, 3).value = item.val;
    ws1.getCell(r, 3).numFmt = item.fmt;
    ws1.getCell(r, 3).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: item.fg } };
    ws1.getCell(r, 3).alignment = { horizontal: 'right', vertical: 'middle' };
    ws1.getCell(r, 4).value = kpiNotes[idx];
    ws1.getCell(r, 4).font = { name: 'Calibri', size: 9.5, color: { argb: COLORS.MUTED } };
    for (let c = 1; c <= 12; c++) {
      ws1.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
      ws1.getCell(r, c).border = THIN_BORDER;
    }
    ws1.getCell(r, 3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: item.bg } };
  });

  // B. Tren dan Distribusi Transaksi (Charts placed cleanly in rows 17-30, zero overlap)
  styleSectionTitle(ws1, 16, 12, 'B. TREN DAN DISTRIBUSI TRANSAKSI');
  for (let r = 17; r <= 31; r++) ws1.getRow(r).height = 18;
  const [trendPng, orderDonutPng, payDonutPng] = await Promise.all([
    renderTxGroupedBarChartPng(trend),
    renderTxDonutChartPng('Distribusi Status Pesanan', orderDist, 'Total Pesanan', String(k.total || 0)),
    renderTxDonutChartPng('Distribusi Status Pembayaran', payDist, 'Tingkat Lunas', `${Number(k.paidPct || 0).toFixed(1)}%`),
  ]);
  if (trendPng) {
    const imgId = wb.addImage({ buffer: trendPng, extension: 'png' });
    ws1.addImage(imgId, { tl: { col: 0.1, row: 16.2 }, ext: { width: 430, height: 190 } });
  }
  if (orderDonutPng) {
    const imgId = wb.addImage({ buffer: orderDonutPng, extension: 'png' });
    ws1.addImage(imgId, { tl: { col: 5.1, row: 16.2 }, ext: { width: 295, height: 175 } });
  }
  if (payDonutPng) {
    const imgId = wb.addImage({ buffer: payDonutPng, extension: 'png' });
    ws1.addImage(imgId, { tl: { col: 8.6, row: 16.2 }, ext: { width: 295, height: 175 } });
  }

  // C. Analisis Pembatalan
  styleSectionTitle(ws1, 32, 12, 'C. ANALISIS PEMBATALAN TRANSAKSI');
  for (let r = 33; r <= 44; r++) ws1.getRow(r).height = 18;
  const [cancelBarPng, cancelReasonPng] = await Promise.all([
    renderTxCancelBarChartPng(cancellation.trend || []),
    renderTxCancelReasonsBarPng(cancelReasons),
  ]);
  if (cancelBarPng) {
    const imgId = wb.addImage({ buffer: cancelBarPng, extension: 'png' });
    ws1.addImage(imgId, { tl: { col: 0.1, row: 32.2 }, ext: { width: 380, height: 180 } });
  }
  if (cancelReasonPng) {
    const imgId = wb.addImage({ buffer: cancelReasonPng, extension: 'png' });
    ws1.addImage(imgId, { tl: { col: 4.5, row: 32.2 }, ext: { width: 380, height: 180 } });
  }

  // Pihak yang Membatalkan mini table on cols I:L (9..12), rows 33..37
  styleTableHeader(ws1, 33, [
    { label: 'Pihak Pembatal', align: 'left' },
    { label: 'Jumlah', align: 'right' },
    { label: '%', align: 'right' },
  ], COLORS.DEEP_RED);
  // Adjust headers to cols 9..12
  ws1.getCell(33, 1).value = null; ws1.getCell(33, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.WHITE } }; ws1.getCell(33, 1).border = {};
  ws1.getCell(33, 2).value = null; ws1.getCell(33, 2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.WHITE } }; ws1.getCell(33, 2).border = {};
  ws1.getCell(33, 3).value = null; ws1.getCell(33, 3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.WHITE } }; ws1.getCell(33, 3).border = {};
  ws1.mergeCells(33, 9, 33, 10);
  [
    { c: 9, l: 'Pihak Pembatal', a: 'left' },
    { c: 11, l: 'Jumlah', a: 'right' },
    { c: 12, l: 'Persentase', a: 'right' },
  ].forEach((h) => {
    for (let col = h.c; col <= (h.c === 9 ? 10 : h.c); col++) {
      ws1.getCell(33, col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.DEEP_RED } };
      ws1.getCell(33, col).border = THIN_BORDER;
    }
    ws1.getCell(33, h.c).value = h.l;
    ws1.getCell(33, h.c).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.WHITE } };
    ws1.getCell(33, h.c).alignment = { horizontal: h.a, vertical: 'middle' };
  });
  cancelActors.forEach((a, idx) => {
    const r = 34 + idx;
    ws1.mergeCells(r, 9, r, 10);
    ws1.getCell(r, 9).value = a.label;
    ws1.getCell(r, 9).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.TEXT_PRIMARY } };
    ws1.getCell(r, 11).value = Number(a.count || 0);
    ws1.getCell(r, 11).numFmt = FMT_INT;
    ws1.getCell(r, 11).alignment = { horizontal: 'right', vertical: 'middle' };
    ws1.getCell(r, 12).value = Number(a.pct || 0) / 100;
    ws1.getCell(r, 12).numFmt = FMT_PCT;
    ws1.getCell(r, 12).alignment = { horizontal: 'right', vertical: 'middle' };
    for (let col = 9; col <= 12; col++) {
      ws1.getCell(r, col).border = THIN_BORDER;
      ws1.getCell(r, col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
    }
  });

  // D. Ringkasan Transaksi Berdasarkan Periode
  const dStartRow = 46;
  styleSectionTitle(ws1, dStartRow, 12, 'D. RINGKASAN TRANSAKSI BERDASARKAN PERIODE');
  const periodHeaders = [
    { label: 'No', align: 'center' },
    { label: 'Tanggal / Interval (WIB)', align: 'left' },
    { label: 'Total Transaksi', align: 'right' },
    { label: 'Berhasil', align: 'right' },
    { label: 'Dalam Proses', align: 'right' },
    { label: 'Dibatalkan', align: 'right' },
    { label: 'Belum Dibayar', align: 'right' },
    { label: 'Tingkat Pembatalan', align: 'right' },
    { label: 'Nominal Pesanan Batal', align: 'right' },
  ];
  const dHdrRow = dStartRow + 1;
  styleTableHeader(ws1, dHdrRow, periodHeaders, COLORS.DEEP_EMERALD);

  const firstDataR = dHdrRow + 1;
  trend.forEach((t, idx) => {
    const r = firstDataR + idx;
    ws1.getRow(r).height = 19;
    ws1.getCell(r, 1).value = idx + 1;
    ws1.getCell(r, 1).alignment = { horizontal: 'center', vertical: 'middle' };
    ws1.getCell(r, 2).value = t.date || t.label;
    ws1.getCell(r, 3).value = { formula: `SUM(D${r}:F${r})`, result: Number(t.total || 0) };
    ws1.getCell(r, 3).numFmt = FMT_INT;
    ws1.getCell(r, 4).value = Number(t.completed || 0);
    ws1.getCell(r, 4).numFmt = FMT_INT;
    ws1.getCell(r, 5).value = Number(t.inProcess || 0);
    ws1.getCell(r, 5).numFmt = FMT_INT;
    ws1.getCell(r, 6).value = Number(t.cancelled || 0);
    ws1.getCell(r, 6).numFmt = FMT_INT;
    ws1.getCell(r, 7).value = Number(t.unpaid || 0);
    ws1.getCell(r, 7).numFmt = FMT_INT;
    ws1.getCell(r, 8).value = { formula: `IF(C${r}>0,F${r}/C${r},0)`, result: Number(t.total || 0) > 0 ? Number(t.cancelled || 0) / Number(t.total) : 0 };
    ws1.getCell(r, 8).numFmt = FMT_PCT;
    ws1.getCell(r, 9).value = Number(t.cancelledAmount || 0);
    ws1.getCell(r, 9).numFmt = FMT_CURRENCY;

    for (let c = 1; c <= 9; c++) {
      ws1.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
      ws1.getCell(r, c).border = THIN_BORDER;
      if (c >= 3) ws1.getCell(r, c).alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  const lastDataR = Math.max(firstDataR, firstDataR + trend.length - 1);
  const totRow = firstDataR + trend.length;
  ws1.getRow(totRow).height = 22;
  ws1.getCell(totRow, 2).value = 'TOTAL PERIODE';
  if (trend.length > 0) {
    ['C', 'D', 'E', 'F', 'G', 'I'].forEach((colLetter, idx) => {
      const colNum = [3, 4, 5, 6, 7, 9][idx];
      ws1.getCell(totRow, colNum).value = { formula: `SUM(${colLetter}${firstDataR}:${colLetter}${lastDataR})` };
      ws1.getCell(totRow, colNum).numFmt = colNum === 9 ? FMT_CURRENCY : FMT_INT;
      ws1.getCell(totRow, colNum).alignment = { horizontal: 'right', vertical: 'middle' };
    });
    ws1.getCell(totRow, 8).value = { formula: `IF(C${totRow}>0,F${totRow}/C${totRow},0)` };
    ws1.getCell(totRow, 8).numFmt = FMT_PCT;
    ws1.getCell(totRow, 8).alignment = { horizontal: 'right', vertical: 'middle' };
  }
  for (let c = 1; c <= 9; c++) {
    ws1.getCell(totRow, c).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.DEEP_EMERALD } };
    ws1.getCell(totRow, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.HIGHLIGHT_EMERALD } };
    ws1.getCell(totRow, c).border = TOTAL_BORDER;
  }
  addFooterRow(ws1, totRow + 2, 12);
  ws1.pageSetup.printArea = `A1:L${totRow + 2}`;

  /* ========================================================================
   * WORKSHEET 2: 02_Transaksi
   * ======================================================================== */
  const ws2 = wb.addWorksheet('02_Transaksi', {
    views: [{ showGridLines: false, state: 'frozen', ySplit: 6 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws2.columns = [
    { width: 7 }, { width: 24 }, { width: 13 }, { width: 11 },
    { width: 14 }, { width: 11 }, { width: 22 }, { width: 13 },
    { width: 15 }, { width: 18 }, { width: 17 }, { width: 16 },
  ];
  styleBanner(ws2, 12, wb, logoBuffer, { period, filters, meta, exportedBy });
  const txHeaders = [
    { label: 'No', align: 'center' },
    { label: 'Nomor Pesanan', align: 'left' },
    { label: 'Tanggal', align: 'center' },
    { label: 'Jam (WIB)', align: 'center' },
    { label: 'Jenis Pesanan', align: 'left' },
    { label: 'No. Meja', align: 'center' },
    { label: 'Nama Kasir', align: 'left' },
    { label: 'Jml Produk', align: 'right' },
    { label: 'Metode Bayar', align: 'center' },
    { label: 'Total Nominal', align: 'right' },
    { label: 'Status Pembayaran', align: 'center' },
    { label: 'Status Pesanan', align: 'center' },
  ];
  styleTableHeader(ws2, 6, txHeaders, COLORS.DEEP_EMERALD);
  ws2.autoFilter = { from: 'A6', to: 'L6' };

  rows.forEach((r, idx) => {
    const rowIdx = 7 + idx;
    const row = ws2.getRow(rowIdx);
    row.height = 20;
    const payLabel = PAY_STATUS_ID[r.paymentStatus] || r.paymentStatus;
    const ordLabel = ORDER_STATUS_ID[r.orderStatus] || r.orderStatus;
    row.values = [
      idx + 1,
      sanitizeExcelText(r.orderId),
      r.dateOnly || String(r.createdAt || '').slice(0, 10),
      r.timeOnly || String(r.createdAt || '').slice(11, 16),
      r.orderType,
      r.orderType === 'Dine In' && r.tableNumber !== '-' ? r.tableNumber : '-',
      sanitizeExcelText(r.cashier),
      Number(r.itemCount || 0),
      r.paymentMethod,
      Number(r.totalAmount || 0),
      payLabel,
      ordLabel,
    ];
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(4).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(6).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(8).numFmt = FMT_INT;
    row.getCell(8).alignment = { horizontal: 'right', vertical: 'middle' };
    row.getCell(9).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(10).numFmt = FMT_CURRENCY;
    row.getCell(10).alignment = { horizontal: 'right', vertical: 'middle' };
    row.getCell(11).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(12).alignment = { horizontal: 'center', vertical: 'middle' };

    for (let c = 1; c <= 12; c++) {
      row.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
      row.getCell(c).border = THIN_BORDER;
    }
    if (r.paymentStatus === 'PAID') {
      row.getCell(11).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_BLUE } };
      row.getCell(11).font = { bold: true, color: { argb: COLORS.ROYAL_BLUE } };
    } else {
      row.getCell(11).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_VIOLET } };
      row.getCell(11).font = { bold: true, color: { argb: COLORS.VIOLET } };
    }
    if (r.orderStatus === 'COMPLETED') {
      row.getCell(12).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_EMERALD } };
      row.getCell(12).font = { bold: true, color: { argb: COLORS.DEEP_EMERALD } };
    } else if (r.orderStatus === 'CANCELLED') {
      row.getCell(12).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_RED } };
      row.getCell(12).font = { bold: true, color: { argb: COLORS.DEEP_RED } };
    } else {
      row.getCell(12).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_BLUE } };
      row.getCell(12).font = { bold: true, color: { argb: COLORS.SOLID_BLUE } };
    }
  });

  // Conditional formatting rules for status columns
  if (rows.length > 0) {
    const endR = 6 + rows.length;
    ws2.addConditionalFormatting({
      ref: `L7:L${endR}`,
      rules: [
        { type: 'containsText', operator: 'containsText', text: 'Selesai', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: COLORS.SOFT_EMERALD } } } },
        { type: 'containsText', operator: 'containsText', text: 'Dibatalkan', style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: COLORS.SOFT_RED } } } },
      ],
    });
  }

  const txSumRow = 7 + rows.length;
  ws2.getRow(txSumRow).height = 22;
  ws2.getCell(txSumRow, 2).value = `RINGKASAN (${rows.length} transaksi)`;
  if (rows.length > 0) {
    ws2.getCell(txSumRow, 8).value = { formula: `SUM(H7:H${txSumRow - 1})` };
    ws2.getCell(txSumRow, 8).numFmt = FMT_INT;
    ws2.getCell(txSumRow, 8).alignment = { horizontal: 'right', vertical: 'middle' };
    ws2.getCell(txSumRow, 10).value = { formula: `SUMIF(L7:L${txSumRow - 1},"<>Dibatalkan",J7:J${txSumRow - 1})` };
    ws2.getCell(txSumRow, 10).numFmt = FMT_CURRENCY;
    ws2.getCell(txSumRow, 10).alignment = { horizontal: 'right', vertical: 'middle' };
  }
  for (let c = 1; c <= 12; c++) {
    ws2.getCell(txSumRow, c).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.DEEP_EMERALD } };
    ws2.getCell(txSumRow, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.HIGHLIGHT_EMERALD } };
    ws2.getCell(txSumRow, c).border = TOTAL_BORDER;
  }
  addFooterRow(ws2, txSumRow + 2, 12);
  ws2.pageSetup.printArea = `A1:L${txSumRow + 2}`;

  /* ========================================================================
   * WORKSHEET 3: 03_Detail_Pesanan
   * ======================================================================== */
  const ws3 = wb.addWorksheet('03_Detail_Pesanan', {
    views: [{ showGridLines: false, state: 'frozen', ySplit: 6 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws3.columns = [
    { width: 24 }, { width: 17 }, { width: 28 }, { width: 14 },
    { width: 11 }, { width: 18 }, { width: 18 }, { width: 26 }, { width: 16 },
  ];
  styleBanner(ws3, 9, wb, logoBuffer, { period, filters, meta, exportedBy });
  styleTableHeader(ws3, 6, [
    { label: 'Nomor Pesanan', align: 'left' },
    { label: 'Tanggal Transaksi', align: 'center' },
    { label: 'Nama Menu', align: 'left' },
    { label: 'Kategori', align: 'left' },
    { label: 'Kuantitas', align: 'right' },
    { label: 'Harga Satuan Historis', align: 'right' },
    { label: 'Subtotal', align: 'right' },
    { label: 'Catatan Pesanan', align: 'left' },
    { label: 'Status Pesanan', align: 'center' },
  ], COLORS.DEEP_EMERALD);
  ws3.autoFilter = { from: 'A6', to: 'I6' };

  let detailRowIdx = 7;
  let orderGroupToggle = 0;
  rows.forEach((r) => {
    const items = Array.isArray(r.items) ? r.items : [];
    const ordLabel = ORDER_STATUS_ID[r.orderStatus] || r.orderStatus;
    orderGroupToggle++;
    items.forEach((it, itemIdx) => {
      const row = ws3.getRow(detailRowIdx);
      row.height = 19;
      if (items.length > 1 && itemIdx > 0) {
        row.outlineLevel = 1;
      }
      const noteText = [it.variants?.join(', '), it.notes || r.notes].filter(Boolean).join(' • ');
      row.values = [
        sanitizeExcelText(r.orderId),
        r.createdAt || '',
        sanitizeExcelText(it.name),
        it.category || 'Lainnya',
        Number(it.quantity || 0),
        Number(it.unitPrice || 0),
        { formula: `E${detailRowIdx}*F${detailRowIdx}`, result: Number(it.subtotal || 0) },
        sanitizeExcelText(noteText || '-'),
        ordLabel,
      ];
      row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
      row.getCell(5).numFmt = FMT_INT;
      row.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' };
      row.getCell(6).numFmt = FMT_CURRENCY;
      row.getCell(6).alignment = { horizontal: 'right', vertical: 'middle' };
      row.getCell(7).numFmt = FMT_CURRENCY;
      row.getCell(7).alignment = { horizontal: 'right', vertical: 'middle' };
      row.getCell(8).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      row.getCell(9).alignment = { horizontal: 'center', vertical: 'middle' };

      for (let c = 1; c <= 9; c++) {
        row.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: orderGroupToggle % 2 === 0 ? COLORS.ZEBRA : COLORS.WHITE } };
        row.getCell(c).border = THIN_BORDER;
      }
      detailRowIdx++;
    });
  });

  ws3.getRow(detailRowIdx).height = 22;
  ws3.mergeCells(detailRowIdx, 1, detailRowIdx, 4);
  ws3.getCell(detailRowIdx, 1).value = 'TOTAL ITEM PESANAN (Untuk rincian item; tidak menduplikasi total pendapatan transaksi)';
  if (detailRowIdx > 7) {
    ws3.getCell(detailRowIdx, 5).value = { formula: `SUM(E7:E${detailRowIdx - 1})` };
    ws3.getCell(detailRowIdx, 5).numFmt = FMT_INT;
    ws3.getCell(detailRowIdx, 5).alignment = { horizontal: 'right', vertical: 'middle' };
    ws3.getCell(detailRowIdx, 7).value = { formula: `SUMIF(I7:I${detailRowIdx - 1},"<>Dibatalkan",G7:G${detailRowIdx - 1})` };
    ws3.getCell(detailRowIdx, 7).numFmt = FMT_CURRENCY;
    ws3.getCell(detailRowIdx, 7).alignment = { horizontal: 'right', vertical: 'middle' };
  }
  for (let c = 1; c <= 9; c++) {
    ws3.getCell(detailRowIdx, c).font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: COLORS.DEEP_EMERALD } };
    ws3.getCell(detailRowIdx, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.HIGHLIGHT_EMERALD } };
    ws3.getCell(detailRowIdx, c).border = TOTAL_BORDER;
  }
  addFooterRow(ws3, detailRowIdx + 2, 9);
  ws3.pageSetup.printArea = `A1:I${detailRowIdx + 2}`;

  /* ========================================================================
   * WORKSHEET 4: 04_Pembatalan
   * ======================================================================== */
  const ws4 = wb.addWorksheet('04_Pembatalan', {
    views: [{ showGridLines: false, state: 'frozen', ySplit: 6 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws4.columns = [
    { width: 24 }, { width: 19 }, { width: 19 }, { width: 14 },
    { width: 18 }, { width: 32 }, { width: 24 }, { width: 20 }, { width: 20 },
  ];
  styleBanner(ws4, 9, wb, logoBuffer, { period, filters, meta, exportedBy });
  styleTableHeader(ws4, 6, [
    { label: 'Nomor Pesanan', align: 'left' },
    { label: 'Waktu Pemesanan (WIB)', align: 'center' },
    { label: 'Waktu Pembatalan (WIB)', align: 'center' },
    { label: 'Jenis Pesanan', align: 'left' },
    { label: 'Pihak Pembatal', align: 'center' },
    { label: 'Alasan Pembatalan', align: 'left' },
    { label: 'Keterangan Tambahan', align: 'left' },
    { label: 'Status Sebelum Batal', align: 'center' },
    { label: 'Nominal Pesanan Batal', align: 'right' },
  ], COLORS.DEEP_RED);
  ws4.autoFilter = { from: 'A6', to: 'I6' };

  cancelledRows.forEach((r, idx) => {
    const rowIdx = 7 + idx;
    const row = ws4.getRow(rowIdx);
    row.height = 20;
    row.values = [
      sanitizeExcelText(r.orderId),
      r.createdAt || 'Tidak Tercatat',
      r.cancelledAt || 'Tidak Tercatat',
      r.orderType,
      r.cancelledBy || 'Tidak Tercatat',
      sanitizeExcelText(r.cancelReason || 'Tidak Tercatat'),
      sanitizeExcelText(r.cancelNote || 'Tidak Tercatat'),
      r.previousStatus || 'Tidak Tercatat',
      Number(r.totalAmount || 0),
    ];
    row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(5).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(6).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    row.getCell(7).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    row.getCell(8).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(9).numFmt = FMT_CURRENCY;
    row.getCell(9).alignment = { horizontal: 'right', vertical: 'middle' };

    for (let c = 1; c <= 9; c++) {
      row.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? COLORS.WHITE : COLORS.ZEBRA } };
      row.getCell(c).border = THIN_BORDER;
    }
  });

  const cTotRow = 7 + cancelledRows.length;
  ws4.getRow(cTotRow).height = 22;
  ws4.mergeCells(cTotRow, 1, cTotRow, 8);
  ws4.getCell(cTotRow, 1).value = `TOTAL POTENSI PENJUALAN TIDAK TEREALISASI (${cancelledRows.length} pesanan dibatalkan)`;
  if (cancelledRows.length > 0) {
    ws4.getCell(cTotRow, 9).value = { formula: `SUM(I7:I${cTotRow - 1})` };
    ws4.getCell(cTotRow, 9).numFmt = FMT_CURRENCY;
    ws4.getCell(cTotRow, 9).alignment = { horizontal: 'right', vertical: 'middle' };
  } else {
    ws4.getCell(cTotRow, 9).value = 0;
    ws4.getCell(cTotRow, 9).numFmt = FMT_CURRENCY;
  }
  for (let c = 1; c <= 9; c++) {
    ws4.getCell(cTotRow, c).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.DEEP_RED } };
    ws4.getCell(cTotRow, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.SOFT_RED } };
    ws4.getCell(cTotRow, c).border = {
      top: { style: 'thin', color: { argb: COLORS.SOLID_RED } },
      bottom: { style: 'double', color: { argb: COLORS.DEEP_RED } },
      left: { style: 'thin', color: { argb: COLORS.BORDER } },
      right: { style: 'thin', color: { argb: COLORS.BORDER } },
    };
  }
  addFooterRow(ws4, cTotRow + 2, 9);
  ws4.pageSetup.printArea = `A1:I${cTotRow + 2}`;

  return wb;
}
