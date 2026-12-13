"use client";

import { memo, useMemo } from 'react';
import { DollarSign, TrendingUp, Users, Utensils } from 'lucide-react';
import {
  AnalyticsBarChart,
  AnalyticsDataTable,
  AnalyticsDonutCard,
  AnalyticsKpiCard,
  AnalyticsTrendChart,
} from '@/features/admin/reports/analytics-ui';
import { fmtNum } from '@/features/admin/reports/report-formatters';

export const AnalyticsCustomersView = memo(function AnalyticsCustomersView({
  data,
  loading = false,
  error = '',
  columns = [],
  tableControls = {},
  onOpenRow,
}) {
  const k = data?.kpis || {};
  const trend = useMemo(() => (Array.isArray(data?.trend) ? data.trend : []), [data]);
  const hourly = useMemo(() => (Array.isArray(data?.hourly) ? data.hourly : []), [data]);
  const tableData = data?.table || {
    rows: [],
    pagination: { page: 1, perPage: 15, total: 0, totalPages: 1 },
  };

  return (
    <div className="space-y-4">
      {/* KPI Pelanggan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AnalyticsKpiCard
          label="Total Pelanggan Dilayani"
          rawValue={k.totalGuests}
          suffix=" Org"
          icon={Users}
          accent="purple"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Rata-rata per Hari"
          rawValue={k.avgGuestsPerDay}
          suffix=" Org"
          icon={TrendingUp}
          accent="blue"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Rata-rata Pengeluaran"
          rawValue={k.avgSpendPerGuest}
          displayValue="—"
          isCurrency
          icon={DollarSign}
          accent="emerald"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Dine In vs Takeaway"
          displayValue={`${fmtNum(k.dineInGuests || 0)} / ${fmtNum(k.takeawayGuests || 0)}`}
          icon={Utensils}
          accent="amber"
          loading={loading}
        />
      </div>

      {/* Komposisi & Tren */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <AnalyticsDonutCard
            title="Komposisi Jenis Layanan"
            subtitle="Perbandingan jumlah tamu Dine-In vs Takeaway"
            centerLabel="Total Tamu"
            centerValue={`${fmtNum(k.totalGuests || 0)} Org`}
            segments={[
              {
                label: 'Dine In',
                value: k.dineInGuests || 0,
                color: '#059669',
                display: `${fmtNum(k.dineInGuests || 0)} Org`,
              },
              {
                label: 'Takeaway',
                value: k.takeawayGuests || 0,
                color: '#9333EA',
                display: `${fmtNum(k.takeawayGuests || 0)} Org`,
              },
            ]}
            loading={loading}
          />
        </div>
        <div className="lg:col-span-4">
          <AnalyticsTrendChart
            title="Tren Jumlah Pelanggan"
            subtitle="Perkembangan jumlah tamu harian"
            points={trend}
            valueKey="guests"
            isCurrency={false}
            unitLabel=" org"
            color="#9333EA"
            loading={loading}
          />
        </div>
        <div className="lg:col-span-4">
          <AnalyticsBarChart
            title="Jam Kedatangan Pelanggan (WIB)"
            subtitle="Distribusi kunjungan tamu per jam operasional"
            items={hourly}
            labelKey="hour"
            valueKey="guests"
            color="#9333EA"
            loading={loading}
          />
        </div>
      </div>

      {/* Tabel Data Pelanggan */}
      <AnalyticsDataTable
        title="Rincian Data Pelanggan"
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
