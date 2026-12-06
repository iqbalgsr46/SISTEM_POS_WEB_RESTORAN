/**
 * Pure Vector PDF 1.4 Generator for Section Penjualan.
 * - A4 Landscape (842 x 595 pt), 11mm (~31pt) margins
 * - Page 1: Header, KPIs, Vector Trend Chart, Category Bars, Target Gauge, Order Types
 * - Page 2+: Per Jam, Per Hari, Rincian Penjualan + Grand Total, Lampiran Detail Transaksi Individual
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
  EMERALD: '0.02 0.588 0.412',
  SOFT_EMERALD: '0.925 0.992 0.961',
  HL_EMERALD: '0.82 0.98 0.898',
  ROYAL_BLUE: '0.145 0.388 0.922',
  DEEP_BLUE: '0.114 0.306 0.847',
  SOFT_BLUE: '0.937 0.965 1',
  DEEP_RED: '0.725 0.11 0.11',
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

export function buildPenjualanPdfBytes({
  period = {},
  filters = {},
  meta = {},
  data = {},
  exportedBy = 'Administrator POS',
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
  const strokeRect = (x, y, w, h, rgb = PDF_COLORS.BORDER, lw = 0.5) => {
    cmds.push(`${rgb} RG ${lw} w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };
  const line = (x1, y1, x2, y2, rgb = PDF_COLORS.BORDER, lw = 0.5) => {
    cmds.push(`${rgb} RG ${lw} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };

  // ==================== PAGE 1 ====================
  fillRect(0, 0, PAGE_W, PAGE_H, PDF_COLORS.WHITE);
  fillRect(MARGIN, 512, 200, 52, PDF_COLORS.DARK);
  if (logoJpeg) {
    cmds.push(`q 40 0 0 40 ${MARGIN + 10} 518 cm /Im1 Do Q`);
  } else {
    fillRect(MARGIN + 12, 524, 28, 28, PDF_COLORS.GOLD);
    textCenter('M', MARGIN + 26, 534, 14, true, PDF_COLORS.DARK);
  }
  text('MIE ELON MUSK', MARGIN + 58, 542, 12.5, true, PDF_COLORS.GOLD);
  text('OMNICHANNEL POS · SALES', MARGIN + 58, 527, 7.5, true, PDF_COLORS.WHITE);

  fillRect(MARGIN + 206, 512, 332, 52, PDF_COLORS.SOFT_EMERALD);
  strokeRect(MARGIN + 206, 512, 332, 52, PDF_COLORS.BORDER, 0.5);
  textCenter('LAPORAN PENJUALAN', MARGIN + 372, 540, 15, true, PDF_COLORS.DEEP_EMERALD);
  textCenter(`Periode: ${periodLabel}`, MARGIN + 372, 522, 9.5, true, PDF_COLORS.TEXT);

  fillRect(MARGIN + 544, 512, 236, 52, PDF_COLORS.ZEBRA);
  strokeRect(MARGIN + 544, 512, 236, 52, PDF_COLORS.BORDER, 0.5);
  text(`Mode: ${modeLabel}  |  Oleh: ${truncateText(exportedBy, 20)}`, MARGIN + 552, 549, 8, false, PDF_COLORS.TEXT);
  text(`Perbandingan: ${truncateText(compareLabel, 28)}`, MARGIN + 552, 535, 8, false, PDF_COLORS.TEXT);
  text(`Diekspor: ${formatWibNow()}`, MARGIN + 552, 521, 7.5, false, PDF_COLORS.MUTED);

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

  // KPI Strip (y=432..482)
  const k = data?.kpis || {};
  const kpiCards = [
    { lbl: 'Pendapatan Kotor', val: fmtRp(k.grossSales?.value ?? 0), bg: PDF_COLORS.DEEP_EMERALD, fg: PDF_COLORS.WHITE },
    { lbl: 'Pendapatan Bersih', val: fmtRp(k.netSales?.value ?? 0), bg: PDF_COLORS.ROYAL_BLUE, fg: PDF_COLORS.WHITE },
    { lbl: 'Total Transaksi', val: Number(k.orders?.value ?? 0).toLocaleString('id-ID'), bg: PDF_COLORS.ZEBRA, fg: PDF_COLORS.TEXT },
    { lbl: 'Rata-rata Transaksi', val: fmtRp(k.aov?.value ?? 0), bg: PDF_COLORS.ZEBRA, fg: PDF_COLORS.TEXT },
    { lbl: 'Total Diskon', val: fmtRp(k.discountTotal?.value ?? 0), bg: PDF_COLORS.ZEBRA, fg: PDF_COLORS.TEXT },
  ];
  kpiCards.forEach((kc, idx) => {
    const kw = 148;
    const kx = MARGIN + idx * (kw + 10);
    fillRect(kx, 434, kw, 46, kc.bg);
    strokeRect(kx, 434, kw, 46, PDF_COLORS.BORDER, 0.5);
    text(kc.lbl, kx + 10, 466, 7.5, false, kc.fg);
    text(kc.val, kx + 10, 446, 11.5, true, kc.fg);
  });

  // Row 1: Tren Penjualan (x=31, w=480) + Pencapaian Target (x=523, w=288)
  const trend = Array.isArray(data?.trend) ? data.trend : [];
  text('A. Tren Penjualan (Pendapatan Bersih)', MARGIN, 416, 9.5, true, PDF_COLORS.TEXT);
  fillRect(MARGIN, 256, 480, 154, PDF_COLORS.WHITE);
  strokeRect(MARGIN, 256, 480, 154, PDF_COLORS.BORDER, 0.5);

  if (trend.length === 0) {
    textCenter('Tidak ada data pada periode ini', MARGIN + 240, 330, 8.5, false, PDF_COLORS.MUTED);
  } else {
    const pX = MARGIN + 48;
    const pY = 278;
    const pW = 414;
    const pH = 116;
    const vals = trend.map((t) => Number(t.net ?? 0));
    const cmpVals = hasCompare ? trend.map((t) => Number(t.compareNet ?? 0)) : [];
    const maxV = Math.max(1, ...vals, ...cmpVals) * 1.12;
    for (let i = 0; i <= 4; i++) {
      const gy = pY + (pH * i) / 4;
      line(pX, gy, pX + pW, gy, PDF_COLORS.BORDER, 0.4);
      textRight(fmtCompactRp((maxV * i) / 4), pX - 4, gy - 2.5, 6.5, false, PDF_COLORS.MUTED);
    }
    const ptX = (i) => (trend.length === 1 ? pX + pW / 2 : pX + (i / (trend.length - 1)) * pW);
    const ptY = (v) => pY + (v / maxV) * pH;
    if (vals.length > 1) {
      const area = [`${ptX(0).toFixed(2)} ${pY.toFixed(2)} m`, ...vals.map((v, i) => `${ptX(i).toFixed(2)} ${ptY(v).toFixed(2)} l`), `${ptX(vals.length - 1).toFixed(2)} ${pY.toFixed(2)} l h f`].join(' ');
      cmds.push(`${PDF_COLORS.SOFT_EMERALD} rg ${area}`);
      if (hasCompare && cmpVals.length > 1) {
        const cmpP = cmpVals.map((v, i) => `${ptX(i).toFixed(2)} ${ptY(v).toFixed(2)} ${i === 0 ? 'm' : 'l'}`).join(' ');
        cmds.push(`${PDF_COLORS.ROYAL_BLUE} RG 1.4 w [4 3] 0 d ${cmpP} S [] 0 d`);
      }
      const mainP = vals.map((v, i) => `${ptX(i).toFixed(2)} ${ptY(v).toFixed(2)} ${i === 0 ? 'm' : 'l'}`).join(' ');
      cmds.push(`${PDF_COLORS.DEEP_EMERALD} RG 2 w ${mainP} S`);
    }
    const step = Math.max(1, Math.ceil(trend.length / 7));
    trend.forEach((t, i) => {
      if (i % step === 0 || i === trend.length - 1) {
        textCenter(truncateText(t.label || t.date, 7), ptX(i), 264, 6.5, false, PDF_COLORS.MUTED);
      }
    });
  }

  // Pencapaian Target (x=523, w=288)
  const tp = data?.targetPerformance || {};
  const tX = MARGIN + 492;
  const tW = 288;
  text('B. Analisis Pencapaian Target', tX, 416, 9.5, true, PDF_COLORS.DEEP_BLUE);
  fillRect(tX, 256, tW, 154, PDF_COLORS.WHITE);
  strokeRect(tX, 256, tW, 154, PDF_COLORS.BORDER, 0.5);
  if (!tp.configured) {
    textCenter(tp.status || 'Target Belum Ditetapkan', tX + tW / 2, 340, 10, true, PDF_COLORS.TEXT);
    textCenter('Target harian belum diatur di Dashboard', tX + tW / 2, 322, 8, false, PDF_COLORS.MUTED);
  } else {
    textCenter(`${Number(tp.achievementPct ?? 0).toFixed(1)}%`, tX + tW / 2, 376, 18, true, Number(tp.achievementPct) >= 100 ? PDF_COLORS.DEEP_EMERALD : PDF_COLORS.ROYAL_BLUE);
    textCenter(tp.status || '-', tX + tW / 2, 360, 8.5, true, PDF_COLORS.TEXT);
    // Horizontal progress bar
    fillRect(tX + 20, 342, tW - 40, 10, PDF_COLORS.GRAY_LIGHT);
    const fillW = Math.max(4, ((tW - 40) * Math.min(100, Number(tp.achievementPct ?? 0))) / 100);
    fillRect(tX + 20, 342, fillW, 10, Number(tp.achievementPct) >= 100 ? PDF_COLORS.EMERALD : PDF_COLORS.ROYAL_BLUE);

    [
      ['Target Penjualan', fmtRp(tp.periodTarget)],
      ['Pendapatan Bersih', fmtRp(tp.actualNet)],
      [tp.surplus > 0 ? 'Kelebihan Target' : 'Kekurangan Target', tp.surplus > 0 ? `+${fmtRp(tp.surplus)}` : `-${fmtRp(tp.shortfall)}`],
    ].forEach(([lbl, val], i) => {
      const ry = 314 - i * 20;
      text(lbl, tX + 16, ry, 8, false, PDF_COLORS.MUTED);
      textRight(val, tX + tW - 16, ry, 8.5, true, PDF_COLORS.TEXT);
    });
  }

  // Row 2 on Page 1: Kategori (x=31, w=380) + Jenis Pesanan (x=423, w=388)
  const byCategory = Array.isArray(data?.byCategory) ? data.byCategory : [];
  text('C. Penjualan per Kategori', MARGIN, 238, 9.5, true, PDF_COLORS.TEXT);
  fillRect(MARGIN, 214, 380, 18, PDF_COLORS.DEEP_EMERALD);
  text('Kategori', MARGIN + 8, 220, 7.5, true, PDF_COLORS.WHITE);
  textRight('Qty', MARGIN + 215, 220, 7.5, true, PDF_COLORS.WHITE);
  textRight('%', MARGIN + 265, 220, 7.5, true, PDF_COLORS.WHITE);
  textRight('Pendapatan', MARGIN + 372, 220, 7.5, true, PDF_COLORS.WHITE);
  byCategory.slice(0, 5).forEach((c, idx) => {
    const ry = 194 - idx * 20;
    fillRect(MARGIN, ry, 380, 20, idx % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
    strokeRect(MARGIN, ry, 380, 20, PDF_COLORS.BORDER, 0.4);
    text(c.category, MARGIN + 8, ry + 7, 8, true, PDF_COLORS.TEXT);
    textRight(String(c.qty), MARGIN + 215, ry + 7, 8, false, PDF_COLORS.TEXT);
    textRight(`${Number(c.pct).toFixed(1)}%`, MARGIN + 265, ry + 7, 8, false, PDF_COLORS.TEXT);
    textRight(fmtRp(c.revenue), MARGIN + 372, ry + 7, 8, true, PDF_COLORS.DEEP_EMERALD);
  });

  const otX = MARGIN + 392;
  const otW = 388;
  const byOrderType = Array.isArray(data?.byOrderType) ? data.byOrderType : [];
  text('D. Penjualan berdasarkan Jenis Pesanan', otX, 238, 9.5, true, PDF_COLORS.TEXT);
  fillRect(otX, 214, otW, 18, PDF_COLORS.DEEP_EMERALD);
  text('Jenis Pesanan', otX + 8, 220, 7.5, true, PDF_COLORS.WHITE);
  textRight('Trx', otX + 165, 220, 7.5, true, PDF_COLORS.WHITE);
  textRight('% Pendapatan', otX + 245, 220, 7.5, true, PDF_COLORS.WHITE);
  textRight('Pendapatan', otX + otW - 8, 220, 7.5, true, PDF_COLORS.WHITE);
  byOrderType.slice(0, 2).forEach((ot, idx) => {
    const ry = 194 - idx * 20;
    fillRect(otX, ry, otW, 20, idx % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
    strokeRect(otX, ry, otW, 20, PDF_COLORS.BORDER, 0.4);
    text(ot.label, otX + 8, ry + 7, 8, true, PDF_COLORS.TEXT);
    textRight(String(ot.orders), otX + 165, ry + 7, 8, false, PDF_COLORS.TEXT);
    textRight(`${Number(ot.pct).toFixed(1)}%`, otX + 245, ry + 7, 8, false, PDF_COLORS.TEXT);
    textRight(fmtRp(ot.revenue), otX + otW - 8, ry + 7, 8, true, PDF_COLORS.TEXT);
  });
  const dinePct = Number(byOrderType.find((o) => o.label === 'Dine In')?.pct ?? 0);
  fillRect(otX, 146, otW, 14, PDF_COLORS.GRAY_LIGHT);
  if (dinePct > 0) fillRect(otX, 146, (otW * dinePct) / 100, 14, PDF_COLORS.EMERALD);
  if (100 - dinePct > 0 && byOrderType.length > 0) {
    fillRect(otX + (otW * dinePct) / 100, 146, (otW * (100 - dinePct)) / 100, 14, PDF_COLORS.ROYAL_BLUE);
  }
  text('Hijau: Dine In   |   Biru: Takeaway', otX, 130, 7.5, false, PDF_COLORS.MUTED);

  pages.push(cmds);

  // ==================== PAGE 2: PER JAM, PER HARI, RINCIAN PENJUALAN ====================
  cmds = [];
  const startContPage = () => {
    fillRect(0, 0, PAGE_W, PAGE_H, PDF_COLORS.WHITE);
    fillRect(MARGIN, 540, CONTENT_W, 22, PDF_COLORS.DARK);
    text('MIE ELON MUSK · LAPORAN PENJUALAN', MARGIN + 10, 547.5, 9, true, PDF_COLORS.GOLD);
    textRight(`Periode: ${periodLabel}  |  ${modeLabel}`, PAGE_W - MARGIN - 10, 547.5, 8, false, PDF_COLORS.WHITE);
  };
  startContPage();

  // E. Penjualan per Jam (x=31, w=430) & F. Penjualan per Hari (x=473, w=338)
  const byHour = Array.isArray(data?.byHour) ? data.byHour : [];
  text('E. Penjualan per Jam (09:00-23:00 WIB)', MARGIN, 522, 9.5, true, PDF_COLORS.TEXT);
  fillRect(MARGIN, 386, 430, 130, PDF_COLORS.WHITE);
  strokeRect(MARGIN, 386, 430, 130, PDF_COLORS.BORDER, 0.5);
  const maxHr = Math.max(1, ...byHour.map((h) => Number(h.revenue ?? 0)));
  byHour.forEach((h, i) => {
    const bw = 20;
    const bx = MARGIN + 14 + i * 27;
    const bh = Math.max(2, (Number(h.revenue ?? 0) / maxHr) * 94);
    fillRect(bx, 404, bw, bh, h.revenue > 0 ? PDF_COLORS.EMERALD : PDF_COLORS.GRAY_LIGHT);
    textCenter(h.hour.slice(0, 2), bx + bw / 2, 392, 6.5, false, PDF_COLORS.MUTED);
  });

  const byDay = Array.isArray(data?.byDay) ? data.byDay : [];
  const dX = MARGIN + 442;
  const dW = 338;
  text('F. Penjualan per Hari (Senin-Minggu)', dX, 522, 9.5, true, PDF_COLORS.ROYAL_BLUE);
  fillRect(dX, 386, dW, 130, PDF_COLORS.WHITE);
  strokeRect(dX, 386, dW, 130, PDF_COLORS.BORDER, 0.5);
  const maxDay = Math.max(1, ...byDay.map((d) => Number(d.revenue ?? 0)));
  byDay.forEach((d, i) => {
    const bw = 30;
    const bx = dX + 18 + i * 45;
    const bh = d.inPeriod ? Math.max(2, (Number(d.revenue ?? 0) / maxDay) * 94) : 4;
    fillRect(bx, 404, bw, bh, d.inPeriod ? PDF_COLORS.ROYAL_BLUE : PDF_COLORS.GRAY_LIGHT);
    textCenter(d.shortDay, bx + bw / 2, 392, 7, true, PDF_COLORS.TEXT);
  });

  // G. Rincian Penjualan
  let curY = 366;
  const rCols = [
    { label: 'No', w: 32, align: 'center' },
    { label: 'Tanggal / Interval', w: 138, align: 'left' },
    { label: 'Transaksi', w: 80, align: 'right' },
    { label: 'Pelanggan', w: 80, align: 'right' },
    { label: 'Produk', w: 82, align: 'right' },
    { label: 'Kotor', w: 120, align: 'right' },
    { label: 'Diskon', w: 72, align: 'right' },
    { label: 'Bersih', w: 100, align: 'right' },
    { label: 'Rata-rata', w: 76, align: 'right' },
  ];
  const drawRincianHeader = () => {
    text('G. Rincian Penjualan per Interval', MARGIN, curY + 6, 9.5, true, PDF_COLORS.TEXT);
    curY -= 18;
    fillRect(MARGIN, curY, CONTENT_W, 18, PDF_COLORS.DEEP_EMERALD);
    let cx = MARGIN;
    rCols.forEach((col) => {
      if (col.align === 'center') textCenter(col.label, cx + col.w / 2, curY + 6, 7.5, true, PDF_COLORS.WHITE);
      else if (col.align === 'right') textRight(col.label, cx + col.w - 5, curY + 6, 7.5, true, PDF_COLORS.WHITE);
      else text(col.label, cx + 6, curY + 6, 7.5, true, PDF_COLORS.WHITE);
      cx += col.w;
    });
  };
  drawRincianHeader();

  const gt = data?.table?.grandTotal || {};
  if (trend.length === 0) {
    curY -= 20;
    fillRect(MARGIN, curY, CONTENT_W, 20, PDF_COLORS.ZEBRA);
    textCenter('Tidak terdapat transaksi penjualan pada periode ini.', MARGIN + CONTENT_W / 2, curY + 7, 8, false, PDF_COLORS.MUTED);
  } else {
    trend.forEach((t, idx) => {
      if (curY < 62) {
        pages.push(cmds);
        cmds = [];
        startContPage();
        curY = 518;
        drawRincianHeader();
      }
      curY -= 17;
      fillRect(MARGIN, curY, CONTENT_W, 17, idx % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
      strokeRect(MARGIN, curY, CONTENT_W, 17, PDF_COLORS.BORDER, 0.35);
      const vals = [
        String(idx + 1),
        String(t.date || t.label),
        Number(t.orders ?? 0).toLocaleString('id-ID'),
        Number(t.customers ?? 0).toLocaleString('id-ID'),
        Number(t.productsSold ?? 0).toLocaleString('id-ID'),
        fmtRp(t.gross),
        fmtRp(t.discount),
        fmtRp(t.net),
        fmtRp(t.aov),
      ];
      let cx = MARGIN;
      rCols.forEach((col, cIdx) => {
        if (col.align === 'center') textCenter(vals[cIdx], cx + col.w / 2, curY + 5.5, 7.2, false, PDF_COLORS.TEXT);
        else if (col.align === 'right') textRight(vals[cIdx], cx + col.w - 5, curY + 5.5, 7.2, cIdx === 7, PDF_COLORS.TEXT);
        else text(vals[cIdx], cx + 6, curY + 5.5, 7.2, false, PDF_COLORS.TEXT);
        cx += col.w;
      });
    });

    if (curY < 56) {
      pages.push(cmds);
      cmds = [];
      startContPage();
      curY = 518;
      drawRincianHeader();
    }
    curY -= 19;
    fillRect(MARGIN, curY, CONTENT_W, 19, PDF_COLORS.HL_EMERALD);
    strokeRect(MARGIN, curY, CONTENT_W, 19, PDF_COLORS.EMERALD, 0.6);
    const gtVals = [
      '',
      'GRAND TOTAL',
      Number(gt.orders ?? 0).toLocaleString('id-ID'),
      Number(gt.customers ?? 0).toLocaleString('id-ID'),
      Number(gt.productsSold ?? 0).toLocaleString('id-ID'),
      fmtRp(gt.gross),
      fmtRp(gt.discount),
      fmtRp(gt.net),
      fmtRp(gt.aov),
    ];
    let cx = MARGIN;
    rCols.forEach((col, cIdx) => {
      if (col.align === 'right') textRight(gtVals[cIdx], cx + col.w - 5, curY + 6, 7.5, true, cIdx === 7 ? PDF_COLORS.DEEP_EMERALD : PDF_COLORS.TEXT);
      else if (col.align === 'left') text(gtVals[cIdx], cx + 6, curY + 6, 7.5, true, PDF_COLORS.DEEP_EMERALD);
      cx += col.w;
    });
  }

  // ==================== LAMPIRAN: DETAIL TRANSAKSI INDIVIDUAL ====================
  const txs = Array.isArray(data?.transactions) ? data.transactions : [];
  if (txs.length > 0) {
    pages.push(cmds);
    cmds = [];
    startContPage();
    curY = 518;

    const txCols = [
      { label: 'No', w: 28, align: 'center' },
      { label: 'No. Transaksi', w: 102, align: 'left' },
      { label: 'Waktu (WIB)', w: 94, align: 'left' },
      { label: 'Jenis', w: 62, align: 'left' },
      { label: 'Metode', w: 54, align: 'left' },
      { label: 'Kasir', w: 96, align: 'left' },
      { label: 'Qty', w: 40, align: 'right' },
      { label: 'Kotor', w: 96, align: 'right' },
      { label: 'Diskon', w: 58, align: 'right' },
      { label: 'Bersih', w: 96, align: 'right' },
      { label: 'Status', w: 54, align: 'center' },
    ];
    const drawTxHeader = () => {
      text('Lampiran: Detail Transaksi Individual', MARGIN, curY + 6, 9.5, true, PDF_COLORS.TEXT);
      curY -= 18;
      fillRect(MARGIN, curY, CONTENT_W, 18, PDF_COLORS.DEEP_BLUE);
      let cx = MARGIN;
      txCols.forEach((col) => {
        if (col.align === 'center') textCenter(col.label, cx + col.w / 2, curY + 6, 7, true, PDF_COLORS.WHITE);
        else if (col.align === 'right') textRight(col.label, cx + col.w - 4, curY + 6, 7, true, PDF_COLORS.WHITE);
        else text(col.label, cx + 4, curY + 6, 7, true, PDF_COLORS.WHITE);
        cx += col.w;
      });
    };
    drawTxHeader();

    txs.forEach((tx, idx) => {
      if (curY < 56) {
        pages.push(cmds);
        cmds = [];
        startContPage();
        curY = 518;
        drawTxHeader();
      }
      curY -= 16;
      fillRect(MARGIN, curY, CONTENT_W, 16, idx % 2 === 1 ? PDF_COLORS.ZEBRA : PDF_COLORS.WHITE);
      strokeRect(MARGIN, curY, CONTENT_W, 16, PDF_COLORS.BORDER, 0.3);
      const vals = [
        String(idx + 1),
        truncateText(tx.orderNumber, 17),
        String(tx.dateTime || ''),
        String(tx.orderType || ''),
        String(tx.paymentMethod || ''),
        truncateText(tx.cashier || '-', 16),
        String(tx.itemCount ?? 0),
        fmtRp(tx.gross),
        fmtRp(tx.discount),
        fmtRp(tx.net),
        String(tx.paymentStatus || 'Berhasil'),
      ];
      let cx = MARGIN;
      txCols.forEach((col, cIdx) => {
        if (col.align === 'center') textCenter(vals[cIdx], cx + col.w / 2, curY + 5, 6.8, false, PDF_COLORS.TEXT);
        else if (col.align === 'right') textRight(vals[cIdx], cx + col.w - 4, curY + 5, 6.8, cIdx === 9, PDF_COLORS.TEXT);
        else text(vals[cIdx], cx + 4, curY + 5, 6.8, false, PDF_COLORS.TEXT);
        cx += col.w;
      });
    });
  }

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
      `BT /F1 7.5 Tf ${PDF_COLORS.MUTED} rg ${MARGIN} 19 Td (${sanitizePdfText('Mie Elon Musk Omnichannel POS - Laporan Penjualan Resmi')}) Tj ET`,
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
