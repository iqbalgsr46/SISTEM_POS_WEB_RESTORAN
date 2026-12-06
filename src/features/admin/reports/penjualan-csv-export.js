/**
 * Structured Raw Data CSV Exporter for Section Penjualan.
 * - UTF-8 with BOM, comma delimiter, CRLF line endings
 * - Unified schema distinguishing `agregat` vs `transaksi_individual`
 * - Formula injection protection & zero formatting artifacts
 */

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

function sanitizeCsvText(val) {
  if (val === null || val === undefined) return '';
  let str = String(val);
  if (str === 'undefined' || str === 'NaN' || str === 'Infinity' || str === 'null') return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatNum(val) {
  if (val === null || val === undefined || val === '') return '';
  const n = Number(val);
  return Number.isFinite(n) ? String(n) : '';
}

function formatWibIso() {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .formatToParts(new Date())
    .reduce((acc, p) => {
      acc[p.type] = p.value;
      return acc;
    }, {});
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}+07:00`;
}

export function buildPenjualanCsvContent({ period = {}, filters = {}, meta = {}, data = {} }) {
  const hasCompare = Boolean(period?.compareLabel && period.compareLabel !== 'Tanpa Perbandingan');
  const modeData = meta?.isSimulation ? 'Simulasi' : 'Produksi';
  const filterJenis =
    filters?.orderType === 'DINE_IN'
      ? 'Dine In'
      : filters?.orderType === 'TAKEAWAY'
        ? 'Takeaway'
        : 'Semua Jenis Pesanan';
  const filterBayar =
    filters?.paymentMethod === 'CASH'
      ? 'Cash'
      : filters?.paymentMethod === 'QRIS'
        ? 'QRIS'
        : 'Semua Pembayaran';
  const filterKategori = filters?.category && filters.category !== 'ALL' ? filters.category : 'Semua Kategori';
  const jenisPerbandingan = hasCompare ? period.compareLabel : 'Tanpa Perbandingan';
  const presetLabel = PRESET_LABELS[String(period?.preset || 'MONTH').toUpperCase()] || 'Bulan Ini';
  const waktuExport = formatWibIso();

  const baseHeaders = [
    'kelompok_data',
    'jenis_baris',
    'indikator',
    'tanggal',
    'jam',
    'no_transaksi',
    'kategori',
    'jenis_pesanan',
    'metode_pembayaran',
    'kasir',
    'jumlah_transaksi',
    'jumlah_produk',
    'pendapatan_kotor',
    'diskon',
    'pendapatan_bersih',
    'rata_rata_transaksi',
    'persentase',
    'status',
  ];
  const cmpHeaders = hasCompare ? ['nilai_pembanding', 'perubahan_persen'] : [];
  const metaHeaders = [
    'periode_mulai',
    'periode_selesai',
    'mode_data',
    'filter_jenis_pesanan',
    'filter_pembayaran',
    'filter_kategori',
    'jenis_perbandingan',
    'waktu_export',
  ];
  const headers = [...baseHeaders, ...cmpHeaders, ...metaHeaders];
  const lines = [];

  const pushRow = (rec) => {
    const base = [
      sanitizeCsvText(rec.kelompok_data),
      sanitizeCsvText(rec.jenis_baris || 'agregat'),
      sanitizeCsvText(rec.indikator),
      sanitizeCsvText(rec.tanggal),
      sanitizeCsvText(rec.jam),
      sanitizeCsvText(rec.no_transaksi),
      sanitizeCsvText(rec.kategori),
      sanitizeCsvText(rec.jenis_pesanan),
      sanitizeCsvText(rec.metode_pembayaran),
      sanitizeCsvText(rec.kasir),
      formatNum(rec.jumlah_transaksi),
      formatNum(rec.jumlah_produk),
      formatNum(rec.pendapatan_kotor),
      formatNum(rec.diskon),
      formatNum(rec.pendapatan_bersih),
      formatNum(rec.rata_rata_transaksi),
      formatNum(rec.persentase),
      sanitizeCsvText(rec.status),
    ];
    const cmp = hasCompare ? [formatNum(rec.nilai_pembanding), formatNum(rec.perubahan_persen)] : [];
    const tail = [
      sanitizeCsvText(period?.start || ''),
      sanitizeCsvText(period?.end || ''),
      sanitizeCsvText(`${modeData} (${presetLabel})`),
      sanitizeCsvText(filterJenis),
      sanitizeCsvText(filterBayar),
      sanitizeCsvText(filterKategori),
      sanitizeCsvText(jenisPerbandingan),
      sanitizeCsvText(waktuExport),
    ];
    lines.push([...base, ...cmp, ...tail].join(','));
  };

  // 1. Ringkasan Keuangan
  const k = data?.kpis || {};
  [
    { lbl: 'Pendapatan Kotor', obj: k.grossSales, gross: k.grossSales?.value },
    { lbl: 'Pendapatan Bersih', obj: k.netSales, net: k.netSales?.value },
    { lbl: 'Total Transaksi', obj: k.orders, cnt: k.orders?.value },
    { lbl: 'Rata-rata Transaksi', obj: k.aov, aov: k.aov?.value },
    { lbl: 'Total Diskon', obj: k.discountTotal, disc: k.discountTotal?.value },
  ].forEach((item) => {
    pushRow({
      kelompok_data: 'Ringkasan Keuangan',
      indikator: item.lbl,
      jumlah_transaksi: item.cnt,
      pendapatan_kotor: item.gross,
      diskon: item.disc,
      pendapatan_bersih: item.net,
      rata_rata_transaksi: item.aov,
      nilai_pembanding: item.obj?.prev,
      perubahan_persen: item.obj?.deltaPct,
    });
  });

  // 2. Tren Penjualan
  const trend = Array.isArray(data?.trend) ? data.trend : [];
  trend.forEach((t) => {
    pushRow({
      kelompok_data: 'Tren Penjualan',
      indikator: 'Interval',
      tanggal: String(t.date || '').slice(0, 10),
      jam: String(t.date || '').length > 10 ? String(t.date).slice(11, 16) : '',
      jumlah_transaksi: t.orders,
      jumlah_produk: t.productsSold,
      pendapatan_kotor: t.gross,
      diskon: t.discount,
      pendapatan_bersih: t.net,
      rata_rata_transaksi: t.aov,
      nilai_pembanding: t.compareNet,
      perubahan_persen: t.deltaPct,
    });
  });

  // 3. Penjualan per Kategori
  (Array.isArray(data?.byCategory) ? data.byCategory : []).forEach((c) => {
    pushRow({
      kelompok_data: 'Penjualan per Kategori',
      indikator: 'Kategori',
      kategori: c.category,
      jumlah_produk: c.qty,
      pendapatan_bersih: c.revenue,
      persentase: c.pct,
    });
  });

  // 4. Pencapaian Target
  const tp = data?.targetPerformance || {};
  pushRow({
    kelompok_data: 'Pencapaian Target',
    indikator: tp.configured ? 'Target Periode' : 'Status Target',
    pendapatan_kotor: tp.periodTarget,
    pendapatan_bersih: tp.actualNet,
    persentase: tp.achievementPct,
    status: tp.status || 'Target Belum Ditetapkan',
  });

  // 5. Jenis Pesanan
  (Array.isArray(data?.byOrderType) ? data.byOrderType : []).forEach((ot) => {
    pushRow({
      kelompok_data: 'Jenis Pesanan',
      indikator: 'Distribusi Jenis Pesanan',
      jenis_pesanan: ot.label,
      jumlah_transaksi: ot.orders,
      pendapatan_bersih: ot.revenue,
      rata_rata_transaksi: ot.aov,
      persentase: ot.pct,
    });
  });

  // 6. Penjualan per Jam
  (Array.isArray(data?.byHour) ? data.byHour : []).forEach((h) => {
    pushRow({
      kelompok_data: 'Penjualan per Jam',
      indikator: h.isOperational ? 'Jam Operasional' : 'Luar Operasional',
      jam: h.hour,
      jumlah_transaksi: h.orders,
      pendapatan_bersih: h.revenue,
    });
  });

  // 7. Penjualan per Hari
  (Array.isArray(data?.byDay) ? data.byDay : []).forEach((d) => {
    pushRow({
      kelompok_data: 'Penjualan per Hari',
      indikator: d.day,
      jumlah_transaksi: d.orders,
      pendapatan_bersih: d.revenue,
      status: d.inPeriod ? 'Dalam Periode' : 'Di Luar Periode',
    });
  });

  // 8. Rincian Penjualan + Grand Total
  const gt = data?.table?.grandTotal || {};
  trend.forEach((t) => {
    pushRow({
      kelompok_data: 'Rincian Penjualan',
      indikator: 'Interval',
      tanggal: String(t.date || '').slice(0, 10),
      jam: String(t.date || '').length > 10 ? String(t.date).slice(11, 16) : '',
      jumlah_transaksi: t.orders,
      jumlah_produk: t.productsSold,
      pendapatan_kotor: t.gross,
      diskon: t.discount,
      pendapatan_bersih: t.net,
      rata_rata_transaksi: t.aov,
      nilai_pembanding: t.compareNet,
      perubahan_persen: t.deltaPct,
    });
  });
  pushRow({
    kelompok_data: 'Rincian Penjualan',
    indikator: 'Grand Total',
    jumlah_transaksi: gt.orders ?? 0,
    jumlah_produk: gt.productsSold ?? 0,
    pendapatan_kotor: gt.gross ?? 0,
    diskon: gt.discount ?? 0,
    pendapatan_bersih: gt.net ?? 0,
    rata_rata_transaksi: gt.aov ?? 0,
    perubahan_persen: gt.deltaPct,
  });

  // 9. Detail Transaksi Individual
  (Array.isArray(data?.transactions) ? data.transactions : []).forEach((tx) => {
    pushRow({
      kelompok_data: 'Detail Transaksi',
      jenis_baris: 'transaksi_individual',
      indikator: 'Transaksi',
      tanggal: String(tx.dateTime || '').slice(0, 10),
      jam: tx.time || '',
      no_transaksi: tx.orderNumber,
      jenis_pesanan: tx.orderType,
      metode_pembayaran: tx.paymentMethod,
      kasir: tx.cashier,
      jumlah_transaksi: 1,
      jumlah_produk: tx.itemCount,
      pendapatan_kotor: tx.gross,
      diskon: tx.discount,
      pendapatan_bersih: tx.net,
      status: tx.paymentStatus,
    });
  });

  return '\uFEFF' + [headers.join(','), ...lines].join('\r\n');
}
