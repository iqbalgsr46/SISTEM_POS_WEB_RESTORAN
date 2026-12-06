import { jakartaDate } from '../admin-data.mjs';

export const PRESET_LABELS = {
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

export const ORDER_STATUS_ID = {
  PENDING: 'Menunggu',
  PROCESSING: 'Diproses',
  COOKING: 'Dimasak',
  READY: 'Siap Saji',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

export const PAY_STATUS_ID = {
  PAID: 'Lunas',
  PENDING: 'Belum Dibayar',
  UNPAID: 'Belum Dibayar',
  FAILED: 'Gagal',
};

export const TAB_CONTEXTUAL_KEYS = {
  ringkasan: ['orderType', 'paymentMethod'],
  penjualan: ['orderType', 'paymentMethod', 'category'],
  transaksi: ['orderType', 'paymentMethod', 'status', 'paymentStatus', 'cashier'],
  menu: ['category', 'menuName'],
  pembayaran: ['paymentMethod', 'paymentStatus'],
  meja: ['tableNumber'],
  pelayanan: ['orderType', 'slaStatus'],
  pelanggan: ['orderType'],
};

export function createDefaultGlobalFilters() {
  const today = jakartaDate();
  const [y, m] = today.split('-');
  return {
    preset: 'this_month',
    start: `${y}-${m}-01`,
    end: today,
    compare: 'none',
    compareStart: today,
    compareEnd: today,
  };
}

export function createDefaultContextualFilters() {
  return {
    orderType: 'ALL',
    paymentMethod: 'ALL',
    status: 'ALL',
    paymentStatus: 'ALL',
    category: 'ALL',
    tableNumber: 'ALL',
    cashier: '',
    slaStatus: 'ALL',
    menuName: '',
  };
}

export function fmtNum(v) {
  const n = Math.round(Number(v ?? 0));
  return Number.isFinite(n) ? n.toLocaleString('id-ID') : '0';
}

export function fmtPct(v) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return '0%';
  return `${n.toFixed(1).replace(/\.0$/, '').replace('.', ',')}%`;
}

export function fmtCompactRp(v) {
  const n = Number(v || 0);
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toFixed(1)}M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)}rb`;
  return `Rp${Math.round(n)}`;
}

export function formatPeriodRange(start, end) {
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

export function sanitizeExcelText(val) {
  if (val === null || val === undefined) return '';
  const str = String(val);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

export function sanitizeCsvText(val) {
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

export function formatWibNow() {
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

export function formatWibTimeShort() {
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date()) + ' WIB'
  );
}

export function buildDashboardFilename(dateStr, isSimulation, ext = 'xlsx') {
  const safeDate = String(dateStr || jakartaDate()).slice(0, 10);
  const simSuffix = isSimulation ? '_Simulasi' : '';
  return `MieElonMusk_Dashboard_${safeDate}${simSuffix}.${ext}`;
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

/**
 * Browser helper: load logo PNG onto dark #14181F canvas and return raw JPEG bytes + dimensions.
 */
export async function loadLogoJpegBytes(url = '/images/icon-dinein-bowl.png') {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const size = 120;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#14181F';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 4, 4, size - 8, size - 8);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
    const base64 = dataUrl.split(',')[1];
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, width: size, height: size };
  } catch {
    return null;
  }
}
