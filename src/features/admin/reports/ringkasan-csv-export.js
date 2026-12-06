/**
 * Structured Raw Data CSV Exporter for Ringkasan Section.
 * - UTF-8 with BOM, comma delimiter, CRLF line endings
 * - Consistent single-schema table across all 9 Ringkasan groups
 * - Formula injection protection on text columns
 * - Omits comparison columns when comparison is inactive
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

export function buildRingkasanReportFilename(period, ext) {
  const clean = (s) => String(s || '').replace(/[^0-9]/g, '');
  const s = clean(period?.start) || new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const e = clean(period?.end) || s;
  return `Laporan_Ringkasan_MieElonMusk_${s}-${e}.${ext}`;
}

function parseDateAndTime(rawDate) {
  const str = String(rawDate || '');
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(str)) {
    const [d, t] = str.split(/\s+/);
    return { tanggal: d, jam: t.slice(0, 5) };
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return { tanggal: str, jam: '' };
  }
  if (/^\d{4}-\d{2}$/.test(str)) {
    return { tanggal: `${str}-01`, jam: '' };
  }
  return { tanggal: str, jam: '' };
}

export function buildRingkasanCsvContent({ period = {}, filters = {}, meta = {}, data = {} }) {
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
  const jenisPerbandingan = hasCompare ? period.compareLabel : 'Tanpa Perbandingan';
  const periodeMulai = period?.start || '';
  const periodeSelesai = period?.end || '';
  const waktuExport = formatWibIso();
  const presetLabel = PRESET_LABELS[String(period?.preset || 'MONTH').toUpperCase()] || 'Bulan Ini';

  const baseHeaders = [
    'bagian_laporan',
    'indikator',
    'tanggal',
    'jam',
    'ranking',
    'nama_menu',
    'kategori',
    'jenis_pesanan',
    'metode_pembayaran',
    'jumlah',
    'nominal',
    'persentase',
    'nilai',
    'satuan',
  ];
  const compareHeaders = hasCompare ? ['nilai_pembanding', 'perubahan_persen'] : [];
  const metaHeaders = [
    'periode_mulai',
    'periode_selesai',
    'mode_data',
    'filter_jenis_pesanan',
    'filter_pembayaran',
    'jenis_perbandingan',
    'waktu_export',
  ];
  const headers = [...baseHeaders, ...compareHeaders, ...metaHeaders];

  const rows = [];
  const pushRow = (rec) => {
    const base = [
      sanitizeCsvText(rec.bagian_laporan),
      sanitizeCsvText(rec.indikator),
      sanitizeCsvText(rec.tanggal),
      sanitizeCsvText(rec.jam),
      formatNum(rec.ranking),
      sanitizeCsvText(rec.nama_menu),
      sanitizeCsvText(rec.kategori),
      sanitizeCsvText(rec.jenis_pesanan),
      sanitizeCsvText(rec.metode_pembayaran),
      formatNum(rec.jumlah),
      formatNum(rec.nominal),
      formatNum(rec.persentase),
      rec.nilai_teks !== undefined ? sanitizeCsvText(rec.nilai_teks) : formatNum(rec.nilai),
      sanitizeCsvText(rec.satuan),
    ];
    const cmp = hasCompare ? [formatNum(rec.nilai_pembanding), formatNum(rec.perubahan_persen)] : [];
    const tail = [
      sanitizeCsvText(periodeMulai),
      sanitizeCsvText(periodeSelesai),
      sanitizeCsvText(`${modeData} (${presetLabel})`),
      sanitizeCsvText(filterJenis),
      sanitizeCsvText(filterBayar),
      sanitizeCsvText(jenisPerbandingan),
      sanitizeCsvText(waktuExport),
    ];
    rows.push([...base, ...cmp, ...tail].join(','));
  };

  // 1. Ringkasan Utama
  const kpis = data?.kpis || {};
  const kpiDefs = [
    { label: 'Total Pendapatan', obj: kpis.revenue, isCurrency: true, unit: 'IDR' },
    { label: 'Total Transaksi', obj: kpis.orders, isCurrency: false, unit: 'transaksi' },
    { label: 'Total Pelanggan', obj: kpis.customers, isCurrency: false, unit: 'orang' },
    { label: 'Total Produk Terjual', obj: kpis.productsSold, isCurrency: false, unit: 'produk' },
    { label: 'Rata-rata Transaksi', obj: kpis.aov, isCurrency: true, unit: 'IDR' },
  ];
  kpiDefs.forEach((k) => {
    const val = Number(k.obj?.value ?? 0);
    const prev = k.obj?.prev !== null && k.obj?.prev !== undefined ? Number(k.obj.prev) : '';
    const delta = k.obj?.deltaPct !== null && k.obj?.deltaPct !== undefined ? Number(k.obj.deltaPct) : '';
    pushRow({
      bagian_laporan: 'Ringkasan Utama',
      indikator: k.label,
      jumlah: k.isCurrency ? '' : val,
      nominal: k.isCurrency ? val : '',
      nilai: val,
      satuan: k.unit,
      nilai_pembanding: prev,
      perubahan_persen: delta,
    });
  });

  // 2. Tren Performa
  const trend = Array.isArray(data?.trend) ? data.trend : [];
  trend.forEach((t) => {
    const { tanggal, jam } = parseDateAndTime(t.date || t.label);
    const rev = Number(t.revenue ?? 0);
    const compRev = t.compareRevenue !== null && t.compareRevenue !== undefined ? Number(t.compareRevenue) : '';
    const pct =
      hasCompare && compRev !== '' && compRev > 0
        ? Math.round(((rev - compRev) / compRev) * 1000) / 10
        : '';
    pushRow({
      bagian_laporan: 'Tren Performa',
      indikator: 'Pendapatan',
      tanggal,
      jam,
      jumlah: Number(t.orders ?? 0),
      nominal: rev,
      nilai: rev,
      satuan: 'IDR',
      nilai_pembanding: compRev,
      perubahan_persen: pct,
    });
  });

  // 3. Metode Pembayaran
  const payments = Array.isArray(data?.payments) ? data.payments : [];
  const payTotal = payments.reduce((acc, p) => acc + Number(p.amount ?? 0), 0);
  payments.forEach((pm) => {
    const amt = Number(pm.amount ?? 0);
    const pct = payTotal > 0 ? Math.round((amt / payTotal) * 1000) / 10 : 0;
    pushRow({
      bagian_laporan: 'Metode Pembayaran',
      indikator: 'Distribusi Pembayaran',
      metode_pembayaran: pm.method,
      jumlah: Number(pm.count ?? 0),
      nominal: amt,
      persentase: pct,
      satuan: 'IDR',
    });
  });

  // 4. Menu Terlaris
  const topMenus = Array.isArray(data?.topMenus) ? data.topMenus : [];
  topMenus.forEach((m, idx) => {
    pushRow({
      bagian_laporan: 'Menu Terlaris',
      indikator: 'Top 5 Menu',
      ranking: Number(m.rank ?? idx + 1),
      nama_menu: m.name,
      kategori: m.category || 'Lainnya',
      jumlah: Number(m.qty ?? 0),
      nominal: Number(m.revenue ?? 0),
      satuan: 'produk',
    });
  });

  // 5. Menu Kurang Diminati
  const lowMenus = Array.isArray(data?.lowMenus) ? data.lowMenus : [];
  lowMenus.forEach((m, idx) => {
    pushRow({
      bagian_laporan: 'Menu Kurang Diminati',
      indikator: '5 Menu Kurang Diminati',
      ranking: Number(m.rank ?? idx + 1),
      nama_menu: m.name,
      kategori: m.category || 'Lainnya',
      jumlah: Number(m.qty ?? 0),
      nominal: Number(m.revenue ?? 0),
      satuan: 'produk',
    });
  });

  // 6. Ringkasan Operasional
  const heatmap = data?.heatmap || {};
  const hmSummary = heatmap.summary || {};
  const op = data?.operational || {};
  const opRows = [
    {
      indikator: 'Jam Teramai',
      nilai_teks:
        hmSummary.busiestDay && hmSummary.busiestDay !== '—'
          ? `${hmSummary.busiestDay} ${hmSummary.busiestHour || ''}`.trim()
          : 'Belum Tersedia',
      satuan: 'hari_jam',
    },
    {
      indikator: 'Jam Tersepi',
      nilai_teks:
        hmSummary.quietestDay && hmSummary.quietestDay !== '—'
          ? `${hmSummary.quietestDay} ${hmSummary.quietestHour || ''}`.trim()
          : 'Belum Tersedia',
      satuan: 'hari_jam',
    },
    {
      indikator: 'Pesanan Dibatalkan',
      nilai: op.cancelledCount !== null && op.cancelledCount !== undefined ? Number(op.cancelledCount) : undefined,
      nilai_teks: op.cancelledCount !== null && op.cancelledCount !== undefined ? undefined : 'Belum Tersedia',
      satuan: 'transaksi',
    },
    {
      indikator: 'Rata-rata Waktu Layanan',
      nilai: op.avgServiceMin !== null && op.avgServiceMin !== undefined ? Number(op.avgServiceMin) : undefined,
      nilai_teks: op.avgServiceMin !== null && op.avgServiceMin !== undefined ? undefined : 'Belum Tersedia',
      satuan: 'menit',
    },
    {
      indikator: 'Rata-rata Okupansi Meja',
      nilai:
        op.historicalOccupancyPct !== null && op.historicalOccupancyPct !== undefined
          ? Number(op.historicalOccupancyPct)
          : undefined,
      nilai_teks:
        op.historicalOccupancyPct !== null && op.historicalOccupancyPct !== undefined ? undefined : 'Belum Tersedia',
      satuan: 'persen',
    },
    {
      indikator: 'Pesanan Terlambat',
      nilai: op.lateOrdersCount !== null && op.lateOrdersCount !== undefined ? Number(op.lateOrdersCount) : undefined,
      nilai_teks: op.lateOrdersCount !== null && op.lateOrdersCount !== undefined ? undefined : 'Belum Tersedia',
      satuan: 'transaksi',
    },
  ];
  opRows.forEach((o) => {
    pushRow({
      bagian_laporan: 'Ringkasan Operasional',
      indikator: o.indikator,
      nilai: o.nilai,
      nilai_teks: o.nilai_teks,
      satuan: o.satuan,
    });
  });

  // 7. Heatmap Keramaian
  if (Array.isArray(heatmap.rows)) {
    heatmap.rows.forEach((rObj) => {
      (rObj.cells || []).forEach((c) => {
        pushRow({
          bagian_laporan: 'Heatmap Keramaian',
          indikator: rObj.dayName,
          jam: `${String(c.hour ?? 9).padStart(2, '0')}:00`,
          jumlah: Number(c.orders ?? 0),
          nominal: Number(c.revenue ?? 0),
          nilai: Number(c.avgOrders ?? 0),
          satuan: 'rata_rata_pesanan',
        });
      });
    });
  }

  // 8. Jenis Pesanan
  const orderTypes = Array.isArray(data?.orderTypes) ? data.orderTypes : [];
  const otTotal = orderTypes.reduce((acc, o) => acc + Number(o.count ?? 0), 0);
  orderTypes.forEach((ot) => {
    const cnt = Number(ot.count ?? 0);
    const pct = otTotal > 0 ? Math.round((cnt / otTotal) * 1000) / 10 : 0;
    pushRow({
      bagian_laporan: 'Jenis Pesanan',
      indikator: 'Distribusi Jenis Pesanan',
      jenis_pesanan: ot.label,
      jumlah: cnt,
      nominal: Number(ot.revenue ?? 0),
      persentase: pct,
      satuan: 'transaksi',
    });
  });

  // 9. Detail Performa
  let totOrders = 0;
  let totRev = 0;
  trend.forEach((t) => {
    const { tanggal, jam } = parseDateAndTime(t.date || t.label);
    const ord = Number(t.orders ?? 0);
    const rev = Number(t.revenue ?? 0);
    totOrders += ord;
    totRev += rev;
    pushRow({
      bagian_laporan: 'Detail Performa',
      indikator: `Pelanggan:${Number(t.customers ?? 0)}|Produk:${Number(t.productsSold ?? 0)}`,
      tanggal,
      jam,
      jumlah: ord,
      nominal: rev,
      nilai: ord > 0 ? Math.round(rev / ord) : 0,
      satuan: 'IDR',
    });
  });
  pushRow({
    bagian_laporan: 'Detail Performa',
    indikator: 'Grand Total',
    jumlah: totOrders,
    nominal: totRev,
    nilai: totOrders > 0 ? Math.round(totRev / totOrders) : 0,
    satuan: 'IDR',
  });

  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}
