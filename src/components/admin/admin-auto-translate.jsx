"use client";

import { useEffect, useRef } from "react";

// Comprehensive Indonesian -> English dictionary for /admin pages whose JSX
// copy is kept in Indonesian (dashboard, reports tabs, orders, menu, tables, archive).
// Stored exact originals are restored via WeakMap when toggling back to ID.
const EXACT_PHRASES = {
  // Common actions & controls
  "Produksi": "Production",
  "Simulasi": "Simulation",
  "Muat Ulang": "Reload",
  "Muat ulang": "Reload",
  "Reset": "Reset",
  "Terapkan": "Apply",
  "Simpan": "Save",
  "Simpan menu": "Save menu",
  "Menyimpan...": "Saving...",
  "Batal": "Cancel",
  "Hapus": "Delete",
  "Edit": "Edit",
  "Rincian": "Details",
  "Tutup rincian": "Close details",
  "Tutup": "Close",
  "Batalkan": "Cancel",
  "Batalkan pesanan": "Cancel order",
  "Kembalikan": "Restore",
  "Hapus Permanen": "Delete Permanently",
  "Export Laporan": "Export Report",
  "Ekspor Laporan": "Export Report",
  "Mengekspor...": "Exporting...",
  "Pilih": "Choose",
  "Ganti": "Replace",
  "Mengunggah...": "Uploading...",
  "Tindakan": "Actions",
  "Aksi": "Actions",
  "No": "No",
  "Memuat data terbaru...": "Loading latest data...",
  "Memuat...": "Loading...",
  "Lainnya": "Other",
  "Semua": "All",
  "Aktif": "Active",
  "Nonaktif": "Disabled",
  "Disetujui": "Approved",
  "Menunggu": "Pending",
  "Ditolak": "Rejected",
  "Tersedia": "Available",
  "Habis": "Sold Out",
  "Kosong": "Available",
  "Terisi": "Occupied",
  "Dibersihkan": "Cleaning",
  "Lunas": "Paid",
  "Belum Dibayar": "Unpaid",
  "Dimasak": "Cooking",
  "Siap disajikan": "Ready to serve",
  "Siap Saji": "Ready",
  "Selesai": "Completed",
  "Dibatalkan": "Cancelled",
  "Tepat Waktu": "On Time",
  "Terlambat": "Late",
  "Ya": "Yes",
  "Tidak": "No",
  "Kasir Fisik": "Walk-In POS",
  "Kios Lobby": "Lobby Kiosk",
  "dari": "of",
  "Orang": "Guests",
  "orang": "guests",
  "transaksi": "transactions",
  "meja": "tables",
  "kosong": "available",
  "dengan tiket aktif": "with active ticket",
  "Meja Tersedia": "Tables Available",
  "Meja Terisi": "Tables Occupied",
  "Pesanan Selesai Hari Ini": "Completed Orders Today",
  "Belum ada data grafik.": "No chart data yet.",
  "Performa Bisnis Utama": "Core Business Performance",
  "Produk Terjual": "Products Sold",
  "Indikator keuangan utama periode terpilih": "Key financial indicators for the selected period",
  "Total pendapatan lunas aktual": "Actual total paid revenue",
  "Pendapatan dibagi transaksi berhasil": "Revenue divided by completed transactions",
  "Pesanan berhasil (tidak termasuk dibatalkan)": "Completed orders (excluding cancelled)",
  "Cash & QRIS (kontribusi nominal lunas)": "Cash & QRIS (paid amount share)",
  "Total Bayar": "Total Paid",
  "Berdasarkan jumlah terjual & harga historis": "Based on quantity sold & historical price",
  "5 Menu Kurang Diminati": "5 Least Popular Menu Items",
  "Menu aktif & tersedia dengan penjualan terendah": "Active & available items with lowest sales",
  "Heatmap Jam Keramaian (WIB)": "Peak Hours Heatmap (WIB)",
  "Intensitas pesanan per jam operasional dan hari": "Order intensity by operating hour and day",
  "Hari Teramai": "Busiest Day",
  "Jam Teramai": "Busiest Hour",
  "Hari Tersepi": "Quietest Day",
  "Jam Tersepi": "Quietest Hour",
  "Sepi": "Quiet",
  "Sangat Ramai": "Very Busy",
  "Indikator kualitas layanan & kendala": "Service quality & issue indicators",
  "Pesanan Dibatalkan": "Cancelled Orders",
  "Okupansi Meja": "Table Occupancy",
  "Senin": "Monday",
  "Selasa": "Tuesday",
  "Rabu": "Wednesday",
  "Kamis": "Thursday",
  "Jumat": "Friday",
  "Sabtu": "Saturday",
  "Minggu": "Sunday",
  "Menu Terhapus (": "Deleted Menu (",
  "Meja Terhapus (": "Deleted Tables (",
  "Akun Staf Terhapus (": "Deleted Staff Accounts (",
  "Ringkasan performa operasional restoran Mie Elon Musk (": "Operational performance summary for Mie Elon Musk (",
  "Hari Ini •": "Today •",
  "Grafik Penjualan (": "Sales Chart (",
  "order di luar jam (": "off-hour orders (",

  // Dashboard (/admin)
  "Dashboard Operasional & Analitik": "Operational & Analytics Dashboard",
  "Pendapatan Hari Ini": "Today's Revenue",
  "Total Order": "Total Orders",
  "Ketersediaan Meja": "Table Availability",
  "Jumlah Pelanggan": "Guest Count",
  "Real-Time": "Real-Time",
  "Belum tercatat": "Not recorded",
  "Belum ada data tamu": "No guest data yet",
  "Tren pendapatan per jam": "Hourly revenue trend",
  "Distribusi order per jam": "Hourly order distribution",
  "hari ini": "today",
  "Grafik Penjualan": "Sales Chart",
  "Per Jam": "Hourly",
  "Pendapatan": "Revenue",
  "Order": "Orders",
  "Produk": "Products",
  "Jam Operasional: 09:00 – 23:00 WIB": "Operating Hours: 09:00 – 23:00 WIB",
  "Jam Operasional: 09:00 - 23:00 WIB": "Operating Hours: 09:00 - 23:00 WIB",
  "Live Order (Real-Time)": "Live Orders (Real-Time)",
  "Order Masuk": "Incoming Orders",
  "Order Diterima": "Accepted Orders",
  "Di Dapur": "In Kitchen",
  "Siap Disajikan": "Ready to Serve",
  "Top 5 Menu Terlaris": "Top 5 Best-Selling Menu",
  "Denah Meja Restoran": "Restaurant Floor Plan",
  "Denah Meja": "Floor Plan",
  "Kalender Operasional": "Operational Calendar",
  "Agenda Restoran": "Restaurant Agenda",
  "Performa Layanan": "Service Performance",
  "Ringkasan Operasional": "Operational Summary",
  "Ringkasan Keuangan": "Financial Summary",
  "Distribusi Jenis Pesanan": "Order Type Distribution",
  "Distribusi Metode Pembayaran": "Payment Method Distribution",
  "Tidak ada order aktif": "No active orders",
  "Tidak ada data": "No data available",
  "Belum ada data": "No data yet",

  // /admin/orders
  "Kelola pesanan": "Manage orders",
  "Telusuri pesanan berdasarkan status, sumber, dan tanggal Jakarta. Periksa rincian sebelum membatalkan pesanan aktif.":
    "Browse orders by status, source, and Jakarta date. Review details before cancelling active orders.",
  "Status": "Status",
  "Semua status": "All statuses",
  "Sumber": "Source",
  "Semua sumber": "All sources",
  "Tanggal (WIB)": "Date (WIB)",
  "Pesanan": "Order",
  "Pelanggan": "Customer",
  "Total": "Total",
  "Sumber / meja": "Source / table",
  "Pembayaran": "Payment",
  "Catatan pesanan:": "Order notes:",
  "Tidak ada pesanan untuk filter ini.": "No orders match this filter.",

  // /admin/menu
  "Kelola menu": "Manage menu",
  "Atur katalog dan harga menu terpadu. Perubahan otomatis berlaku untuk seluruh kanal pemesanan (Dine-in, Takeaway, Kios, dan Kasir POS).":
    "Manage unified menu catalog and pricing. Changes apply automatically across all ordering channels (Dine-in, Takeaway, Kiosk, and POS).",
  "Tambah menu": "Add menu",
  "Tambah menu baru": "Add new menu",
  "Lengkapi formulir di bawah untuk memperbarui katalog menu sistem POS.":
    "Complete the form below to update the POS menu catalog.",
  "Kanal": "Channel",
  "Semua kanal (Ditautkan)": "All channels (Linked)",
  "Cari menu": "Search menu",
  "Nama atau kategori": "Name or category",
  "Harga": "Price",
  "Harga (Rp)": "Price (IDR)",
  "Stasiun": "Station",
  "Dapur": "Kitchen",
  "Bar / minuman": "Bar / drinks",
  "Stok": "Stock",
  "Dibuat": "Created",
  "Diperbarui": "Updated",
  "Nama menu": "Menu name",
  "ID kategori": "Category ID",
  "Gunakan ID yang sama untuk mengelompokkan menu.": "Use the same ID to group menu items.",
  "Nama kategori": "Category name",
  "Urutan tampilan": "Display order",
  "Foto menu": "Menu photo",
  "Unggah foto menu": "Upload menu photo",
  "Deskripsi singkat": "Short description",
  "Deskripsi": "Description",
  "Menu terhubung otomatis ke seluruh kanal (Dine-in, Takeaway, Kios, dan Kasir POS) serta tersinkronisasi dengan status ketersediaan stok dapur.":
    "Menu items sync automatically across all channels (Dine-in, Takeaway, Kiosk, and POS) and stay aligned with kitchen stock availability.",
  "Belum ada menu yang terdaftar. Tambahkan menu pertama.":
    "No menu items registered yet. Add your first menu item.",
  "Tidak ada menu dengan stok tersedia.": "No menu items currently in stock.",
  "Semua stok tersedia. Tidak ada menu dengan stok habis.":
    "All items are in stock. No sold-out menu items.",
  "Tidak ada menu yang cocok dengan filter saat ini.":
    "No menu items match the current filters.",

  // /admin/tables
  "Pantau tiket dan ubah status meja. Pilih status, lalu Simpan.":
    "Monitor active tickets and update table status. Pick a status, then click Save.",
  "Tambah meja": "Add table",
  "Status saat ini": "Current status",
  "Tiket aktif": "Active ticket",
  "Ubah status": "Change status",
  "Tidak ada tiket": "No active ticket",
  "Pesanan aktif": "Active order",
  "Belum ada meja. Tambahkan meja untuk mulai menerima pesanan dine-in.":
    "No tables yet. Add a table to start accepting dine-in orders.",
  "Nomor meja baru dibuat otomatis. Meja dengan tiket aktif tidak dapat dikosongkan atau diarsipkan; riwayat arsip tetap tersimpan.":
    "New table numbers are generated automatically. Tables with active tickets cannot be cleared or archived; archive history is preserved.",

  // /admin/archive
  "Arsip & Sampah": "Archive & Trash",
  "Kelola item menu, meja, dan akun staf yang telah dihapus. Anda dapat memulihkannya kembali atau menghapusnya secara permanen.":
    "Manage deleted menu items, tables, and staff accounts. You can restore them or permanently delete them.",
  "Kategori / Kanal": "Category / Channel",
  "Nomor Meja": "Table Number",
  "Identitas": "Identity",
  "Tipe Login": "Login Type",
  "Waktu Dihapus": "Deleted At",
  "Tidak ada item menu di dalam arsip. Semua menu saat ini aktif.":
    "No menu items in archive. All menu items are currently active.",
  "Tidak ada meja di dalam arsip. Semua meja saat ini aktif.":
    "No tables in archive. All tables are currently active.",
  "Tidak ada akun staf di dalam arsip.": "No staff accounts in archive.",
  "Menghapus permanen meja yang masih memiliki riwayat transaksi pelanggan dilindungi oleh server agar integritas laporan audit tetap utuh.":
    "Permanently deleting tables with existing customer transaction history is blocked by the server to preserve audit integrity.",

  // /admin/reports — Header, Tabs & Filter Toolbar
  "Pusat laporan dan analisis performa bisnis Mie Elon Musk":
    "Mie Elon Musk business performance reports and analytics hub",
  "Ringkasan": "Summary",
  "Penjualan": "Sales",
  "Transaksi": "Transactions",
  "Menu": "Menu",
  "Meja": "Tables",
  "Pembayaran": "Payments",
  "Pelayanan": "Service",
  "PERIODE": "PERIOD",
  "Periode": "Period",
  "Hari Ini": "Today",
  "Kemarin": "Yesterday",
  "Minggu Ini": "This Week",
  "Bulan Ini": "This Month",
  "Tahun Ini": "This Year",
  "Custom": "Custom",
  "Tanpa Perbandingan": "No Comparison",
  "Periode Sebelumnya": "Previous Period",
  "Periode Sama Tahun Lalu": "Same Period Last Year",
  "Custom Comparison": "Custom Comparison",
  "Pilih tanggal mulai": "Select start date",
  "Pilih tanggal selesai": "Select end date",
  "Semua Jenis Pesanan": "All Order Types",
  "Semua Pembayaran": "All Payments",
  "Semua Kategori": "All Categories",
  "Makanan": "Food",
  "Minuman": "Drinks",
  "Cemilan": "Snacks",
  "Nama menu...": "Menu name...",
  "Semua Status": "All Statuses",
  "Semua Bayar": "All Payment Statuses",
  "Semua Kasir": "All Cashiers",
  "Semua 30 Meja": "All 30 Tables",
  "Semua Status SLA": "All SLA Statuses",

  // /admin/reports — Meja tab (shown in user screenshot)
  "Total Penggunaan Meja": "Total Table Usage",
  "Okupansi Saat Ini": "Current Occupancy",
  "Rata-rata Durasi": "Average Duration",
  "Paling Sering Dipakai": "Most Used",
  "Paling Jarang Dipakai": "Least Used",
  "Ringkasan Status & Penggunaan 30 Meja": "30-Table Status & Usage Summary",
  "Klik kartu meja untuk melihat detail statistik meja pada periode terpilih":
    "Click a table card to view detailed statistics for the selected period",
  "Frekuensi Penggunaan 30 Meja": "30-Table Usage Frequency",
  "Jumlah penggunaan per nomor meja": "Usage count per table number",
  "Jam Penggunaan Meja (WIB)": "Table Usage Hours (WIB)",
  "Distribusi kedatangan tamu Dine-In per jam": "Hourly Dine-In guest arrivals distribution",
  "Riwayat & Statistik 30 Meja": "30-Table History & Statistics",
  "Frekuensi Pakai": "Usage Count",
  "Total Tamu": "Total Guests",
  "Rata-rata Durasi (mnt)": "Avg Duration (min)",

  // /admin/reports — Menu, Pembayaran, Pelayanan, Pelanggan, Summary, Sales, Transactions
  "Total Produk Terjual": "Total Products Sold",
  "Menu Terlaris": "Top-Selling Menu",
  "Kurang Diminati": "Least Popular",
  "Pendapatan Tertinggi": "Highest Revenue",
  "Kontribusi Pendapatan Kategori": "Category Revenue Contribution",
  "Proporsi omset per kategori menu": "Revenue share by menu category",
  "Total Menu": "Total Menu",
  "Penjualan Berdasarkan Kategori": "Sales by Category",
  "Perbandingan omset kotor tiap kategori": "Gross sales comparison per category",
  "Ranking Penjualan Menu (Top 10)": "Menu Sales Ranking (Top 10)",
  "Diurutkan berdasarkan kuantitas terjual dan kontribusi pendapatan":
    "Sorted by quantity sold and revenue contribution",
  "Tabel Performa Menu Historis": "Historical Menu Performance Table",
  "Total Pembayaran Lunas": "Total Paid Amount",
  "Total Nominal Cash": "Total Cash Amount",
  "Total Nominal QRIS": "Total QRIS Amount",
  "Transaksi Cash": "Cash Transactions",
  "Transaksi QRIS": "QRIS Transactions",
  "Distribusi Nominal (Cash vs QRIS)": "Amount Distribution (Cash vs QRIS)",
  "Total Lunas": "Total Paid",
  "Tren Pembayaran Cash & QRIS": "Cash & QRIS Payment Trend",
  "Perbandingan nominal harian berdasarkan metode pembayaran":
    "Daily amount comparison by payment method",
  "Riwayat Pembayaran (Cash & QRIS)": "Payment History (Cash & QRIS)",
  "Respons Kasir": "Cashier Response",
  "Proses Dapur": "Kitchen Prep",
  "Penyelesaian Pesanan": "Order Completion",
  "Pesanan Terlambat": "Late Orders",
  "Ketepatan Waktu SLA": "SLA On-Time Rate",
  "Total Selesai": "Total Completed",
  "Tren Durasi Penyelesaian Pesanan (menit)": "Order Completion Time Trend (min)",
  "Rata-rata waktu total pesanan selesai per hari": "Average total completion time per day",
  "Perbandingan Rata-rata Durasi Tahap": "Average Stage Duration Comparison",
  "Kasir, dapur, dan total waktu penyelesaian (menit)":
    "Cashier, kitchen, and total completion time (min)",
  "Kepatuhan Target Waktu Layanan (SLA)": "Service Time Target (SLA) Compliance",
  "Belum ada data selesai": "No completed data yet",
  "Rincian Durasi Pelayanan per Pesanan": "Service Duration per Order",
  "Total Pelanggan Dilayani": "Total Guests Served",
  "Rata-rata per Hari": "Daily Average",
  "Rata-rata Pengeluaran": "Average Spend",
  "Dine In vs Takeaway": "Dine In vs Takeaway",
  "Komposisi Jenis Layanan": "Service Type Mix",
  "Perbandingan jumlah tamu Dine-In vs Takeaway": "Dine-In vs Takeaway guest comparison",
  "Tren Jumlah Pelanggan": "Guest Count Trend",
  "Perkembangan jumlah tamu harian": "Daily guest count progression",
  "Jam Kedatangan Pelanggan (WIB)": "Guest Arrival Hours (WIB)",
  "Distribusi kunjungan tamu per jam operasional": "Guest visit distribution per operating hour",
  "Rincian Data Pelanggan": "Customer Data Details",
  "Distribusi Status Pesanan": "Order Status Distribution",
  "Komposisi seluruh pesanan berdasarkan status operasional aktual":
    "Order breakdown by actual operational status",
  "Distribusi Status Pembayaran": "Payment Status Distribution",
  "Dimensi pembayaran independen (tidak mencampur status batal sebagai refund)":
    "Independent payment dimension (does not treat cancelled orders as refunds)",
  "Jumlah Order": "Order Count",
  "Total Pendapatan": "Total Revenue",
  "Total Pesanan": "Total Orders",
  "Total Pelanggan": "Total Guests",
  "Rata-rata Transaksi": "Average Order Value",
  "Rata-rata Order": "Average Order",
  "Penjualan Kotor": "Gross Sales",
  "Penjualan Bersih": "Net Sales",
  "Total Diskon": "Total Discount",
  "Pembanding": "Comparison",
  "ID Transaksi": "Transaction ID",
  "ID Pesanan": "Order ID",
  "Tanggal & Waktu (WIB)": "Date & Time (WIB)",
  "Waktu (WIB)": "Time (WIB)",
  "Jenis": "Type",
  "Kasir": "Cashier",
  "Metode": "Method",
  "Status Pesanan": "Order Status",
  "Status Bayar": "Payment Status",
  "Nama Menu": "Menu Name",
  "Kategori": "Category",
  "Harga Transaksi": "Unit Price",
  "Terjual": "Sold",
  "Kontribusi (%)": "Share (%)",
  "Nominal": "Amount",
  "Bersih": "Net",
  "Kasir (mnt)": "Cashier (min)",
  "Dapur (mnt)": "Kitchen (min)",
  "Total (mnt)": "Total (min)",
  "Status SLA": "SLA Status",
  "Nama Pelanggan": "Customer Name",
  "Jml Tamu": "Guests",
  "Pengeluaran": "Spend",
  "Rata-rata / Tamu": "Avg / Guest",
  "Status Saat Ini": "Current Status",
  "Cari...": "Search...",
  "Menampilkan": "Showing",
  "baris per halaman": "rows per page",
  "Halaman": "Page",
  "Sebelumnya": "Previous",
  "Berikutnya": "Next",
  "Unduh PDF": "Download PDF",
  "Unduh Excel": "Download Excel",
  "Unduh CSV": "Download CSV",
};

const FILTER_MAP = {
  "Ringkasan": "Summary",
  "Penjualan": "Sales",
  "Transaksi": "Transactions",
  "Menu": "Menu",
  "Pembayaran": "Payments",
  "Meja": "Tables",
  "Pelayanan": "Service",
  "Pelanggan": "Customers",
};

const REGEX_RULES = [
  [/^Filter\s+(.+)$/i, (_, tab) => `${FILTER_MAP[tab] || tab} Filter`],
  [/^Tables\s+(\d+)$/, (_, n) => `Table ${n}`],
  [/^Meja\s+(\d+)$/, (_, n) => `Table ${n}`],
  [/^Semua\s+(\d+)\s+Meja$/, (_, n) => `All ${n} Tables`],
  [/^Total\s+(\d+)\s+data ditemukan$/, (_, n) => `Total ${n} records found`],
  [/^(\d+)\s*\/\s*hal$/, (_, n) => `${n} / page`],
  [/^Halaman\s+(\d+)\s+dari\s+(\d+)$/, (_, a, b) => `Page ${a} of ${b}`],
  [/^Page\s+(\d+)\s+dari\s+(\d+)$/, (_, a, b) => `Page ${a} of ${b}`],
  [/^(\d+(?:[.,]\d+)?)\s*kali$/, (_, n) => `${n} times`],
  [/^(\d+(?:[.,]\d+)?)\s*mnt$/, (_, n) => `${n} min`],
  [/^(\d+(?:[.,]\d+)?)\s*Org$/, (_, n) => `${n} Guests`],
  [/^(\d+(?:[.,]\d+)?)\s*org$/, (_, n) => `${n} guests`],
  [/^(\d+)\s+Meja\s+Tersedia$/, (_, n) => `${n} Tables Available`],
  [/^(\d+)\s+Meja\s+Terisi$/, (_, n) => `${n} Tables Occupied`],
  [/^(\d+)\s+Terisi\s*·\s*(\d+)\s+Dibersihkan$/, (_, a, b) => `${a} Occupied · ${b} Cleaning`],
  [/^(\d+)\s+meja$/, (_, n) => `${n} tables`],
  [/^(\d+)\s+kosong$/, (_, n) => `${n} available`],
  [/^(\d+)\s+dengan tiket aktif$/, (_, n) => `${n} with active ticket`],
  [/^(\d+)\s+Order$/, (_, n) => `${n} Orders`],
  [/^Menu Terhapus\s*\((\d+)\)$/, (_, n) => `Deleted Menu (${n})`],
  [/^Meja Terhapus\s*\((\d+)\)$/, (_, n) => `Deleted Tables (${n})`],
  [/^Akun Staf Terhapus\s*\((\d+)\)$/, (_, n) => `Deleted Staff Accounts (${n})`],
  [/^\+(\d+)\s+order di luar jam\s*\((.+)\)$/, (_, n, amt) => `+${n} off-hour orders (${amt})`],
  [/^Edit menu:\s*(.+)$/, (_, name) => `Edit menu: ${name}`],
  [/^Ringkasan performa operasional restoran Mie Elon Musk\s*\((.+)\)\.$/, (_, dt) => `Operational performance summary for Mie Elon Musk (${dt}).`],
  [/^Hari Ini\s*•\s*(.+)$/, (_, dt) => `Today • ${dt}`],
  [/^Grafik Penjualan\s*\(Per Jam\s*•\s*(.+)\)$/, (_, hrs) => `Sales Chart (Hourly • ${hrs})`],
  [/^(\d+(?:\.\d+)?)%\s+Tepat Waktu$/, (_, p) => `${p}% On Time`],
  [/^Total\s+(\d+)\s+transaksi lunas$/, (_, n) => `Total ${n} paid transactions`],
  [/\bDes\b/g, "Dec"],
  [/\bMei\b/g, "May"],
  [/\bAgu\b/g, "Aug"],
  [/\bOkt\b/g, "Oct"],
];

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "SVG", "PATH", "CIRCLE", "RECT", "LINE", "POLYLINE", "POLYGON"]);

function translateString(raw) {
  if (!raw) return null;
  const leading = raw.match(/^\s*/)[0];
  const trailing = raw.match(/\s*$/)[0];
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed === "Meja" && trailing.length > 0) {
    return `${leading}Table${trailing}`;
  }
  if (Object.prototype.hasOwnProperty.call(EXACT_PHRASES, trimmed)) {
    return `${leading}${EXACT_PHRASES[trimmed]}${trailing}`;
  }
  for (const [re, replacer] of REGEX_RULES) {
    if (re.test(trimmed)) {
      const replaced = trimmed.replace(re, replacer);
      if (replaced !== trimmed) {
        return `${leading}${replaced}${trailing}`;
      }
    }
  }
  return null;
}

export function AdminAutoTranslator({ enabled, targetSelector = "#admin-content" }) {
  const originalTextMap = useRef(new WeakMap());
  const originalAttrMap = useRef(new WeakMap());
  const applyingRef = useRef(false);

  useEffect(() => {
    const getRoots = () => {
      const roots = [];
      const main = document.querySelector(targetSelector);
      if (main) roots.push(main);
      document.querySelectorAll('[role="dialog"]').forEach((dialog) => {
        if (!main || !main.contains(dialog)) roots.push(dialog);
      });
      return roots;
    };

    const restoreRoot = (root) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (originalTextMap.current.has(node)) {
          const orig = originalTextMap.current.get(node);
          if (node.nodeValue !== orig) node.nodeValue = orig;
        }
      }
      root.querySelectorAll("[placeholder], [aria-label], [title]").forEach((el) => {
        const saved = originalAttrMap.current.get(el);
        if (!saved) return;
        for (const [attr, val] of Object.entries(saved)) {
          if (el.getAttribute(attr) !== val) el.setAttribute(attr, val);
        }
      });
    };

    const translateRoot = (root) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const parent = node.parentElement;
        if (!parent || SKIP_TAGS.has(parent.tagName) || parent.closest("[data-no-translate], svg")) {
          continue;
        }
        const current = node.nodeValue;
        const next = translateString(current);
        if (next && next !== current) {
          if (!originalTextMap.current.has(node)) {
            originalTextMap.current.set(node, current);
          }
          node.nodeValue = next;
        }
      }

      root.querySelectorAll("[placeholder], [aria-label], [title]").forEach((el) => {
        if (el.closest("[data-no-translate]")) return;
        ["placeholder", "aria-label", "title"].forEach((attr) => {
          const current = el.getAttribute(attr);
          if (!current) return;
          const next = translateString(current);
          if (next && next !== current) {
            const saved = originalAttrMap.current.get(el) || {};
            if (!(attr in saved)) saved[attr] = current;
            originalAttrMap.current.set(el, saved);
            el.setAttribute(attr, next);
          }
        });
      });
    };

    const run = () => {
      if (applyingRef.current) return;
      applyingRef.current = true;
      try {
        getRoots().forEach((root) => {
          if (enabled) translateRoot(root);
          else restoreRoot(root);
        });
      } finally {
        applyingRef.current = false;
      }
    };

    run();
    if (!enabled) return undefined;

    let rafId = null;
    const scheduleRun = () => {
      if (applyingRef.current || rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        run();
      });
    };

    const observer = new MutationObserver(scheduleRun);
    const main = document.querySelector(targetSelector);
    if (main) {
      observer.observe(main, { childList: true, subtree: true, characterData: true });
    }
    observer.observe(document.body, { childList: true });

    // Brief delayed pass to catch async re-renders after client-side route navigation
    const lateTimer = window.setTimeout(run, 350);

    return () => {
      observer.disconnect();
      window.clearTimeout(lateTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [enabled, targetSelector]);

  return null;
}
