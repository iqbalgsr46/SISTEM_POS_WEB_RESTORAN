"use client";

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { jakartaDate } from '@/features/admin/admin-data.mjs';
import { REPORT_TABS } from '@/features/admin/reports/analytics-tabs';
import { ExportReportDropdown } from '@/features/admin/reports/export-dropdown';
import { createDefaultGlobalFilters } from '@/features/admin/reports/report-formatters';

const PERIOD_PRESETS = [
  { id: 'today', label: 'Hari Ini' },
  { id: 'yesterday', label: 'Kemarin' },
  { id: 'this_week', label: 'Minggu Ini' },
  { id: 'this_month', label: 'Bulan Ini' },
  { id: 'this_year', label: 'Tahun Ini' },
  { id: 'custom', label: 'Custom' },
];

const COMPARE_OPTIONS = [
  { id: 'none', label: 'Tanpa Perbandingan' },
  { id: 'previous', label: 'Periode Sebelumnya' },
  { id: 'last_year', label: 'Periode Sama Tahun Lalu' },
  { id: 'custom', label: 'Custom Comparison' },
];

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function createDefaultFilters() {
  return createDefaultGlobalFilters();
}

function formatDateShortId(ymd) {
  if (!ymd) return '-';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return `${d} ${MONTHS_ID[m - 1]?.slice(0, 3) || m} ${y}`;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function buildCalendarCells(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = startOffset + daysInMonth <= 35 ? 35 : 42;
  const cells = [];

  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    if (dayNum < 1 || dayNum > daysInMonth) {
      cells.push(null);
    } else {
      cells.push({
        day: dayNum,
        ymd: `${year}-${pad2(monthIndex + 1)}-${pad2(dayNum)}`,
      });
    }
  }
  return cells;
}

const InteractiveDateRangePicker = memo(function InteractiveDateRangePicker({
  start,
  end,
  onChangeRange,
  accent = 'emerald',
}) {
  const [open, setOpen] = useState(false);
  const [pickingEnd, setPickingEnd] = useState(false);
  const containerRef = useRef(null);

  const initialParts = (start || jakartaDate()).split('-').map(Number);
  const [viewYear, setViewYear] = useState(initialParts[0] || 2026);
  const [viewMonth, setViewMonth] = useState((initialParts[1] || 1) - 1);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [open]);

  const cells = useMemo(() => buildCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);

  const handleCellClick = (ymd) => {
    if (!pickingEnd) {
      onChangeRange(ymd, ymd);
      setPickingEnd(true);
    } else {
      if (ymd < start) onChangeRange(ymd, start);
      else onChangeRange(start, ymd);
      setPickingEnd(false);
      setOpen(false);
    }
  };

  const activeBg = accent === 'blue' ? 'bg-[#2563EB] text-white' : 'bg-[#059669] text-white';
  const rangeBg =
    accent === 'blue'
      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
      : 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-300';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100 whitespace-nowrap transition-[border-color,background-color] duration-150 hover:border-emerald-300 dark:hover:border-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
      >
        <Calendar size={13} className={accent === 'blue' ? 'text-[#2563EB]' : 'text-[#059669]'} />
        <span>
          {formatDateShortId(start)} – {formatDateShortId(end)}
        </span>
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-2 w-[290px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 shadow-xl">
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewYear((y) => y - 1);
                  setViewMonth(11);
                } else setViewMonth((m) => m - 1);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              {MONTHS_ID[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewYear((y) => y + 1);
                  setViewMonth(0);
                } else setViewMonth((m) => m + 1);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="grid gap-1 text-center" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            {WEEKDAYS_ID.map((d) => (
              <span key={d} className="py-1 text-[10px] font-semibold text-slate-400">
                {d}
              </span>
            ))}
          </div>

          <div className="mt-1 grid gap-1" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            {cells.map((cell, idx) => {
              if (!cell) return <span key={idx} className="h-8" />;
              const isEdge = cell.ymd === start || cell.ymd === end;
              const inBetween = cell.ymd > start && cell.ymd < end;
              return (
                <button
                  key={cell.ymd}
                  type="button"
                  onClick={() => handleCellClick(cell.ymd)}
                  className={`flex h-8 items-center justify-center rounded-lg text-[11px] font-semibold tabular-nums whitespace-nowrap transition-colors duration-150 ${
                    isEdge
                      ? activeBg
                      : inBetween
                      ? rangeBg
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-center text-[10.5px] text-slate-400">
            {pickingEnd ? 'Pilih tanggal selesai' : 'Pilih tanggal mulai'}
          </p>
        </div>
      )}
    </div>
  );
});

export const AnalyticsFilterToolbar = memo(function AnalyticsFilterToolbar({
  activeTab,
  onSelectTab,
  filters,
  onChangeFilter,
  onResetFilters,
  onRefresh,
  onExport,
  loading = false,
  exporting = false,
  meta = {},
}) {
  const navRef = useRef(null);
  const btnRefs = useRef({});
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0, opacity: 0 });

  useLayoutEffect(() => {
    const activeBtn = btnRefs.current[activeTab];
    const container = navRef.current;
    if (!activeBtn || !container) return;

    setIndicatorStyle({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      opacity: 1,
    });
    activeBtn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeTab]);

  const showOrderType = ['ringkasan', 'penjualan', 'transaksi', 'pelayanan', 'pelanggan'].includes(activeTab);
  const showPaymentMethod = ['ringkasan', 'penjualan', 'transaksi', 'pembayaran'].includes(activeTab);
  const showCategory = ['penjualan', 'menu'].includes(activeTab);
  const hasSectionFilters =
    showOrderType ||
    showPaymentMethod ||
    showCategory ||
    ['menu', 'transaksi', 'pembayaran', 'meja', 'pelayanan'].includes(activeTab);
  const activeTabLabel = REPORT_TABS.find((t) => t.id === activeTab)?.label || 'Section';

  const selectClass =
    'h-[34px] rounded-[9px] border border-amber-200/90 dark:border-amber-800/60 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-[border-color,background-color] duration-150 hover:border-amber-400 dark:hover:border-amber-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500';

  return (
    <div className="min-w-0 max-w-full space-y-2.5">
      {/* Compact Sticky Section Navigation ONLY (scroll-safe, no floating filter drawer) */}
      <div className="sticky top-[74px] sm:top-[82px] z-20 rounded-[14px] border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-1.5 shadow-xs backdrop-blur-xs">
        <nav
          ref={navRef}
          aria-label="Jenis Laporan"
          className="relative flex items-center gap-1.5 overflow-x-auto no-scrollbar lg:grid lg:grid-cols-8 lg:gap-1.5 lg:overflow-visible"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-[10px] bg-gradient-to-r from-[#059669] to-[#047857] shadow-[0_2px_8px_rgba(5,150,105,0.22)] transition-[left,width,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              left: indicatorStyle.left,
              width: indicatorStyle.width,
              height: 40,
              opacity: indicatorStyle.opacity,
            }}
          />

          {REPORT_TABS.map(({ id, label, fullLabel, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                ref={(el) => { btnRefs.current[id] = el; }}
                type="button"
                title={fullLabel || label}
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 inline-flex h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-3 text-xs font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] motion-reduce:transition-none ${
                  active
                    ? 'text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/40 hover:text-[#059669] dark:hover:text-emerald-400'
                }`}
              >
                <Icon
                  size={15}
                  aria-hidden="true"
                  className={active ? 'shrink-0 text-white' : 'shrink-0 text-[#2563EB] dark:text-blue-400'}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Normal-flow Filter Toolbar (auto-apply on change, visually grouped) */}
      <section
        aria-label="Toolbar Filter Laporan"
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 shadow-xs"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {/* Grup 1: Filter Global (Periode & Perbandingan) */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/55 dark:bg-emerald-950/25 px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1 pr-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <Calendar size={12} aria-hidden="true" />
              Periode
            </span>
            <select
              value={filters.preset}
              onChange={(e) => onChangeFilter({ preset: e.target.value })}
              aria-label="Periode Laporan"
              className="h-[34px] rounded-[9px] border border-emerald-200/90 dark:border-emerald-800/60 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
            >
              {PERIOD_PRESETS.map((p) => (
                <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900">
                  {p.label}
                </option>
              ))}
            </select>

            {filters.preset === 'custom' && (
              <InteractiveDateRangePicker
                start={filters.start}
                end={filters.end}
                onChangeRange={(s, e) => onChangeFilter({ start: s, end: e })}
                accent="emerald"
              />
            )}

            <div className="inline-flex h-[34px] items-center gap-1.5 rounded-[9px] border border-emerald-200/90 dark:border-emerald-800/60 bg-white dark:bg-slate-900 px-2.5">
              <TrendingUp size={13} className="shrink-0 text-[#2563EB] dark:text-blue-400" />
              <select
                value={filters.compare}
                onChange={(e) => onChangeFilter({ compare: e.target.value })}
                aria-label="Perbandingan Periode"
                className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
              >
                {COMPARE_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id} className="bg-white dark:bg-slate-900">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {filters.compare === 'custom' && (
              <InteractiveDateRangePicker
                start={filters.compareStart}
                end={filters.compareEnd}
                onChangeRange={(s, e) => onChangeFilter({ compareStart: s, compareEnd: e })}
                accent="blue"
              />
            )}
          </div>

          {/* Grup 2: Filter Khusus Section */}
          {hasSectionFilters && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/55 dark:bg-amber-950/20 px-2.5 py-1.5">
              <span className="inline-flex items-center gap-1 pr-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                <SlidersHorizontal size={12} aria-hidden="true" />
                Filter {activeTabLabel}
              </span>

          {showOrderType && (
            <select
              value={filters.orderType}
              onChange={(e) => onChangeFilter({ orderType: e.target.value })}
              aria-label="Filter Jenis Pesanan"
              className={selectClass}
            >
              <option value="ALL">Semua Jenis Pesanan</option>
              <option value="DINE_IN">Dine In</option>
              <option value="TAKEAWAY">Takeaway</option>
            </select>
          )}

          {showPaymentMethod && (
            <select
              value={filters.paymentMethod}
              onChange={(e) => onChangeFilter({ paymentMethod: e.target.value })}
              aria-label="Filter Metode Pembayaran"
              className={selectClass}
            >
              <option value="ALL">Semua Pembayaran</option>
              <option value="CASH">Cash</option>
              <option value="QRIS">QRIS</option>
            </select>
          )}

          {showCategory && (
            <select
              value={filters.category}
              onChange={(e) => onChangeFilter({ category: e.target.value })}
              aria-label="Filter Kategori Menu"
              className={selectClass}
            >
              <option value="ALL">Semua Kategori</option>
              <option value="makanan">Makanan</option>
              <option value="minuman">Minuman</option>
              <option value="cemilan">Cemilan</option>
              <option value="combat">Combat</option>
            </select>
          )}

          {activeTab === 'menu' && (
            <input
              type="text"
              value={filters.menuName}
              onChange={(e) => onChangeFilter({ menuName: e.target.value })}
              placeholder="Nama menu..."
              className="h-[38px] w-32 rounded-[10px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#059669] focus:outline-none"
            />
          )}

          {activeTab === 'transaksi' && (
            <>
              <select
                value={filters.status}
                onChange={(e) => onChangeFilter({ status: e.target.value })}
                aria-label="Filter Status Pesanan"
                className={selectClass}
              >
                <option value="ALL">Semua Status</option>
                <option value="COOKING">Dimasak</option>
                <option value="READY">Siap Saji</option>
                <option value="COMPLETED">Selesai</option>
                <option value="CANCELLED">Dibatalkan</option>
              </select>
              <select
                value={filters.paymentStatus}
                onChange={(e) => onChangeFilter({ paymentStatus: e.target.value })}
                aria-label="Filter Status Pembayaran"
                className={selectClass}
              >
                <option value="ALL">Semua Bayar</option>
                <option value="PAID">Lunas</option>
                <option value="PENDING">Belum Dibayar</option>
              </select>
              {(meta.cashierOptions || []).length > 0 && (
                <select
                  value={filters.cashier}
                  onChange={(e) => onChangeFilter({ cashier: e.target.value })}
                  aria-label="Filter Kasir"
                  className={selectClass}
                >
                  <option value="">Semua Kasir</option>
                  {meta.cashierOptions.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              )}
            </>
          )}

          {activeTab === 'pembayaran' && (
            <select
              value={filters.paymentStatus}
              onChange={(e) => onChangeFilter({ paymentStatus: e.target.value })}
              aria-label="Filter Status Pembayaran"
              className={selectClass}
            >
              <option value="ALL">Semua Bayar</option>
              <option value="PAID">Lunas</option>
              <option value="PENDING">Belum Dibayar</option>
            </select>
          )}

          {activeTab === 'meja' && (
            <select
              value={filters.tableNumber}
              onChange={(e) => onChangeFilter({ tableNumber: e.target.value })}
              aria-label="Filter Meja"
              className={selectClass}
            >
              <option value="ALL">Semua 30 Meja</option>
              {(meta.tableOptions || []).map((num) => (
                <option key={num} value={num}>Meja {num}</option>
              ))}
            </select>
          )}

          {activeTab === 'pelayanan' && (
            <select
              value={filters.slaStatus}
              onChange={(e) => onChangeFilter({ slaStatus: e.target.value })}
              aria-label="Filter Status SLA"
              className={selectClass}
            >
              <option value="ALL">Semua Status SLA</option>
              <option value="ON_TIME">Tepat Waktu</option>
              <option value="LATE">Terlambat</option>
            </select>
          )}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={loading}
            onClick={onResetFilters}
            className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-[background-color,border-color] duration-150 hover:bg-slate-50 dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] disabled:opacity-50"
          >
            <RotateCcw size={13} />
            Reset
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-[background-color,border-color] duration-150 hover:bg-slate-50 dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Muat Ulang
          </button>

          <ExportReportDropdown
            onExport={onExport}
            exporting={exporting}
            disabled={loading}
          />
        </div>
      </section>
    </div>
  );
});
