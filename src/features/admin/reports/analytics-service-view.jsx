"use client";

import { memo, useMemo } from 'react';
import { AlarmClock, CheckCircle2, ChefHat, MonitorCheck, Timer } from 'lucide-react';
import {
  ANALYTICS_CARD,
  AnalyticsBarChart,
  AnalyticsDataTable,
  AnalyticsKpiCard,
  AnalyticsTrendChart,
} from '@/features/admin/reports/analytics-ui';

export const AnalyticsServiceView = memo(function AnalyticsServiceView({
  data,
  hasCompare = false,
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

  const completionDelta = useMemo(() => {
    if (!hasCompare || k.completionAvgMin == null || k.prevCompletionAvgMin == null || k.prevCompletionAvgMin === 0) {
      return null;
    }
    return Number((((k.completionAvgMin - k.prevCompletionAvgMin) / k.prevCompletionAvgMin) * 100).toFixed(1));
  }, [hasCompare, k.completionAvgMin, k.prevCompletionAvgMin]);

  const stageItems = useMemo(
    () => [
      { label: 'Respons Kasir', minutes: Number(k.cashierAvgMin || 0) },
      { label: 'Proses Dapur', minutes: Number(k.kitchenAvgMin || 0) },
      { label: 'Total Selesai', minutes: Number(k.completionAvgMin || 0) },
    ],
    [k.cashierAvgMin, k.kitchenAvgMin, k.completionAvgMin]
  );

  return (
    <div className="space-y-4">
      {/* KPI Pelayanan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <AnalyticsKpiCard
          label="Respons Kasir"
          rawValue={k.cashierAvgMin}
          displayValue="—"
          suffix=" mnt"
          icon={MonitorCheck}
          accent="blue"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Proses Dapur"
          rawValue={k.kitchenAvgMin}
          displayValue="—"
          suffix=" mnt"
          icon={ChefHat}
          accent="amber"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Penyelesaian Pesanan"
          rawValue={k.completionAvgMin}
          displayValue="—"
          suffix=" mnt"
          delta={completionDelta}
          compareLabel={hasCompare ? 'vs pembanding' : ''}
          icon={CheckCircle2}
          accent="emerald"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Pesanan Terlambat"
          rawValue={k.lateCount}
          displayValue="—"
          suffix=" order"
          icon={AlarmClock}
          accent="rose"
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Ketepatan Waktu SLA"
          rawValue={k.onTimePct}
          displayValue="—"
          suffix="%"
          icon={Timer}
          accent="emerald"
          loading={loading}
        />
      </div>

      {/* Tren & Breakdown Stage */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <AnalyticsTrendChart
            title="Tren Durasi Penyelesaian Pesanan (menit)"
            subtitle="Rata-rata waktu total pesanan selesai per hari"
            points={trend}
            valueKey="totalMin"
            isCurrency={false}
            unitLabel=" mnt"
            color="#059669"
            loading={loading}
          />
        </div>
        <div className="lg:col-span-5">
          <AnalyticsBarChart
            title="Perbandingan Rata-rata Durasi Tahap"
            subtitle="Kasir, dapur, dan total waktu penyelesaian (menit)"
            items={stageItems}
            labelKey="label"
            valueKey="minutes"
            color="#2563EB"
            loading={loading}
          />
        </div>
      </div>

      {/* Ringkasan SLA */}
      <section className={ANALYTICS_CARD} aria-label="Ringkasan Kepatuhan SLA">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Kepatuhan Target Waktu Layanan (SLA)
          </span>
          <span className="font-bold text-emerald-600 dark:text-emerald-400">
            {k.onTimePct != null ? `${k.onTimePct}% Tepat Waktu` : 'Belum ada data selesai'}
          </span>
        </div>
        <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#059669] to-[#10B981] transition-all duration-500"
            style={{ width: `${Math.min(100, Math.max(0, Number(k.onTimePct || 0)))}%` }}
          />
        </div>
      </section>

      {/* Tabel Durasi Pelayanan */}
      <AnalyticsDataTable
        title="Rincian Durasi Pelayanan per Pesanan"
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
