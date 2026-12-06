/**
 * Raw Transaction CSV Exporter for Section Transaksi.
 * - UTF-8 with BOM, comma delimiter, CRLF line endings
 * - One row per transaction, zero summary mixing, numeric amounts without Rp/separators
 * - Formula injection protection & proper CSV escaping
 * - Cancellation columns left blank for non-cancelled orders
 */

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
  return Number.isFinite(n) ? String(Math.round(n)) : '';
}

export function buildTransaksiCsvContent({ data = {} }) {
  const rows = Array.isArray(data?.table?.rows) ? data.table.rows : [];

  const headers = [
    'Nomor Pesanan',
    'Tanggal',
    'Jam',
    'Jenis Pesanan',
    'Nomor Meja',
    'Kasir',
    'Jumlah Produk',
    'Metode Pembayaran',
    'Total Nominal',
    'Status Pembayaran',
    'Status Pesanan',
    'Pihak Pembatalan',
    'Alasan Pembatalan',
    'Keterangan Pembatalan',
    'Waktu Pembatalan',
  ];

  const lines = [headers.join(',')];

  rows.forEach((r) => {
    const isCancelled = r.orderStatus === 'CANCELLED';
    const line = [
      sanitizeCsvText(r.orderId || ''),
      sanitizeCsvText(r.dateOnly || String(r.createdAt || '').slice(0, 10)),
      sanitizeCsvText(r.timeOnly || String(r.createdAt || '').slice(11, 19)),
      sanitizeCsvText(r.orderType || ''),
      sanitizeCsvText(r.orderType === 'Dine In' && r.tableNumber !== '-' ? r.tableNumber : ''),
      sanitizeCsvText(r.cashier || ''),
      formatNum(r.itemCount ?? 0),
      sanitizeCsvText(r.paymentMethod || ''),
      formatNum(r.totalAmount ?? 0),
      sanitizeCsvText(PAY_STATUS_ID[r.paymentStatus] || r.paymentStatus || ''),
      sanitizeCsvText(ORDER_STATUS_ID[r.orderStatus] || r.orderStatus || ''),
      sanitizeCsvText(isCancelled ? (r.cancelledBy || 'Tidak Tercatat') : ''),
      sanitizeCsvText(isCancelled ? (r.cancelReason || 'Tidak Tercatat') : ''),
      sanitizeCsvText(isCancelled ? (r.cancelNote || '') : ''),
      sanitizeCsvText(isCancelled ? (r.cancelledAt || 'Tidak Tercatat') : ''),
    ];
    lines.push(line.join(','));
  });

  return '\uFEFF' + lines.join('\r\n');
}
