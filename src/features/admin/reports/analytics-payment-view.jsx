"use client";

import { memo, useMemo } from 'react';
import { Banknote, CreditCard, QrCode } from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import {
  AnalyticsBarChart,
  AnalyticsDataTable,
  AnalyticsDonutCard,
  AnalyticsKpiCard,
} from '@/features/admin/reports/analytics-ui';
import { fmtNum } from '@/features/admin/reports/report-formatters';

export const AnalyticsPaymentView = memo(function AnalyticsPaymentView({
  data,
  loading = false,
  error = '',
  columns = [],
  tableControls = {},
  onOpenRow,
}) {
  const k = data?.kpis || {};
  const trend = useMemo(() => (Array.isArray(data?.trend) ? data.trend : []), [data]);
  const tableData = data?.table || {
    rows: [],
    pagination: { page: 1, perPage: 15, total: 0, totalPages: 1 },
  };

  const totalCount = Number(k.cashCount || 0) + Number(k.qrisCount || 0);

  return (
    <div className="space-y-4">
      {/* KPI Pembayaran */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <AnalyticsKpiCard
          label="Total Pembayaran Lunas"
          rawValue={k.totalPaidAmount}
          isCurrency
          icon={CreditCard}
          accent="amber"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Total Nominal Cash"
          rawValue={k.cashAmount}
          isCurrency
          icon={Banknote}
          accent="emerald"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Total Nominal QRIS"
          rawValue={k.qrisAmount}
          isCurrency
          icon={QrCode}
          accent="blue"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Transaksi Cash"
          rawValue={k.cashCount}
          suffix=" trx"
          icon={Banknote}
          accent="emerald"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Transaksi QRIS"
          rawValue={k.qrisCount}
          suffix=" trx"
          icon={QrCode}
          accent="blue"
          loading={loading}
        />
      </div>

      {/* Distribusi & Tren Pembayaran */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <AnalyticsDonutCard
            title="Distribusi Nominal (Cash vs QRIS)"
            subtitle={`Total ${fmtNum(totalCount)} transaksi lunas`}
            centerLabel="Total Lunas"
            centerValue={money(k.totalPaidAmount || 0)}
            segments={[
              {
                label: `Cash (${fmtNum(k.cashCount || 0)} trx)`,
                value: k.cashAmount || 0,
                color: '#059669',
                display: money(k.cashAmount || 0),
              },
              {
                label: `QRIS (${fmtNum(k.qrisCount || 0)} trx)`,
                value: k.qrisAmount || 0,
                color: '#2563EB',
                display: money(k.qrisAmount || 0),
              },
            ]}
            loading={loading}
          />
        </div>
        <div className="lg:col-span-7">
          <AnalyticsBarChart
            title="Tren Pembayaran Cash & QRIS"
            subtitle="Perbandingan nominal harian berdasarkan metode pembayaran"
            items={trend}
            labelKey="label"
            valueKey="cash"
            secondaryKey="qris"
            color="#059669"
            secondaryColor="#2563EB"
            isCurrency
            loading={loading}
          />
        </div>
      </div>

      {/* Tabel Riwayat Pembayaran */}
      <AnalyticsDataTable
        title="Riwayat Pembayaran (Cash & QRIS)"
        columns={columns}
        rows={tableData.rows || []}
        pagination={tableData.pagination}
        search={tableControls.search}
        onSearchChange={tableControls.onSearchChange}
        sortBy={tableControls.sortBy}
        sortDir={tableControls.sortDir}
        onSortChange={tableControls.onSortChange}
        onPageChange={tableControls.onPageChange}
        onPerPageChange={tableControls.onPerPageChange}
        onRowClick={(row) => onOpenRow?.(row, columns)}
        loading={loading}
        error={error}
        searchable={false}
      />
    </div>
  );
});
