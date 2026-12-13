"use client";

import { memo, useMemo } from 'react';
import { Award, Clock, LayoutGrid, Users } from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import {
  ANALYTICS_CARD,
  AnalyticsBarChart,
  AnalyticsDataTable,
  AnalyticsKpiCard,
} from '@/features/admin/reports/analytics-ui';
import { fmtNum } from '@/features/admin/reports/report-formatters';

const STATUS_BADGE = {
  available: {
    label: 'Tersedia',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  occupied: {
    label: 'Terisi',
    cls: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
  },
  cleaning: {
    label: 'Dibersihkan',
    cls: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300',
  },
};

export const AnalyticsTablesView = memo(function AnalyticsTablesView({
  data,
  loading = false,
  error = '',
  columns = [],
  tableControls = {},
  onOpenRow,
}) {
  const k = data?.kpis || {};
  const frequency = useMemo(() => (Array.isArray(data?.frequency) ? data.frequency : []), [data]);
  const hourly = useMemo(() => (Array.isArray(data?.hourly) ? data.hourly : []), [data]);
  const tableData = data?.table || {
    rows: [],
    pagination: { page: 1, perPage: 15, total: 0, totalPages: 1 },
  };

  const chartFreq = useMemo(
    () =>
      frequency.map((f) => ({
        label: f.tableNumber,
        value: f.usageCount,
      })),
    [frequency]
  );

  return (
    <div className="space-y-4">
      {/* KPI Meja */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <AnalyticsKpiCard
          label="Total Penggunaan Meja"
          rawValue={k.totalUsage}
          suffix=" kali"
          icon={LayoutGrid}
          accent="amber"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Okupansi Saat Ini"
          rawValue={k.occupancyPct}
          suffix="%"
          icon={Users}
          accent="blue"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Rata-rata Durasi"
          rawValue={k.avgDurationMin}
          displayValue="—"
          suffix=" mnt"
          icon={Clock}
          accent="emerald"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Paling Sering Dipakai"
          displayValue={k.mostUsedTable || '—'}
          icon={Award}
          accent="emerald"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Paling Jarang Dipakai"
          displayValue={k.leastUsedTable || '—'}
          icon={LayoutGrid}
          accent="rose"
          loading={loading}
        />
      </div>

      {/* Ringkasan Status 30 Meja */}
      <section className={ANALYTICS_CARD} aria-label="Peta Ringkas Status 30 Meja">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Ringkasan Status &amp; Penggunaan 30 Meja
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Klik kartu meja untuk melihat detail statistik meja pada periode terpilih
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Tersedia
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-500" /> Terisi
            </span>
            <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
              <span className="h-2 w-2 rounded-full bg-sky-500" /> Dibersihkan
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-10">
          {frequency.map((t) => {
            const st = STATUS_BADGE[String(t.currentStatus || 'available').toLowerCase()] || STATUS_BADGE.available;
            return (
              <button
                key={t.id ?? t.tableNumber}
                type="button"
                onClick={() => onOpenRow?.(t, columns)}
                className={`rounded-xl border p-2 text-left transition-all hover:scale-[1.02] hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${st.cls}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">#{t.tableNumber}</span>
                  <span className="text-[10px] font-semibold opacity-80">{fmtNum(t.usageCount)}x</span>
                </div>
                <p className="mt-1 truncate text-[10px] font-medium opacity-90">
                  {money(t.revenue || 0)}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Grafik Frekuensi & Jam Sibuk */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AnalyticsBarChart
          title="Frekuensi Penggunaan 30 Meja"
          subtitle="Jumlah penggunaan per nomor meja"
          items={chartFreq}
          labelKey="label"
          valueKey="value"
          color="#D97706"
          loading={loading}
        />
        <AnalyticsBarChart
          title="Jam Penggunaan Meja (WIB)"
          subtitle="Distribusi kedatangan tamu Dine-In per jam"
          items={hourly}
          labelKey="hour"
          valueKey="count"
          color="#059669"
          loading={loading}
        />
      </div>

      {/* Tabel Statistik Meja */}
      <AnalyticsDataTable
        title="Riwayat & Statistik 30 Meja"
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
