"use client";

import {
  Armchair,
  LayoutGrid,
  Receipt,
  Timer,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import { ANALYTICS_CARD } from '@/features/admin/reports/analytics-ui';
import { AnalyticsSummaryView } from '@/features/admin/reports/analytics-summary-view';
import { AnalyticsSalesView } from '@/features/admin/reports/analytics-sales-view';
import { AnalyticsTransactionsView } from '@/features/admin/reports/analytics-transactions-view';
import { AnalyticsMenuView } from '@/features/admin/reports/analytics-menu-view';
import { AnalyticsPaymentView } from '@/features/admin/reports/analytics-payment-view';
import { AnalyticsTablesView } from '@/features/admin/reports/analytics-tables-view';
import { AnalyticsServiceView } from '@/features/admin/reports/analytics-service-view';
import { AnalyticsCustomersView } from '@/features/admin/reports/analytics-customers-view';

export const REPORT_TABS = [
  { id: 'ringkasan', label: 'Ringkasan', fullLabel: 'Ringkasan Laporan', icon: LayoutGrid },
  { id: 'penjualan', label: 'Penjualan', fullLabel: 'Laporan Penjualan', icon: TrendingUp },
  { id: 'transaksi', label: 'Transaksi', fullLabel: 'Laporan Transaksi', icon: Receipt },
  { id: 'menu', label: 'Menu', fullLabel: 'Laporan Menu', icon: Utensils },
  { id: 'pembayaran', label: 'Pembayaran', fullLabel: 'Laporan Pembayaran', icon: Wallet },
  { id: 'meja', label: 'Meja', fullLabel: 'Laporan Meja', icon: Armchair },
  { id: 'pelayanan', label: 'Pelayanan', fullLabel: 'Laporan Pelayanan', icon: Timer },
  { id: 'pelanggan', label: 'Pelanggan', fullLabel: 'Laporan Pelanggan', icon: Users },
];

export function getTabColumns(tab) {
  switch (tab) {
    case 'ringkasan':
      return [
        { key: 'date', label: 'Tanggal (WIB)', sortable: true },
        { key: 'orders', label: 'Jumlah Order', type: 'number', sortable: true, sum: true },
        { key: 'revenue', label: 'Total Pendapatan', type: 'currency', sortable: true, sum: true },
        { key: 'compareRevenue', label: 'Pembanding', type: 'currency', sortable: true },
      ];
    case 'penjualan':
      return [
        { key: 'date', label: 'Tanggal (WIB)', sortable: true },
        { key: 'orders', label: 'Order', type: 'number', sortable: true, sum: true },
        { key: 'gross', label: 'Penjualan Kotor', type: 'currency', sortable: true, sum: true },
        { key: 'refund', label: 'Refund', type: 'currency', sortable: true, sum: true },
        { key: 'net', label: 'Penjualan Bersih', type: 'currency', sortable: true, sum: true },
        { key: 'aov', label: 'Rata-rata Order', type: 'currency', sortable: true },
      ];
    case 'transaksi':
      return [
        { key: 'txId', label: 'ID Transaksi', sortable: true },
        { key: 'orderId', label: 'ID Pesanan', sortable: true },
        { key: 'createdAt', label: 'Tanggal & Waktu (WIB)', sortable: true },
        { key: 'customerName', label: 'Pelanggan', sortable: true },
        { key: 'orderType', label: 'Jenis', sortable: true },
        { key: 'tableNumber', label: 'Meja', sortable: true },
        { key: 'cashier', label: 'Kasir', sortable: true },
        { key: 'paymentMethod', label: 'Metode', sortable: true },
        { key: 'totalAmount', label: 'Total', type: 'currency', sortable: true, sum: true },
        { key: 'orderStatus', label: 'Status Pesanan', sortable: true },
        { key: 'paymentStatus', label: 'Status Bayar', sortable: true },
      ];
    case 'menu':
      return [
        { key: 'rank', label: '#', type: 'number', sortable: true },
        { key: 'name', label: 'Nama Menu', sortable: true },
        { key: 'category', label: 'Kategori', sortable: true },
        { key: 'avgPrice', label: 'Harga Transaksi', type: 'currency', sortable: true },
        { key: 'qty', label: 'Terjual', type: 'number', sortable: true, sum: true },
        { key: 'revenue', label: 'Pendapatan', type: 'currency', sortable: true, sum: true },
        { key: 'contributionPct', label: 'Kontribusi (%)', type: 'number', sortable: true },
      ];
    case 'pembayaran':
      return [
        { key: 'txId', label: 'ID Transaksi', sortable: true },
        { key: 'orderId', label: 'ID Pesanan', sortable: true },
        { key: 'createdAt', label: 'Tanggal & Waktu (WIB)', sortable: true },
        { key: 'method', label: 'Metode', sortable: true },
        { key: 'paymentStatus', label: 'Status', sortable: true },
        { key: 'amount', label: 'Nominal', type: 'currency', sortable: true, sum: true },
        { key: 'refund', label: 'Refund', type: 'currency', sortable: true, sum: true },
        { key: 'net', label: 'Bersih', type: 'currency', sortable: true, sum: true },
      ];
    case 'meja':
      return [
        { key: 'tableNumber', label: 'Meja', sortable: true },
        { key: 'currentStatus', label: 'Status Saat Ini', sortable: true },
        { key: 'usageCount', label: 'Frekuensi Pakai', type: 'number', sortable: true, sum: true },
        { key: 'guests', label: 'Total Tamu', type: 'number', sortable: true, sum: true },
        { key: 'revenue', label: 'Pendapatan', type: 'currency', sortable: true, sum: true },
        { key: 'avgDurationMin', label: 'Rata-rata Durasi (mnt)', type: 'number', sortable: true },
      ];
    case 'pelayanan':
      return [
        { key: 'orderId', label: 'ID Pesanan', sortable: true },
        { key: 'createdAt', label: 'Waktu (WIB)', sortable: true },
        { key: 'orderType', label: 'Jenis', sortable: true },
        { key: 'cashierMin', label: 'Kasir (mnt)', type: 'number', sortable: true },
        { key: 'kitchenMin', label: 'Dapur (mnt)', type: 'number', sortable: true },
        { key: 'totalMin', label: 'Total (mnt)', type: 'number', sortable: true },
        { key: 'slaStatus', label: 'Status SLA', sortable: true },
      ];
    case 'pelanggan':
      return [
        { key: 'orderId', label: 'ID Pesanan', sortable: true },
        { key: 'createdAt', label: 'Waktu (WIB)', sortable: true },
        { key: 'customerName', label: 'Nama Pelanggan', sortable: true },
        { key: 'orderType', label: 'Jenis', sortable: true },
        { key: 'tableNumber', label: 'Meja', sortable: true },
        { key: 'guestCount', label: 'Jml Tamu', type: 'number', sortable: true, sum: true },
        { key: 'totalAmount', label: 'Pengeluaran', type: 'currency', sortable: true, sum: true },
        { key: 'avgPerGuest', label: 'Rata-rata / Tamu', type: 'currency', sortable: true },
      ];
    default:
      return [];
  }
}

export function getTabKpisForExport(tab, data) {
  if (!data?.kpis) return [];
  const k = data.kpis;
  switch (tab) {
    case 'ringkasan':
      return [
        { label: 'Total Pendapatan', rawValue: k.revenue?.value, displayValue: money(k.revenue?.value || 0), isCurrency: true },
        { label: 'Total Pesanan', rawValue: k.orders?.value, displayValue: String(k.orders?.value || 0) },
        { label: 'Total Pelanggan', rawValue: k.customers?.value, displayValue: String(k.customers?.value || 0) },
        { label: 'Rata-rata Transaksi', rawValue: k.aov?.value, displayValue: money(k.aov?.value || 0), isCurrency: true },
      ];
    case 'penjualan':
      return [
        { label: 'Total Pendapatan', rawValue: k.totalRevenue, displayValue: money(k.totalRevenue || 0), isCurrency: true },
        { label: 'Penjualan Kotor', rawValue: k.grossSales, displayValue: money(k.grossSales || 0), isCurrency: true },
        { label: 'Penjualan Bersih', rawValue: k.netSales, displayValue: money(k.netSales || 0), isCurrency: true },
        { label: 'Total Diskon', rawValue: k.discountTotal, displayValue: money(k.discountTotal || 0), isCurrency: true },
        { label: 'Rata-rata Transaksi', rawValue: k.aov, displayValue: money(k.aov || 0), isCurrency: true },
      ];
    case 'transaksi':
      return [
        { label: 'Total Transaksi', rawValue: k.total, displayValue: String(k.total || 0) },
        { label: 'Transaksi Berhasil', rawValue: k.paid, displayValue: String(k.paid || 0) },
        { label: 'Dibatalkan', rawValue: k.cancelled, displayValue: String(k.cancelled || 0) },
        { label: 'Belum Dibayar', rawValue: k.unpaid, displayValue: String(k.unpaid || 0) },
      ];
    case 'menu':
      return [
        { label: 'Total Produk Terjual', rawValue: k.totalSold, displayValue: `${k.totalSold || 0} pcs` },
        { label: 'Menu Terlaris', displayValue: k.topMenu || '—' },
        { label: 'Menu Kurang Diminati', displayValue: k.lowMenu || '—' },
        { label: 'Pendapatan Tertinggi', displayValue: k.highestRevMenu || '—' },
      ];
    case 'pembayaran':
      return [
        { label: 'Total Pembayaran Berhasil', rawValue: k.totalPaidAmount, displayValue: money(k.totalPaidAmount || 0), isCurrency: true },
        { label: 'Nominal Cash', rawValue: k.cashAmount, displayValue: money(k.cashAmount || 0), isCurrency: true },
        { label: 'Nominal QRIS', rawValue: k.qrisAmount, displayValue: money(k.qrisAmount || 0), isCurrency: true },
        { label: 'Transaksi Cash / QRIS', displayValue: `${k.cashCount || 0} / ${k.qrisCount || 0}` },
      ];
    case 'meja':
      return [
        { label: 'Total Penggunaan Meja', rawValue: k.totalUsage, displayValue: String(k.totalUsage || 0) },
        { label: 'Tingkat Okupansi', displayValue: `${k.occupancyPct ?? 0}%` },
        { label: 'Rata-rata Durasi', displayValue: k.avgDurationMin !== null ? `${k.avgDurationMin} mnt` : '—' },
        { label: 'Meja Tersibuk', displayValue: k.mostUsedTable || '—' },
      ];
    case 'pelayanan':
      return [
        { label: 'Rata-rata Respons Kasir', displayValue: k.cashierAvgMin !== null ? `${k.cashierAvgMin} mnt` : '—' },
        { label: 'Rata-rata Proses Dapur', displayValue: k.kitchenAvgMin !== null ? `${k.kitchenAvgMin} mnt` : '—' },
        { label: 'Rata-rata Penyelesaian', displayValue: k.completionAvgMin !== null ? `${k.completionAvgMin} mnt` : '—' },
        { label: 'Ketepatan Waktu', displayValue: k.onTimePct !== null ? `${k.onTimePct}%` : '—' },
      ];
    case 'pelanggan':
      return [
        { label: 'Total Pelanggan Dilayani', rawValue: k.totalGuests, displayValue: String(k.totalGuests || 0) },
        { label: 'Rata-rata per Hari', displayValue: String(k.avgGuestsPerDay || 0) },
        { label: 'Rata-rata Pengeluaran', displayValue: k.avgSpendPerGuest !== null ? money(k.avgSpendPerGuest) : '—' },
        { label: 'Dine In / Takeaway', displayValue: `${k.dineInGuests || 0} / ${k.takeawayGuests || 0}` },
      ];
    default:
      return [];
  }
}

export function AnalyticsTabView({
  tab,
  data,
  hasCompare = false,
  loading,
  error,
  tableControls,
  onOpenRow,
}) {
  const columns = getTabColumns(tab);

  if (!data && !loading && error) {
    return (
      <div className={ANALYTICS_CARD}>
        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
      </div>
    );
  }

  if (tab === 'ringkasan') {
    return (
      <AnalyticsSummaryView
        data={data}
        hasCompare={hasCompare}
        loading={loading}
        error={error}
      />
    );
  }

  if (tab === 'penjualan') {
    return (
      <AnalyticsSalesView
        data={data}
        hasCompare={hasCompare}
        loading={loading}
        error={error}
        tableControls={tableControls}
      />
    );
  }

  if (tab === 'transaksi') {
    return (
      <AnalyticsTransactionsView
        data={data}
        hasCompare={hasCompare}
        loading={loading}
        error={error}
        tableControls={tableControls}
      />
    );
  }

  if (tab === 'menu') {
    return (
      <AnalyticsMenuView
        data={data}
        loading={loading}
        error={error}
        columns={columns}
        tableControls={tableControls}
        onOpenRow={onOpenRow}
      />
    );
  }

  if (tab === 'pembayaran') {
    return (
      <AnalyticsPaymentView
        data={data}
        loading={loading}
        error={error}
        columns={columns}
        tableControls={tableControls}
        onOpenRow={onOpenRow}
      />
    );
  }

  if (tab === 'meja') {
    return (
      <AnalyticsTablesView
        data={data}
        loading={loading}
        error={error}
        columns={columns}
        tableControls={tableControls}
        onOpenRow={onOpenRow}
      />
    );
  }

  if (tab === 'pelayanan') {
    return (
      <AnalyticsServiceView
        data={data}
        hasCompare={hasCompare}
        loading={loading}
        error={error}
        columns={columns}
        tableControls={tableControls}
        onOpenRow={onOpenRow}
      />
    );
  }

  if (tab === 'pelanggan') {
    return (
      <AnalyticsCustomersView
        data={data}
        loading={loading}
        error={error}
        columns={columns}
        tableControls={tableControls}
        onOpenRow={onOpenRow}
      />
    );
  }

  return null;
}
