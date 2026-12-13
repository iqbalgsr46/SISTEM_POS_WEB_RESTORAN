"use client";
/* eslint-disable @next/next/no-img-element */

import { memo, useMemo } from 'react';
import { Award, DollarSign, PackageCheck, TrendingDown, Utensils } from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import {
  AnalyticsBarChart,
  AnalyticsDataTable,
  AnalyticsDonutCard,
  AnalyticsKpiCard,
  AnalyticsRankingCard,
} from '@/features/admin/reports/analytics-ui';
import { fmtNum } from '@/features/admin/reports/report-formatters';

const CAT_COLORS = ['#D97706', '#059669', '#2563EB', '#9333EA', '#E11D48'];

export const AnalyticsMenuView = memo(function AnalyticsMenuView({
  data,
  loading = false,
  error = '',
  columns = [],
  tableControls = {},
  onOpenRow,
}) {
  const k = data?.kpis || {};
  const byCategory = useMemo(() => (Array.isArray(data?.byCategory) ? data.byCategory : []), [data]);
  const ranking = useMemo(() => (Array.isArray(data?.ranking) ? data.ranking : []), [data]);
  const tableData = data?.table || {
    rows: [],
    pagination: { page: 1, perPage: 15, total: 0, totalPages: 1 },
  };

  const totalCatRev = useMemo(
    () => byCategory.reduce((acc, c) => acc + Number(c.revenue || 0), 0),
    [byCategory]
  );

  const categorySegments = useMemo(
    () =>
      byCategory.map((c, idx) => ({
        label: c.category,
        value: Number(c.revenue || 0),
        color: CAT_COLORS[idx % CAT_COLORS.length],
        display: `${money(c.revenue || 0)} (${fmtNum(c.qty || 0)} pcs)`,
      })),
    [byCategory]
  );

  const enhancedColumns = useMemo(
    () =>
      columns.map((col) =>
        col.key === 'name'
          ? {
              ...col,
              render: (val, row) => (
                <div className="flex items-center gap-2.5">
                  {row.image ? (
                    <img
                      src={row.image}
                      alt={val || ''}
                      className="h-8 w-8 shrink-0 rounded-lg border border-slate-200/80 dark:border-slate-700 object-cover bg-slate-50 dark:bg-slate-800"
                    />
                  ) : (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400">
                      <Utensils size={14} aria-hidden="true" />
                    </span>
                  )}
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{val || '—'}</span>
                </div>
              ),
            }
          : col
      ),
    [columns]
  );

  return (
    <div className="space-y-4">
      {/* KPI Menu */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AnalyticsKpiCard
          label="Total Produk Terjual"
          rawValue={k.totalSold}
          suffix=" pcs"
          icon={PackageCheck}
          accent="amber"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Menu Terlaris"
          displayValue={k.topMenu || '—'}
          mediaUrl={k.topMenuImage}
          icon={Award}
          accent="emerald"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Kurang Diminati"
          displayValue={k.lowMenu || '—'}
          mediaUrl={k.lowMenuImage}
          icon={TrendingDown}
          accent="rose"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Pendapatan Tertinggi"
          displayValue={k.highestRevMenu || '—'}
          mediaUrl={k.highestRevMenuImage}
          icon={DollarSign}
          accent="blue"
          loading={loading}
        />
      </div>

      {/* Visualisasi Kategori & Ranking */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <AnalyticsDonutCard
            title="Kontribusi Pendapatan Kategori"
            subtitle="Proporsi omset per kategori menu"
            centerLabel="Total Menu"
            centerValue={money(totalCatRev)}
            segments={categorySegments}
            loading={loading}
          />
        </div>
        <div className="lg:col-span-7">
          <AnalyticsBarChart
            title="Penjualan Berdasarkan Kategori"
            subtitle="Perbandingan omset kotor tiap kategori"
            items={byCategory}
            labelKey="category"
            valueKey="revenue"
            isCurrency
            color="#D97706"
            loading={loading}
          />
        </div>
      </div>

      <AnalyticsRankingCard
        title="Ranking Penjualan Menu (Top 10)"
        subtitle="Diurutkan berdasarkan kuantitas terjual dan kontribusi pendapatan"
        items={ranking}
        loading={loading}
      />

      {/* Tabel Performa Menu */}
      <AnalyticsDataTable
        title="Tabel Performa Menu Historis"
        columns={enhancedColumns}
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
        searchable
      />
    </div>
  );
});
