"use client";

import ExcelJS from 'exceljs';
import { buildRingkasanWorkbook, buildRingkasanFilename } from './ringkasan-excel-export';
import { buildRingkasanCsvContent, buildRingkasanReportFilename } from './ringkasan-csv-export';
import { buildRingkasanPdfBytes } from './ringkasan-pdf-export';
import { buildPenjualanWorkbook, buildPenjualanFilename } from './penjualan-excel-export';
import { buildPenjualanCsvContent } from './penjualan-csv-export';
import { buildPenjualanPdfBytes } from './penjualan-pdf-export';
import { buildTransaksiWorkbook, buildTransaksiFilename } from './transaksi-excel-export';
import { buildTransaksiCsvContent } from './transaksi-csv-export';
import { buildTransaksiPdfBytes } from './transaksi-pdf-export';

import { loadLogoJpegBytes, triggerDownload } from './report-formatters';

function formatWibNow() {
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date()) + ' WIB'
  );
}

function formatCurrency(val) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val || 0));
}

function buildFilename(tab, period, ext) {
  const safeTab = String(tab || 'laporan').replace(/[^a-z0-9_-]/gi, '-').toLowerCase();
  const start = period?.start || 'start';
  const end = period?.end || 'end';
  return `mie-elon-musk-${safeTab}-${start}_sd_${end}.${ext}`;
}

/* ============================================================================
 * A. EXPORT EXCEL (.xlsx) via ExcelJS
 * ============================================================================ */
export async function exportAnalyticsExcel({
  tabTitle,
  tabKey,
  period,
  filterSummary,
  kpis = [],
  columns = [],
  rows = [],
}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Mie Elon Musk Omnichannel POS';
  wb.created = new Date();

  const sheetName = String(tabTitle || 'Laporan').slice(0, 31).replace(/[\\/*?:[\]]/g, '');
  const ws = wb.addWorksheet(sheetName, {
    pageSetup: { paperSize: 9, orientation: columns.length > 6 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  // Title & Branding
  const colCount = Math.max(2, columns.length);
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = 'MIE ELON MUSK — OMNICHANNEL POS';
  titleCell.font = { bold: true, size: 14, color: { argb: 'FFFFC903' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 28;

  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = tabTitle;
  subCell.font = { bold: true, size: 11, color: { argb: 'FF0F172A' } };
  ws.getRow(2).height = 20;

  ws.addRow(['Periode (WIB)', `${period?.start || '-'} s/d ${period?.end || '-'}`]);
  ws.addRow(['Waktu Export', formatWibNow()]);
  ws.addRow(['Filter Aktif', filterSummary || 'Semua Data']);
  ws.addRow([]);

  // KPI Summary
  if (kpis.length > 0) {
    const kpiHeader = ws.addRow(['Ringkasan Statistik', 'Nilai']);
    kpiHeader.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    });
    kpis.forEach((k) => {
      const r = ws.addRow([k.label, typeof k.rawValue === 'number' ? k.rawValue : String(k.displayValue ?? '—')]);
      if (k.isCurrency && typeof k.rawValue === 'number') {
        r.getCell(2).numFmt = '"Rp "#,##0';
      }
      r.getCell(1).font = { bold: true };
    });
    ws.addRow([]);
  }

  // Table Header
  const headerRow = ws.addRow(columns.map((c) => c.label));
  const headerRowIdx = headerRow.number;
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC903' } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  // Table Data Rows
  rows.forEach((row) => {
    const vals = columns.map((col) => {
      const raw = row[col.key];
      if (col.type === 'currency' || col.type === 'number') {
        return raw === null || raw === undefined ? null : Number(raw);
      }
      return raw === null || raw === undefined || raw === '' ? '-' : String(raw);
    });
    const added = ws.addRow(vals);
    columns.forEach((col, i) => {
      const cell = added.getCell(i + 1);
      if (col.type === 'currency' && typeof cell.value === 'number') {
        cell.numFmt = '"Rp "#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (col.type === 'number' && typeof cell.value === 'number') {
        cell.numFmt = '#,##0.##';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else {
        cell.alignment = { horizontal: 'left', vertical: 'middle' };
      }
    });
  });

  // Total Row for summable columns
  const hasSummable = columns.some((c) => c.sum);
  if (hasSummable && rows.length > 0) {
    const totalVals = columns.map((col, idx) => {
      if (idx === 0) return 'TOTAL';
      if (!col.sum) return '';
      return rows.reduce((acc, r) => acc + (Number(r[col.key]) || 0), 0);
    });
    const totalRow = ws.addRow(totalVals);
    totalRow.eachCell((cell, colIdx) => {
      const col = columns[colIdx - 1];
      cell.font = { bold: true, color: { argb: 'FF0F172A' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
      if (col?.type === 'currency' && typeof cell.value === 'number') {
        cell.numFmt = '"Rp "#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      }
    });
  }

  // Auto Filter & Freeze Panes & Print Area
  ws.autoFilter = {
    from: { row: headerRowIdx, column: 1 },
    to: { row: headerRowIdx + rows.length, column: columns.length },
  };
  ws.views = [{ state: 'frozen', ySplit: headerRowIdx }];
  ws.pageSetup.printArea = `A1:${ws.getColumn(columns.length).letter}${ws.lastRow.number}`;

  // Proportional Column Widths
  columns.forEach((col, idx) => {
    const maxLen = Math.max(
      col.label.length + 4,
      ...rows.slice(0, 100).map((r) => String(r[col.key] ?? '').length + 3),
      14
    );
    ws.getColumn(idx + 1).width = Math.min(38, maxLen);
  });

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    buildFilename(tabKey, period, 'xlsx')
  );
}

/* ============================================================================
 * B. EXPORT CSV (.csv) with UTF-8 BOM & Formula Injection Protection
 * ============================================================================ */
function sanitizeCsvCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '';
  let str = String(val);
  // Prevent CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAnalyticsCsv({ tabKey, period, columns = [], rows = [] }) {
  const headerLine = columns.map((c) => sanitizeCsvCell(c.label)).join(',');
  const dataLines = rows.map((row) =>
    columns
      .map((col) => {
        const raw = row[col.key];
        if (col.type === 'currency' || col.type === 'number') {
          return raw === null || raw === undefined ? '' : Number(raw);
        }
        return sanitizeCsvCell(raw ?? '');
      })
      .join(',')
  );

  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
  triggerDownload(
    new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }),
    buildFilename(tabKey, period, 'csv')
  );
}

/* ============================================================================
 * C. EXPORT PDF (.pdf) Printable A4 Document
 * ============================================================================ */
function sanitizePdfText(text) {
  return String(text ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncateText(text, maxLen) {
  const str = String(text ?? '');
  return str.length > maxLen ? str.slice(0, maxLen - 2) + '..' : str;
}

export function exportAnalyticsPdf({
  tabTitle,
  tabKey,
  period,
  filterSummary,
  kpis = [],
  columns = [],
  rows = [],
}) {
  const isLandscape = columns.length > 6;
  const pageW = isLandscape ? 842 : 595;
  const pageH = isLandscape ? 595 : 842;
  const marginX = 36;
  const contentW = pageW - marginX * 2;

  const pages = [];
  let cmds = [];
  let y = pageH - 42;

  const drawText = (text, x, yPos, size = 9, bold = false, rgb = '0.06 0.09 0.16') => {
    cmds.push(`BT ${bold ? '/F2' : '/F1'} ${size} Tf ${rgb} rg ${x} ${yPos} Td (${sanitizePdfText(text)}) Tj ET`);
  };
  const drawRect = (x, yPos, w, h, rgb) => {
    cmds.push(`${rgb} rg ${x} ${yPos} ${w} ${h} re f`);
  };
  const drawLine = (x1, y1, x2, y2, gray = '0.85') => {
    cmds.push(`${gray} RG 0.5 w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  const colW = contentW / Math.max(1, columns.length);
  const drawTableHeader = () => {
    drawRect(marginX, y - 14, contentW, 18, '1 0.79 0.01');
    columns.forEach((col, i) => {
      const maxChars = Math.max(6, Math.floor(colW / 5.2));
      drawText(truncateText(col.label, maxChars), marginX + i * colW + 4, y - 9, 8, true, '0.06 0.09 0.16');
    });
    y -= 22;
  };

  const newPage = (withTableHeader = true) => {
    if (cmds.length) pages.push(cmds);
    cmds = [];
    y = pageH - 40;
    drawText(`MIE ELON MUSK  |  ${tabTitle}  (${period?.start || '-'} s/d ${period?.end || '-'})`, marginX, y, 8, true, '0.39 0.45 0.55');
    y -= 14;
    if (withTableHeader && columns.length > 0) {
      drawTableHeader();
    }
  };

  // Page 1 Header Banner
  drawRect(marginX, y - 28, contentW, 38, '0.04 0.06 0.10');
  drawText('MIE ELON MUSK - OMNICHANNEL POS', marginX + 12, y - 6, 12, true, '1 0.79 0.01');
  drawText(`${tabTitle}  |  Periode: ${period?.start || '-'} s/d ${period?.end || '-'} (WIB)`, marginX + 12, y - 21, 8.5, false, '0.9 0.92 0.96');
  y -= 44;

  drawText(`Dibuat: ${formatWibNow()}  |  Filter: ${truncateText(filterSummary || 'Semua Data', 90)}`, marginX, y, 8, false, '0.39 0.45 0.55');
  y -= 18;

  // KPIs
  if (kpis.length > 0) {
    drawText('RINGKASAN STATISTIK', marginX, y, 9.5, true);
    y -= 12;
    drawLine(marginX, y + 4, pageW - marginX, y + 4);
    kpis.forEach((k, idx) => {
      const col = idx % 2;
      const x = marginX + col * (contentW / 2);
      drawText(`${k.label}:`, x, y - 6, 8.5, false, '0.35 0.41 0.51');
      drawText(String(k.displayValue ?? '—'), x + 135, y - 6, 9, true);
      if (col === 1 || idx === kpis.length - 1) y -= 15;
    });
    y -= 10;
  }

  // Table
  if (columns.length > 0) {
    drawText(`RINCIAN DATA (${rows.length} baris)`, marginX, y, 9.5, true);
    y -= 12;
    drawTableHeader();

    rows.forEach((row, rIdx) => {
      if (y < 46) newPage(true);
      if (rIdx % 2 === 1) {
        drawRect(marginX, y - 4, contentW, 13, '0.97 0.98 0.99');
      }
      columns.forEach((col, cIdx) => {
        let val = row[col.key];
        if (col.type === 'currency') val = val === null || val === undefined ? '-' : formatCurrency(val);
        else if (val === null || val === undefined || val === '') val = '-';
        const maxChars = Math.max(6, Math.floor(colW / 4.8));
        drawText(truncateText(val, maxChars), marginX + cIdx * colW + 4, y, 7.5);
      });
      y -= 13;
    });
  }

  pages.push(cmds);
  const totalPages = pages.length;

  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesId = addObj('');

  const pageIds = pages.map((pageCmds, idx) => {
    const footer = [
      `0.85 RG 0.5 w ${marginX} 30 m ${pageW - marginX} 30 l S`,
      `BT /F1 7.5 Tf 0.45 0.5 0.58 rg ${marginX} 18 Td (${sanitizePdfText('Mie Elon Musk POS - Dokumen Laporan Internal')}) Tj ET`,
      `BT /F1 7.5 Tf 0.45 0.5 0.58 rg ${pageW - marginX - 72} 18 Td (${sanitizePdfText(`Halaman ${idx + 1} dari ${totalPages}`)}) Tj ET`,
    ];
    const streamStr = [...pageCmds, ...footer].join('\n');
    const contentId = addObj(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream`);
    return addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
  });

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj, idx) => {
    offsets.push(pdf.length);
    pdf += `${idx + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  triggerDownload(
    new Blob([pdf], { type: 'application/pdf' }),
    buildFilename(tabKey, period, 'pdf')
  );
}

/* ============================================================================
 * D. EXPORT EXCEL (.xlsx) KHUSUS SECTION RINGKASAN (01_Ringkasan)
 * ============================================================================ */
export async function exportRingkasanSummaryExcel({
  period,
  filters,
  meta,
  data,
  exportedBy = 'Administrator POS',
}) {
  let logoBuffer = null;
  try {
    const res = await fetch('/images/icon-dinein-bowl.png');
    if (res.ok) {
      logoBuffer = await res.arrayBuffer();
    }
  } catch {
    logoBuffer = null;
  }

  const wb = await buildRingkasanWorkbook({
    period,
    filters,
    meta,
    data,
    exportedBy,
    logoBuffer,
  });

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    buildRingkasanFilename(period)
  );
}

/* ============================================================================
 * E. EXPORT CSV (.csv) KHUSUS SECTION RINGKASAN
 * ============================================================================ */
export function exportRingkasanSummaryCsv({ period, filters, meta, data }) {
  const csvContent = buildRingkasanCsvContent({ period, filters, meta, data });
  triggerDownload(
    new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }),
    buildRingkasanReportFilename(period, 'csv')
  );
}

/* ============================================================================
 * F. EXPORT PDF (.pdf) KHUSUS SECTION RINGKASAN
 * ============================================================================ */
export async function exportRingkasanSummaryPdf({
  period,
  filters,
  meta,
  data,
  exportedBy = 'Administrator POS',
  activeMetric = 'revenue',
}) {
  const logoJpeg = await loadLogoJpegBytes('/images/icon-dinein-bowl.png');
  const pdfBytes = buildRingkasanPdfBytes({
    period,
    filters,
    meta,
    data,
    exportedBy,
    activeMetric,
    logoJpeg,
  });
  triggerDownload(
    new Blob([pdfBytes], { type: 'application/pdf' }),
    buildRingkasanReportFilename(period, 'pdf')
  );
}

const SECTION_EXPORT_HANDLERS = {
  ringkasan: {
    xlsx: async ({ period, filters, meta, data, exportedBy }) => {
      await exportRingkasanSummaryExcel({ period, filters, meta, data, exportedBy });
      return 'Export Excel Ringkasan (01_Ringkasan) berhasil diunduh.';
    },
    csv: ({ period, filters, meta, data }) => {
      exportRingkasanSummaryCsv({ period, filters, meta, data });
      return 'Export CSV Ringkasan berhasil diunduh.';
    },
    pdf: async ({ period, filters, meta, data, exportedBy }) => {
      await exportRingkasanSummaryPdf({ period, filters, meta, data, exportedBy });
      return 'Export PDF Ringkasan berhasil diunduh.';
    },
  },
  penjualan: {
    xlsx: async ({ period, filters, meta, data, exportedBy }) => {
      await exportPenjualanExcel({ period, filters, meta, data, exportedBy });
      return 'Export Excel Penjualan (02_Penjualan) berhasil diunduh.';
    },
    csv: ({ period, filters, meta, data }) => {
      exportPenjualanCsv({ period, filters, meta, data });
      return 'Export CSV Penjualan berhasil diunduh.';
    },
    pdf: async ({ period, filters, meta, data, exportedBy }) => {
      await exportPenjualanPdf({ period, filters, meta, data, exportedBy });
      return 'Export PDF Penjualan berhasil diunduh.';
    },
  },
  transaksi: {
    xlsx: async ({ period, filters, meta, data, exportedBy }) => {
      await exportTransaksiExcel({ period, filters, meta, data, exportedBy });
      return 'Export Excel Transaksi (4 worksheet) berhasil diunduh.';
    },
    csv: ({ period, meta, data }) => {
      exportTransaksiCsv({ period, meta, data });
      return 'Export CSV Transaksi berhasil diunduh.';
    },
    pdf: async ({ period, filters, meta, data, exportedBy }) => {
      await exportTransaksiPdf({ period, filters, meta, data, exportedBy });
      return 'Export PDF Transaksi berhasil diunduh.';
    },
  },
};

export async function exportPenjualanExcel({
  period,
  filters,
  meta,
  data,
  exportedBy = 'Administrator POS',
}) {
  let logoBuffer = null;
  try {
    const res = await fetch('/images/icon-dinein-bowl.png');
    if (res.ok) logoBuffer = await res.arrayBuffer();
  } catch {
    logoBuffer = null;
  }
  const wb = await buildPenjualanWorkbook({ period, filters, meta, data, exportedBy, logoBuffer });
  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    buildPenjualanFilename(period, 'xlsx')
  );
}

export function exportPenjualanCsv({ period, filters, meta, data }) {
  const csvContent = buildPenjualanCsvContent({ period, filters, meta, data });
  triggerDownload(
    new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }),
    buildPenjualanFilename(period, 'csv')
  );
}

export async function exportPenjualanPdf({
  period,
  filters,
  meta,
  data,
  exportedBy = 'Administrator POS',
}) {
  const logoJpeg = await loadLogoJpegBytes('/images/icon-dinein-bowl.png');
  const pdfBytes = buildPenjualanPdfBytes({ period, filters, meta, data, exportedBy, logoJpeg });
  triggerDownload(
    new Blob([pdfBytes], { type: 'application/pdf' }),
    buildPenjualanFilename(period, 'pdf')
  );
}

export async function exportTransaksiExcel({
  period,
  filters,
  meta,
  data,
  exportedBy = 'Administrator POS',
}) {
  let logoBuffer = null;
  try {
    const res = await fetch('/images/icon-dinein-bowl.png');
    if (res.ok) logoBuffer = await res.arrayBuffer();
  } catch {
    logoBuffer = null;
  }
  const wb = await buildTransaksiWorkbook({ period, filters, meta, data, exportedBy, logoBuffer });
  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    buildTransaksiFilename(period, meta, 'xlsx')
  );
}

export function exportTransaksiCsv({ period, meta, data }) {
  const csvContent = buildTransaksiCsvContent({ data });
  triggerDownload(
    new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }),
    buildTransaksiFilename(period, meta, 'csv')
  );
}

export async function exportTransaksiPdf({
  period,
  filters,
  meta,
  data,
  exportedBy = 'Administrator POS',
}) {
  const logoJpeg = await loadLogoJpegBytes('/images/icon-dinein-bowl.png');
  const pdfBytes = buildTransaksiPdfBytes({ period, filters, meta, data, exportedBy, logoJpeg });
  triggerDownload(
    new Blob([pdfBytes], { type: 'application/pdf' }),
    buildTransaksiFilename(period, meta, 'pdf')
  );
}

export async function exportSectionReport(
  activeTab,
  format,
  { fullRes, filters, tabTitle, columns, rows, kpis, filterSummary, exportedBy = 'Administrator POS' }
) {
  const sectionHandler = SECTION_EXPORT_HANDLERS[activeTab]?.[format];
  if (sectionHandler) {
    return await sectionHandler({
      period: fullRes?.period,
      filters,
      meta: fullRes?.meta,
      data: fullRes?.data,
      exportedBy,
    });
  }

  if (format === 'xlsx') {
    await exportAnalyticsExcel({
      tabTitle,
      tabKey: activeTab,
      period: fullRes?.period,
      filterSummary,
      kpis,
      columns,
      rows,
    });
  } else if (format === 'csv') {
    exportAnalyticsCsv({
      tabKey: activeTab,
      period: fullRes?.period,
      columns,
      rows,
    });
  } else if (format === 'pdf') {
    exportAnalyticsPdf({
      tabTitle,
      tabKey: activeTab,
      period: fullRes?.period,
      filterSummary,
      kpis,
      columns,
      rows,
    });
  }
  return `Export ${format.toUpperCase()} (${rows.length} baris) berhasil diunduh.`;
}
