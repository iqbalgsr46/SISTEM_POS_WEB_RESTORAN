"use client";
/* eslint-disable @next/next/no-img-element */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  PackageX,
  Radio,
  RefreshCw,
  ShoppingCart,
  TrendingDown,
  Users,
  Utensils,
  UtensilsCrossed,
  Wallet,
  XCircle,
} from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import { compactButton, compactInput } from '@/components/admin/admin-compact';
import { jakartaDate } from '@/features/admin/admin-data.mjs';
import { requestRestaurant } from '@/lib/restaurant-api';
import { SalesLineChart } from '@/features/admin/reports/report-charts';
import { RestaurantFloorPlan } from '@/features/admin/reports/restaurant-floor-plan';
import { ServicePerformanceCard } from '@/features/admin/reports/service-performance-card';
import { OperationalCalendarSection } from '@/features/admin/reports/operational-calendar';
import {
  OrderTypeDistributionCard,
  PaymentMethodDistributionCard,
  SalesProgressGaugeCard,
} from '@/features/admin/reports/row3-analytics-cards';
import { DetailModal, TargetModal } from '@/features/admin/reports/report-modals';
import { ExportReportDropdown } from '@/features/admin/reports/export-dropdown';
import {
  CustomerWavesSvg,
  OrderBlueprintSvg,
  RevenueTopographicSvg,
  TableGeometricSvg,
} from '@/features/admin/reports/kpi-card-textures';
import {
  useCountUp,
  useMorphArray,
  useMountReveal,
  useSynchronizedReveal,
} from '@/features/admin/reports/chart-animation';
import {
  BUTTON_INTERACTION_CLS,
  EASE_PREMIUM,
  KPI_STAGGER_MS,
  LIST_STAGGER_MS,
  PRESS_FEEDBACK_CLS,
  useChangedFlash,
  useInViewOnce,
  useMountedOnce,
  usePrefersReducedMotion,
} from '@/features/admin/reports/motion-tokens';

const PERIOD_LABELS = {
  today: 'Hari Ini',
  week: 'Mingguan',
  month: 'Bulanan',
  year: 'Tahunan',
  all: 'Semua Waktu',
  custom: 'Rentang Khusus',
};

const COMPARE_LABELS = {
  auto: 'Otomatis',
  none: 'Tanpa Pembanding',
  custom: 'Periode Khusus',
};

function formatDelta(pct, compareLabel) {
  if (pct === null || pct === undefined) return 'Pembanding nonaktif';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct}% vs ${compareLabel.toLowerCase()}`;
}

function formatWibTime(isoString) {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

const MiniAreaSpark = memo(function MiniAreaSpark({
  values = [],
  id = 'spark',
  glowColor = '#5EEAD4',
  dotColor = '#FDE047',
}) {
  const pts = useMemo(() => {
    const valid = values.filter((v) => v !== null && v !== undefined).map(Number);
    return valid.length >= 2 ? valid : valid.length === 1 ? [valid[0], valid[0]] : [0, 0];
  }, [values]);

  const morphed = useMorphArray(pts, { initialDuration: 700, updateDuration: 380 });
  const reveal = useMountReveal(720);
  const max = Math.max(...pts, ...morphed, 1);
  const w = 112;
  const h = 44;

  const coords = pts.map((_, i) => {
    const x = pts.length === 1 ? w / 2 : (i / (pts.length - 1)) * w;
    const y = h - 5 - (Math.max(0, morphed[i] ?? 0) / max) * (h - 12);
    return { x, y };
  });

  // Sharp linear interpolation (no bezier curves)
  const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const area = `${line} L ${w},${h} L 0,${h} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-11 w-28 shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`rspark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={glowColor} stopOpacity="0.45" />
          <stop offset="100%" stopColor={glowColor} stopOpacity="0.02" />
        </linearGradient>
        <clipPath id={`rspark-clip-${id}`}>
          <rect x={-4} y={-4} width={(w + 8) * reveal} height={h + 10} />
        </clipPath>
        <filter id={`rglow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g clipPath={`url(#rspark-clip-${id})`}>
        <path d={area} fill={`url(#rspark-${id})`} style={{ opacity: reveal }} />
        <path d={line} fill="none" stroke={glowColor} strokeWidth="2.1" strokeLinejoin="miter" filter={`url(#rglow-${id})`} />
        {coords.map((c, idx) => (
          <circle key={idx} cx={c.x} cy={c.y} r="1.6" fill="#FFFFFF" opacity="0.78" />
        ))}
        <circle cx={last.x} cy={last.y} r="3" fill={dotColor} stroke="#FFFFFF" strokeWidth="1.2" />
      </g>
    </svg>
  );
});

const MiniBarSpark = memo(function MiniBarSpark({ points = [] }) {
  const reveal = useMountReveal(650);
  const slice = useMemo(() => {
    const valid = points.filter((p) => p?.orders !== null && p?.orders !== undefined);
    return valid.length ? valid.slice(-10) : [{ label: '-', orders: 0 }];
  }, [points]);

  const max = Math.max(...slice.map((p) => Number(p.orders || 0)), 1);
  const peakIdx = slice.reduce(
    (best, cur, i, arr) => (Number(cur.orders || 0) > Number(arr[best]?.orders || 0) ? i : best),
    0
  );
  const peak = slice[peakIdx];
  const hasPeak = peak && Number(peak.orders || 0) > 0;

  return (
    <div className="relative flex h-12 w-32 shrink-0 items-end justify-end gap-1" aria-hidden="true">
      {hasPeak && (
        <div
          className="pointer-events-none absolute -top-7 right-0 rounded-md border border-blue-300/30 bg-slate-950/75 px-1.5 py-0.5 text-[9px] font-semibold leading-tight text-white shadow-sm backdrop-blur-sm transition-opacity duration-300"
          style={{ opacity: reveal }}
        >
          <span className="block text-[8px] text-blue-200">{peak.label}</span>
          <span>{peak.orders} order</span>
        </div>
      )}
      {slice.map((p, i) => {
        const val = Number(p.orders || 0);
        const pct = Math.max(16, Math.round((val / max) * 100));
        const isPeak = i === peakIdx && val > 0;
        return (
          <span
            key={i}
            className={`w-2 origin-bottom rounded-t-sm transition-[height,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              isPeak
                ? 'bg-gradient-to-t from-amber-500 to-yellow-300 shadow-[0_0_8px_rgba(253,224,71,0.7)]'
                : 'bg-gradient-to-t from-blue-400/40 to-blue-200/80'
            }`}
            style={{
              height: `${pct}%`,
              transform: `scaleY(${reveal > 0.05 ? 1 : 0})`,
              transitionDelay: `${i * 30}ms`,
            }}
          />
        );
      })}
    </div>
  );
});

const TableRing = memo(function TableRing({ pctAvailable = 100 }) {
  const arr = useMemo(() => [pctAvailable], [pctAvailable]);
  const [morphedPct] = useMorphArray(arr, { initialDuration: 720, updateDuration: 400 });
  const r = 21;
  const circ = 2 * Math.PI * r;
  const filled = (Math.min(100, Math.max(0, morphedPct ?? 0)) / 100) * circ;

  return (
    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
      <svg viewBox="0 0 54 54" className="h-14 w-14 -rotate-90" aria-hidden="true">
        <circle cx="27" cy="27" r={r} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="5.5" />
        <circle
          cx="27"
          cy="27"
          r={r}
          fill="none"
          stroke="#FDE047"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${Math.max(0, circ - filled)}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="text-[11px] font-bold tabular-nums text-white">{Math.round(morphedPct ?? 0)}%</span>
        <span className="mt-0.5 text-[7px] text-amber-100">Tersedia</span>
      </div>
    </div>
  );
});

const LiveOrderBox = memo(function LiveOrderBox({ box, onClick }) {
  const Icon = box.icon;
  const flashing = useChangedFlash(box.data.count, 750);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-3.5 rounded-2xl border px-3.5 py-3 text-left shadow-sm transition-[background-color,border-color,box-shadow,filter,transform] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:brightness-[0.98] ${PRESS_FEEDBACK_CLS} ${
        flashing ? 'ring-2 ring-amber-400/60 shadow-md' : ''
      } ${box.card}`}
    >
      <Icon size={24} className={`shrink-0 transition-colors duration-[250ms] ${box.iconColor}`} aria-hidden="true" />
      <div className="min-w-0">
        <span className={`block truncate text-xs font-medium ${box.labelColor}`}>{box.label}</span>
        <span className="font-display mt-0.5 block text-xl font-bold tabular-nums leading-tight text-slate-900 dark:text-white transition-colors duration-[250ms]">
          {box.data.count}
        </span>
      </div>
    </button>
  );
});

const AnimatedMetric = memo(function AnimatedMetric({ value, format }) {
  const animated = useCountUp(value);
  return <>{format ? format(animated) : animated}</>;
});

const Row3CardsSection = memo(function Row3CardsSection({
  dineVsTake,
  paymentMethods,
  salesTarget,
  loading,
  error,
  ready,
  onConfigureTarget,
}) {
  const reveal = useSynchronizedReveal(900, ready);
  return (
    <>
      <OrderTypeDistributionCard
        dineVsTake={dineVsTake}
        loading={loading}
        error={error}
        revealProgress={reveal}
        ready={ready}
      />

      <PaymentMethodDistributionCard
        paymentMethods={paymentMethods}
        loading={loading}
        error={error}
        revealProgress={reveal}
        ready={ready}
      />

      <SalesProgressGaugeCard
        salesTarget={salesTarget}
        compareDeltaPct={null}
        onConfigure={onConfigureTarget}
        loading={loading}
        revealProgress={reveal}
        ready={ready}
      />
    </>
  );
});

export default function OperationalDashboard() {
  const today = jakartaDate();
  const [category, setCategory] = useState('ALL');
  const [mode, setMode] = useState('production');

  const [report, setReport] = useState(null);
  const [tables, setTables] = useState([]);
  const [activeOrders, setActiveOrders] = useState([]);
  const [tablesError, setTablesError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [detailModal, setDetailModal] = useState(null);
  const [targetModalOpen, setTargetModalOpen] = useState(false);

  const requestSeq = useRef(0);

  const loadReport = useCallback(
    async ({ silent = false } = {}) => {
      const seq = ++requestSeq.current;
      if (!silent) {
        setLoading(true);
        setError('');
      }
      try {
        const params = new URLSearchParams({
          period: 'today',
          offset: '0',
          compare: 'none',
          category: 'ALL',
          mode,
        });

        const requests = [requestRestaurant(`reports?${params.toString()}`)];
        if (mode !== 'simulation') {
          requests.push(
            requestRestaurant('tables'),
            requestRestaurant('orders?status=active')
          );
        }

        const results = await Promise.allSettled(requests);
        if (seq !== requestSeq.current) return;

        const [reportRes, tablesRes, ordersRes] = results;

        if (reportRes.status === 'fulfilled') {
          setReport(reportRes.value);
        } else if (!silent) {
          setError(reportRes.reason?.message || 'Gagal memuat laporan dari server.');
        }

        if (tablesRes) {
          if (tablesRes.status === 'fulfilled') {
            setTables(Array.isArray(tablesRes.value) ? tablesRes.value : []);
            setTablesError('');
          } else {
            setTablesError(tablesRes.reason?.message || 'Koneksi data meja terputus.');
          }
        } else {
          setTablesError('');
        }

        if (ordersRes && ordersRes.status === 'fulfilled') {
          setActiveOrders(Array.isArray(ordersRes.value) ? ordersRes.value : []);
        }
      } catch (err) {
        if (seq === requestSeq.current && !silent) setError(err.message || 'Gagal memuat laporan dari server.');
      } finally {
        if (seq === requestSeq.current && !silent) setLoading(false);
      }
    },
    [mode]
  );

  useEffect(() => {
    if (typeof window !== 'undefined' && !window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    const timer = setInterval(() => loadReport({ silent: true }), 30000);
    return () => clearInterval(timer);
  }, [loadReport]);

  const handleSeedSimulation = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await requestRestaurant('reports/simulation', { method: 'POST' });
      setMode('simulation');
      setMessage(res.message || 'Data simulasi berhasil dibuat.');
    } catch (err) {
      setError(err.message || 'Gagal membuat data simulasi.');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (format) => {
    if (exporting || !report) return;
    setExporting(true);
    setError('');
    setMessage('');
    try {
      const { exportDashboardReport } = await import('@/features/admin/reports/dashboard-export');
      await exportDashboardReport({
        format,
        report,
        tables: effectiveTables,
        mode,
        exportedBy: 'Administrator POS',
      });
      setMessage(`Export ${format.toUpperCase()} Dashboard berhasil diunduh.`);
    } catch (err) {
      setError(err?.message || `Gagal mengekspor Dashboard (${format.toUpperCase()}).`);
    } finally {
      setExporting(false);
    }
  };

  const handleSaveTarget = async (dailyTarget) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await requestRestaurant('reports/target', {
        method: 'PATCH',
        body: { dailyTarget },
      });
      setTargetModalOpen(false);
      setMessage(res.message || 'Target penjualan diperbarui.');
      await loadReport({ silent: true });
    } catch (err) {
      setError(err.message || 'Gagal menyimpan target penjualan.');
    } finally {
      setBusy(false);
    }
  };

  const mounted = useMountedOnce();
  const reducedMotion = usePrefersReducedMotion();
  const row25Ref = useRef(null);
  const row3Ref = useRef(null);
  const row4Ref = useRef(null);
  const row5Ref = useRef(null);
  const row25Visible = useInViewOnce(row25Ref);
  const row3Visible = useInViewOnce(row3Ref);
  const row4Visible = useInViewOnce(row4Ref);
  const row5Visible = useInViewOnce(row5Ref);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(''), 4200);
    return () => clearTimeout(timer);
  }, [message]);

  const rawSummary = report?.summary || {
    revenue: 0,
    revenueDeltaPct: 0,
    ordersCount: 0,
    ordersDeltaPct: 0,
    tables: { totalActive: 0, available: 0, occupied: 0, occupancyPct: 0, occupiedTableNumbers: [] },
    customers: 0,
    customersDeltaPct: 0,
    recordedGuestOrders: 0,
  };
  const liveOrders = useMemo(
    () =>
      report?.liveOrders || {
        incoming: { count: 0, orders: [] },
        accepted: { count: 0, orders: [] },
        kitchen: { count: 0, orders: [] },
        ready: { count: 0, orders: [] },
        completedToday: { count: 0, orders: [] },
      },
    [report?.liveOrders]
  );

  // Sync Floor Plan & KPI Table Availability across Production and Simulation modes
  const { effectiveTables, effectiveActiveOrders, effectiveTableSummary } = useMemo(() => {
    const fallbackTotal = Math.max(0, Number(rawSummary.tables?.totalActive || 0));
    if (mode === 'simulation') {
      const occSet = new Set(
        (rawSummary.tables?.occupiedTableNumbers || []).map((n) => String(n))
      );
      const baseTables =
        tables.length > 0
          ? tables
          : Array.from({ length: fallbackTotal || 30 }, (_, i) => ({
              id: `sim-table-${i + 1}`,
              number: i + 1,
              capacity: 4,
              status: 'available',
            }));
      const simTables = baseTables.map((t) => ({
        ...t,
        status: occSet.has(String(t.number)) ? 'occupied' : 'available',
      }));
      const simActiveOrders = [
        ...(liveOrders.incoming?.orders || []),
        ...(liveOrders.accepted?.orders || []),
        ...(liveOrders.kitchen?.orders || []),
        ...(liveOrders.ready?.orders || []),
      ];
      const availCount = simTables.filter((t) => t.status === 'available').length;
      const occupiedOnly = simTables.filter((t) => t.status === 'occupied').length;
      const cleaningCount = simTables.filter((t) => t.status === 'cleaning').length;
      const occCount = simTables.length - availCount;
      return {
        effectiveTables: simTables,
        effectiveActiveOrders: simActiveOrders,
        effectiveTableSummary: {
          totalActive: simTables.length,
          available: availCount,
          occupied: occCount,
          occupiedOnly,
          cleaning: cleaningCount,
          occupancyPct: simTables.length > 0 ? Math.round((occCount / simTables.length) * 100) : 0,
        },
      };
    }

    if (tables.length > 0) {
      const availCount = tables.filter((t) => t.status === 'available').length;
      const occupiedOnly = tables.filter((t) => t.status === 'occupied').length;
      const cleaningCount = tables.filter((t) => t.status === 'cleaning').length;
      const occCount = tables.length - availCount;
      return {
        effectiveTables: tables,
        effectiveActiveOrders: activeOrders,
        effectiveTableSummary: {
          totalActive: tables.length,
          available: availCount,
          occupied: occCount,
          occupiedOnly,
          cleaning: cleaningCount,
          occupancyPct: Math.round((occCount / tables.length) * 100),
        },
      };
    }

    return {
      effectiveTables: tables,
      effectiveActiveOrders: activeOrders,
      effectiveTableSummary: rawSummary.tables || { totalActive: 0, available: 0, occupied: 0, occupancyPct: 0 },
    };
  }, [mode, tables, activeOrders, rawSummary.tables, liveOrders]);

  const summary = {
    ...rawSummary,
    tables: effectiveTableSummary,
  };
  const salesChart = report?.salesChart || { granularity: 'hourly', offHours: null, points: [] };
  const dineVsTake = report?.dineInVsTakeaway || {
    totalOrders: 0,
    dineIn: { count: 0, percentage: 0, revenue: 0, customers: 0, hasGuestData: false },
    takeaway: { count: 0, percentage: 0, revenue: 0, customers: 0, hasGuestData: false },
  };
  const paymentMethods = report?.paymentMethods || { totalAmount: 0, totalCount: 0, items: [] };
  const salesTarget = report?.salesTarget || { configured: false, realization: 0 };
  const row3Ready = Boolean(report) && row3Visible;
  const topMenus = report?.topMenus || { categories: [], items: [], itemsByCategory: {} };
  const displayedTopMenus = topMenus.itemsByCategory?.[category] ?? topMenus.items ?? [];
  const operational = report?.operational || {
    peakHour: null,
    cancelledOrders: { count: 0, orders: [] },
    unavailableMenus: { count: 0, items: [] },
    lowPerformingMenus: { count: 0, items: [] },
  };

  const isLocal = Boolean(report?.meta?.isLocal);
  const simulationCount = Number(report?.meta?.simulationCount || 0);
  const periodTitleSuffix = 'Hari Ini';
  const activeRangeText = report?.period?.start || today;

  const openOrdersModal = (title, subtitle, orders) => {
    setDetailModal({
      title,
      subtitle,
      items: (orders || []).map((o) => ({
        id: o.id,
        primary: `${o.orderNumber} · ${o.customerName || 'Pelanggan'}`,
        secondary: `${o.source}${o.tableNumber ? ` · Meja ${o.tableNumber}` : ''} · ${o.itemCount} item · ${formatWibTime(o.createdAt)} WIB`,
        right: money(o.totalAmount),
      })),
    });
  };

  return (
    <section className="min-w-0 space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
            <BarChart3 size={20} />
          </span>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Dashboard Operasional & Analitik
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ringkasan performa operasional restoran Mie Elon Musk ({activeRangeText} WIB).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLocal && (
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('production')}
                className={`rounded-lg px-3 py-1.5 font-medium ${BUTTON_INTERACTION_CLS} ${
                  mode === 'production'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Produksi
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setMode('simulation')}
                className={`rounded-lg px-3 py-1.5 font-semibold ${BUTTON_INTERACTION_CLS} ${
                  mode === 'simulation'
                    ? 'bg-[#FFC903] text-slate-950 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Simulasi
              </button>
            </div>
          )}

          <span className="inline-flex h-[34px] items-center gap-1.5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/40 px-3 text-xs font-semibold text-[#047857] dark:text-emerald-300 tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            Hari Ini • {activeRangeText} WIB
          </span>

          <button type="button" className={`${compactButton} ${PRESS_FEEDBACK_CLS}`} disabled={loading || busy} onClick={() => loadReport()}>
            <RefreshCw size={13} className={`mr-1.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Muat Ulang
          </button>

          <ExportReportDropdown
            compact
            onExport={handleExport}
            exporting={exporting}
            disabled={loading || busy || !report}
            label="Export"
          />
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          <span className="font-medium">{error}</span>
          <button
            type="button"
            onClick={() => loadReport()}
            className="rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 transition-colors duration-150 hover:bg-rose-100/70 dark:hover:bg-rose-950/60"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {message && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border border-emerald-200/90 dark:border-emerald-800/80 bg-white/95 dark:bg-slate-900/95 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200 shadow-xl backdrop-blur-sm transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        >
          <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="flex-1">{message}</span>
          <button
            type="button"
            onClick={() => setMessage('')}
            aria-label="Tutup notifikasi"
            className="rounded-md p-0.5 text-slate-400 transition-colors duration-150 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <XCircle size={14} />
          </button>
        </div>
      )}

      {/* BARIS 1: 4 Textured Gradient KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Revenue Card: Topographic Contour Lines + Teal Lighting */}
        <div
          className="group relative overflow-hidden rounded-2xl p-4 text-white shadow-lg ring-1 ring-white/15 transition-[box-shadow,filter,opacity,transform] duration-[450ms] hover:-translate-y-[2px] hover:brightness-[1.04] hover:shadow-xl hover:ring-white/30 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          style={{
            background:
              'radial-gradient(120% 90% at 85% 15%, rgba(45, 212, 191, 0.42) 0%, transparent 55%), linear-gradient(135deg, #0D9488 0%, #047857 52%, #022C22 100%)',
            opacity: mounted || reducedMotion ? 1 : 0,
            transform: mounted || reducedMotion ? 'translateY(0)' : 'translateY(8px)',
            transitionTimingFunction: EASE_PREMIUM,
            transitionDelay: '0ms',
          }}
        >
          <RevenueTopographicSvg />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-50">
                <Wallet size={15} className="text-teal-200" />
                Pendapatan {periodTitleSuffix}
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white">
                <ArrowUpRight size={13} />
              </span>
            </div>
            <p className="font-display mt-2 text-2xl font-bold tabular-nums tracking-tight text-white">
              <AnimatedMetric value={summary.revenue} format={money} />
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums shadow-sm ${
                    summary.revenueDeltaPct !== null && summary.revenueDeltaPct < 0
                      ? 'bg-rose-100 text-rose-900'
                      : 'bg-emerald-100 text-emerald-950'
                  }`}
                >
                  {summary.revenueDeltaPct === null ? '—' : `${summary.revenueDeltaPct >= 0 ? '▲ +' : '▼ '}${summary.revenueDeltaPct}%`}
                </span>
                <p className="mt-1.5 text-[11px] text-emerald-100/85">
                  Tren pendapatan per jam hari ini
                </p>
              </div>
              <MiniAreaSpark
                id="rep-rev"
                values={(salesChart.points || []).map((p) => p.revenue)}
                glowColor="#5EEAD4"
                dotColor="#FDE047"
              />
            </div>
          </div>
        </div>

        {/* 2. Order Card: Geometric Blueprint Grid + Royal Blue Lighting */}
        <div
          className="group relative overflow-hidden rounded-2xl p-4 text-white shadow-lg ring-1 ring-white/15 transition-[box-shadow,filter,opacity,transform] duration-[450ms] hover:-translate-y-[2px] hover:brightness-[1.04] hover:shadow-xl hover:ring-white/30 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          style={{
            background:
              'radial-gradient(120% 90% at 80% 15%, rgba(96, 165, 250, 0.4) 0%, transparent 55%), linear-gradient(135deg, #2563EB 0%, #1D4ED8 52%, #172554 100%)',
            opacity: mounted || reducedMotion ? 1 : 0,
            transform: mounted || reducedMotion ? 'translateY(0)' : 'translateY(8px)',
            transitionTimingFunction: EASE_PREMIUM,
            transitionDelay: `${KPI_STAGGER_MS}ms`,
          }}
        >
          <OrderBlueprintSvg />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-blue-50">
                <ShoppingCart size={15} className="text-blue-200" />
                Total Order
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white">
                <ArrowUpRight size={13} />
              </span>
            </div>
            <p className="font-display mt-2 text-2xl font-bold tabular-nums tracking-tight text-white">
              <AnimatedMetric value={summary.ordersCount} /> Order
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums shadow-sm ${
                    summary.ordersDeltaPct !== null && summary.ordersDeltaPct < 0
                      ? 'bg-rose-100 text-rose-900'
                      : 'bg-emerald-100 text-emerald-950'
                  }`}
                >
                  {summary.ordersDeltaPct === null ? '—' : `${summary.ordersDeltaPct >= 0 ? '▲ +' : '▼ '}${summary.ordersDeltaPct}%`}
                </span>
                <p className="mt-1.5 text-[11px] text-blue-100/85">
                  Distribusi order per jam hari ini
                </p>
              </div>
              <MiniBarSpark points={salesChart.points || []} />
            </div>
          </div>
        </div>

        {/* 3. Table Card: Geometric Amber Gold Texture + Transparent 3D Table WebP */}
        <div
          className="group relative overflow-hidden rounded-2xl p-4 text-white shadow-lg ring-1 ring-white/15 transition-[box-shadow,filter,opacity,transform] duration-[450ms] hover:-translate-y-[2px] hover:brightness-[1.04] hover:shadow-xl hover:ring-white/30 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          style={{
            background:
              'radial-gradient(110% 90% at 78% 55%, rgba(251, 191, 36, 0.36) 0%, transparent 58%), linear-gradient(135deg, #D97706 0%, #B45309 50%, #451A03 100%)',
            opacity: mounted || reducedMotion ? 1 : 0,
            transform: mounted || reducedMotion ? 'translateY(0)' : 'translateY(8px)',
            transitionTimingFunction: EASE_PREMIUM,
            transitionDelay: `${KPI_STAGGER_MS * 2}ms`,
          }}
        >
          <TableGeometricSvg />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-amber-50">
                <Utensils size={15} className="text-amber-200" />
                Ketersediaan Meja
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[9px] font-semibold text-white">Real-Time</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white">
                  <ArrowUpRight size={13} />
                </span>
              </span>
            </div>
            <p className="font-display mt-2 text-2xl font-bold tabular-nums tracking-tight text-white">
              <AnimatedMetric value={summary.tables.available} /> / {summary.tables.totalActive}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <TableRing pctAvailable={summary.tables.totalActive > 0 ? Math.round((summary.tables.available / summary.tables.totalActive) * 100) : 0} />
                <div className="space-y-1 text-[11px] text-amber-50/95">
                  <p className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="h-2 w-2 rounded-full bg-yellow-300" /> {summary.tables.available} Meja Tersedia
                  </p>
                  <p className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="h-2 w-2 rounded-full bg-white/50" />{' '}
                    {Number(summary.tables.cleaning || 0) > 0
                      ? `${summary.tables.occupiedOnly ?? summary.tables.occupied} Terisi · ${summary.tables.cleaning} Dibersihkan`
                      : `${summary.tables.occupied} Meja Terisi`}
                  </p>
                </div>
              </div>
              <img
                src="/images/admin/table-3d.webp"
                alt="Ilustrasi meja restoran"
                className="pointer-events-none -mb-2 -mr-1 h-16 w-16 shrink-0 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
              />
            </div>
          </div>
        </div>

        {/* 4. Customer Card: Multilayer Flowing Waves + Purple Lighting */}
        <div
          className="group relative overflow-hidden rounded-2xl p-4 text-white shadow-lg ring-1 ring-white/15 transition-[box-shadow,filter,opacity,transform] duration-[450ms] hover:-translate-y-[2px] hover:brightness-[1.04] hover:shadow-xl hover:ring-white/30 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          style={{
            background:
              'radial-gradient(120% 90% at 82% 18%, rgba(217, 70, 239, 0.36) 0%, transparent 55%), linear-gradient(135deg, #9333EA 0%, #6D28D9 52%, #2E1065 100%)',
            opacity: mounted || reducedMotion ? 1 : 0,
            transform: mounted || reducedMotion ? 'translateY(0)' : 'translateY(8px)',
            transitionTimingFunction: EASE_PREMIUM,
            transitionDelay: `${KPI_STAGGER_MS * 3}ms`,
          }}
        >
          <CustomerWavesSvg />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-purple-50">
                <Users size={15} className="text-purple-200" />
                Jumlah Pelanggan
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white">
                <ArrowUpRight size={13} />
              </span>
            </div>
            <p className="font-display mt-2 text-2xl font-bold tabular-nums tracking-tight text-white">
              <AnimatedMetric value={summary.customers} /> Orang
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                {summary.recordedGuestOrders > 0 ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums shadow-sm ${
                      summary.customersDeltaPct !== null && summary.customersDeltaPct < 0
                        ? 'bg-rose-100 text-rose-900'
                        : 'bg-emerald-100 text-emerald-950'
                    }`}
                  >
                    {summary.customersDeltaPct === null ? '—' : `${summary.customersDeltaPct >= 0 ? '▲ +' : '▼ '}${summary.customersDeltaPct}%`}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-medium text-white">
                    Belum tercatat
                  </span>
                )}
                <p className="mt-1.5 text-[11px] text-purple-100/85">
                  {summary.recordedGuestOrders > 0 ? 'Tren item & tamu per jam hari ini' : 'Belum ada data tamu'}
                </p>
              </div>
              <MiniAreaSpark
                id="rep-cust"
                values={(salesChart.points || []).map((p) => p.items)}
                glowColor="#F0ABFC"
                dotColor="#F9A8D4"
              />
            </div>
          </div>
        </div>
      </div>

      {/* BARIS 2: Grafik Penjualan (8 col) + Live Order (4 col) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <SalesLineChart
            salesChart={salesChart}
            primaryLabel="Hari Ini"
            compareLabel=""
            hasCompare={false}
          />
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-sm lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Radio size={15} className="text-amber-600" />
              Live Order (Real-Time)
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-250 ${
                !error
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  !error ? 'animate-live-pulse bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              {!error ? 'Live' : 'Terputus'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              {
                key: 'incoming',
                label: 'Order Masuk',
                data: liveOrders.incoming,
                icon: ShoppingCart,
                card: 'bg-gradient-to-br from-[#F8FAFF] via-[#EFF6FF] to-[#DBEAFE] border-blue-200/70 dark:from-blue-950/40 dark:via-blue-950/30 dark:to-blue-900/40 dark:border-blue-800/60',
                iconColor: 'text-blue-600 dark:text-blue-400',
                labelColor: 'text-blue-900/80 dark:text-blue-200',
              },
              {
                key: 'accepted',
                label: 'Order Diterima',
                data: liveOrders.accepted,
                icon: CheckCircle2,
                card: 'bg-gradient-to-br from-[#FAF5FF] via-[#F3E8FF] to-[#E9D5FF] border-purple-200/70 dark:from-purple-950/40 dark:via-purple-950/30 dark:to-purple-900/40 dark:border-purple-800/60',
                iconColor: 'text-purple-600 dark:text-purple-400',
                labelColor: 'text-purple-900/80 dark:text-purple-200',
              },
              {
                key: 'kitchen',
                label: 'Di Dapur',
                data: liveOrders.kitchen,
                icon: ChefHat,
                card: 'bg-gradient-to-br from-[#FFFDF5] via-[#FEF3C7]/80 to-[#FDE68A]/80 border-amber-200/80 dark:from-amber-950/40 dark:via-amber-950/30 dark:to-amber-900/40 dark:border-amber-800/60',
                iconColor: 'text-amber-700 dark:text-amber-400',
                labelColor: 'text-amber-900/80 dark:text-amber-200',
              },
              {
                key: 'ready',
                label: 'Siap Disajikan',
                data: liveOrders.ready,
                icon: UtensilsCrossed,
                card: 'bg-gradient-to-br from-[#F0FDF4] via-[#DCFCE7]/85 to-[#BBF7D0]/85 border-emerald-200/70 dark:from-emerald-950/40 dark:via-emerald-950/30 dark:to-emerald-900/40 dark:border-emerald-800/60',
                iconColor: 'text-emerald-600 dark:text-emerald-400',
                labelColor: 'text-emerald-900/80 dark:text-emerald-200',
              },
            ].map((box) => (
              <LiveOrderBox
                key={box.key}
                box={box}
                onClick={() => openOrdersModal(box.label, `${box.data.count} pesanan aktif`, box.data.orders)}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              openOrdersModal(
                'Pesanan Selesai Hari Ini',
                `${liveOrders.completedToday.count} pesanan selesai hari ini (WIB)`,
                liveOrders.completedToday.orders
              )
            }
            className={`mt-3 flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 ${BUTTON_INTERACTION_CLS}`}
          >
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
              <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" />
              Pesanan Selesai Hari Ini
            </span>
            <span className="font-bold tabular-nums text-slate-900 dark:text-white">
              {liveOrders.completedToday.count} Order ›
            </span>
          </button>
        </div>
      </div>

      {/* BARIS 2.5: Denah Meja Restoran (60%) + Performa Pelayanan (40%) */}
      <div
        ref={row25Ref}
        className="grid grid-cols-1 gap-4 lg:grid-cols-[3fr_2fr] transition-[opacity,transform] duration-[450ms] motion-reduce:transition-none"
        style={{
          opacity: row25Visible || reducedMotion ? 1 : 0,
          transform: row25Visible || reducedMotion ? 'translateY(0)' : 'translateY(8px)',
          transitionTimingFunction: EASE_PREMIUM,
        }}
      >
        <RestaurantFloorPlan
          tables={effectiveTables}
          activeOrders={effectiveActiveOrders}
          loading={loading}
          error={mode === 'simulation' ? (report ? '' : error) : tablesError}
          onRetry={() => loadReport()}
          visible={row25Visible || reducedMotion}
        />

        <ServicePerformanceCard
          servicePerformance={report?.servicePerformance || null}
          loading={loading}
          error={report?.servicePerformance ? '' : error}
          onRetry={() => loadReport()}
          visible={row25Visible || reducedMotion}
        />
      </div>

      {/* BARIS 3: Distribusi Jenis Pesanan | Distribusi Metode Pembayaran | Progres Penjualan */}
      <div
        ref={row3Ref}
        className="grid grid-cols-1 gap-4 lg:grid-cols-3 transition-[opacity,transform] duration-[450ms] motion-reduce:transition-none"
        style={{
          opacity: row3Visible || reducedMotion ? 1 : 0,
          transform: row3Visible || reducedMotion ? 'translateY(0)' : 'translateY(8px)',
          transitionTimingFunction: EASE_PREMIUM,
        }}
      >
        <Row3CardsSection
          dineVsTake={dineVsTake}
          paymentMethods={paymentMethods}
          salesTarget={salesTarget}
          loading={loading}
          error={error}
          ready={row3Ready}
          onConfigureTarget={() => setTargetModalOpen(true)}
        />
      </div>

      {/* BARIS 4: Top 5 Menu Terlaris | Ringkasan Operasional */}
      <div
        ref={row4Ref}
        className="grid grid-cols-1 gap-4 lg:grid-cols-12 transition-[opacity,transform] duration-[450ms] motion-reduce:transition-none"
        style={{
          opacity: row4Visible || reducedMotion ? 1 : 0,
          transform: row4Visible || reducedMotion ? 'translateY(0)' : 'translateY(8px)',
          transitionTimingFunction: EASE_PREMIUM,
        }}
      >
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-sm lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Top 5 Menu Terlaris</h2>
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 p-0.5">
              <button
                type="button"
                onClick={() => setCategory('ALL')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-[background-color,color,box-shadow,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${PRESS_FEEDBACK_CLS} ${
                  category === 'ALL' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Keseluruhan
              </button>
              {topMenus.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-[background-color,color,box-shadow,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${PRESS_FEEDBACK_CLS} ${
                    category === cat.id ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {!displayedTopMenus.length ? (
            <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500">
              Belum ada penjualan menu pada periode & kategori ini.
            </div>
          ) : (
            <div className="space-y-1.5">
              {displayedTopMenus.map((item, idx) => (
                <div key={item.name} className="flex items-center gap-3 rounded-xl px-1.5 py-1 transition-colors duration-150 hover:bg-slate-50/90 dark:hover:bg-slate-800/40">
                  <span className="w-5 shrink-0 text-xs font-bold tabular-nums text-slate-400">
                    {String(item.rank).padStart(2, '0')}
                  </span>
                  {item.image ? (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-1">
                      <img src={item.image} alt={item.name} className="h-full w-full object-contain" />
                    </div>
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200/60 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/50 text-amber-600">
                      <Utensils size={16} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-slate-800 dark:text-slate-100">{item.name}</span>
                      <span className="shrink-0 font-semibold tabular-nums text-slate-700 dark:text-slate-300">{item.quantitySold} pcs</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FFC903] to-amber-500 transition-[width] duration-[800ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                        style={{ width: row4Visible || reducedMotion ? `${item.barPct}%` : '0%', transitionDelay: `${idx * LIST_STAGGER_MS}ms` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-sm lg:col-span-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Ringkasan Operasional {periodTitleSuffix}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/30 p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300"><Clock size={17} /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Jam Paling Ramai</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{operational.peakHour ? operational.peakHour.range : 'Belum ada data'}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{operational.peakHour ? `${operational.peakHour.orderCount} order masuk` : '0 order'}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setDetailModal({
                  title: 'Order Dibatalkan',
                  subtitle: `${operational.cancelledOrders.count} pesanan dibatalkan pada periode ini`,
                  items: operational.cancelledOrders.orders.map((o) => ({
                    id: o.id,
                    primary: `${o.orderNumber} · ${o.customerName || 'Pelanggan'}`,
                    secondary: `Alasan: ${o.cancelReason} · ${formatWibTime(o.createdAt)} WIB`,
                    right: money(o.totalAmount),
                  })),
                })
              }
              className={`flex items-start gap-3 rounded-xl border border-rose-100 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/30 p-3.5 text-left transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[2px] hover:bg-rose-50 hover:shadow-sm dark:hover:bg-rose-950/50 ${PRESS_FEEDBACK_CLS} motion-reduce:hover:translate-y-0`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-300"><XCircle size={17} /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Order Dibatalkan</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{operational.cancelledOrders.count} Order</p>
                <p className="mt-0.5 text-[11px] text-rose-600 dark:text-rose-400">Klik untuk lihat alasan</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setDetailModal({
                  title: 'Menu Tidak Tersedia (Stok Habis)',
                  subtitle: `${operational.unavailableMenus.count} menu saat ini berstatus habis di sistem`,
                  items: operational.unavailableMenus.items.map((m) => ({
                    id: m.stockId,
                    primary: m.name,
                    secondary: m.category,
                    right: 'Habis',
                  })),
                })
              }
              className={`flex items-start gap-3 rounded-xl border border-amber-100 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/30 p-3.5 text-left transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[2px] hover:bg-amber-50 hover:shadow-sm dark:hover:bg-amber-950/50 ${PRESS_FEEDBACK_CLS} motion-reduce:hover:translate-y-0`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300"><PackageX size={17} /></span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Menu Tidak Tersedia
                  <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">Real-Time</span>
                </p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{operational.unavailableMenus.count} Menu</p>
                <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400">Stok habis / tidak tersedia</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setDetailModal({
                  title: '3 Menu Kurang Diminati',
                  subtitle: 'Menu aktif & tersedia dengan penjualan terendah pada periode ini',
                  items: operational.lowPerformingMenus.items.map((m) => ({
                    id: m.stockId,
                    primary: m.name,
                    secondary: 'Menu aktif & tersedia',
                    right: `${m.quantitySold} pcs terjual`,
                  })),
                })
              }
              className={`flex items-start gap-3 rounded-xl border border-purple-100 dark:border-purple-900/50 bg-purple-50/40 dark:bg-purple-950/30 p-3.5 text-left transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[2px] hover:bg-purple-50 hover:shadow-sm dark:hover:bg-purple-950/50 ${PRESS_FEEDBACK_CLS} motion-reduce:hover:translate-y-0`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-100 dark:bg-purple-900/60 text-purple-600 dark:text-purple-300"><TrendingDown size={17} /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Menu Kurang Diminati</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{operational.lowPerformingMenus.count} Menu</p>
                <p className="mt-0.5 text-[11px] text-purple-700 dark:text-purple-400">Penjualan terendah periode ini</p>
              </div>
            </button>
          </div>
          {operational.unavailableMenus.count > 0 && (
            <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
              <AlertTriangle size={12} /> Ada {operational.unavailableMenus.count} menu yang stoknya sedang habis.
            </p>
          )}
        </div>
      </div>

      {/* BARIS 5: Kalender Operasional & Agenda Restoran */}
      <div
        ref={row5Ref}
        className="transition-[opacity,transform] duration-[450ms] motion-reduce:transition-none"
        style={{
          opacity: row5Visible || reducedMotion ? 1 : 0,
          transform: row5Visible || reducedMotion ? 'translateY(0)' : 'translateY(8px)',
          transitionTimingFunction: EASE_PREMIUM,
        }}
      >
        <OperationalCalendarSection />
      </div>

      <DetailModal modal={detailModal} onClose={() => setDetailModal(null)} />
      <TargetModal
        open={targetModalOpen}
        currentDailyTarget={salesTarget.dailyTarget}
        onClose={() => setTargetModalOpen(false)}
        onSave={handleSaveTarget}
        busy={busy}
      />
    </section>
  );
}
