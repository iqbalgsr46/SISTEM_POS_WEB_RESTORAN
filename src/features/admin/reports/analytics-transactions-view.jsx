"use client";

import { Fragment, memo, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Info,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  User,
  Utensils,
  Wallet,
  XCircle,
} from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import { useSynchronizedReveal } from '@/features/admin/reports/chart-animation';
import {
  AmberWaveTexture,
  BlueprintGridTexture,
  CardShineOverlay,
  CrimsonDiagonalTexture,
  KPI_CARD_HOVER,
  ORDER_STATUS_META,
  PANEL_HOVER,
  PAYMENT_STATUS_META,
  SoftCrimsonPanelTexture,
  TopographicTexture,
  VioletCircularTexture,
} from '@/features/admin/reports/transaction-visual-patterns';

import {
  fmtCompactRp,
  fmtNum,
  fmtPct,
} from '@/features/admin/reports/report-formatters';

/* ============================================================================
 * HERO MINI BAR CHART
 * ============================================================================ */
function HeroTxMiniBars({ values = [] }) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const bars = values.slice(-12);
  const max = Math.max(1, ...bars);
  const w = 168;
  const h = 48;
  const gap = 4;
  const bw = Math.max(6, (w - gap * (bars.length - 1)) / bars.length);

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="relative z-10 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="txHeroMiniBarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EFF6FF" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      {bars.map((v, i) => {
        const bh = v <= 0 ? 3 : Math.max(5, (v / max) * (h - 4));
        const x = i * (bw + gap);
        return (
          <rect
            key={i}
            x={x}
            y={h - bh}
            width={bw}
            height={bh}
            rx="2.5"
            fill="url(#txHeroMiniBarGrad)"
          />
        );
      })}
    </svg>
  );
}

/* ============================================================================
 * 1 & 2. KPI SECTION (1 HERO + 4 SUPPORTING CARDS)
 * ============================================================================ */
const SUPPORT_CARDS_CONFIG = [
  {
    key: 'completed',
    pctKey: 'completedPct',
    deltaKey: 'completedDeltaPct',
    label: 'Transaksi Berhasil',
    sublabel: 'Status Pesanan COMPLETED',
    gradient: 'linear-gradient(135deg, #064E3B 0%, #059669 55%, #34D399 100%)',
    borderClass: 'border-emerald-400/30 hover:border-emerald-300/70',
    shadowClass: 'shadow-[0_10px_28px_rgba(5,150,105,0.2)] hover:shadow-[0_18px_38px_rgba(5,150,105,0.32)]',
    radial: 'radial-gradient(circle at 92% 12%, rgba(167,243,208,0.28) 0%, transparent 55%)',
    Texture: TopographicTexture,
    Icon: CheckCircle2,
    pctSuffix: 'dari total pesanan',
  },
  {
    key: 'inProcess',
    pctKey: 'inProcessPct',
    deltaKey: 'inProcessDeltaPct',
    label: 'Dalam Proses',
    sublabel: 'Status Dimasak & Siap Saji',
    gradient: 'linear-gradient(135deg, #92400E 0%, #D97706 55%, #FBBF24 100%)',
    borderClass: 'border-amber-400/30 hover:border-amber-300/70',
    shadowClass: 'shadow-[0_10px_28px_rgba(217,119,6,0.2)] hover:shadow-[0_18px_38px_rgba(217,119,6,0.32)]',
    radial: 'radial-gradient(circle at 92% 12%, rgba(254,243,199,0.28) 0%, transparent 55%)',
    Texture: AmberWaveTexture,
    Icon: Clock,
    pctSuffix: 'dari total pesanan',
  },
  {
    key: 'cancelled',
    pctKey: 'cancelledPct',
    deltaKey: 'cancelledDeltaPct',
    label: 'Dibatalkan',
    sublabel: 'Status Pesanan CANCELLED',
    gradient: 'linear-gradient(135deg, #7F1D1D 0%, #DC2626 55%, #F87171 100%)',
    borderClass: 'border-rose-400/30 hover:border-rose-300/70',
    shadowClass: 'shadow-[0_10px_28px_rgba(220,38,38,0.2)] hover:shadow-[0_18px_38px_rgba(220,38,38,0.32)]',
    radial: 'radial-gradient(circle at 92% 12%, rgba(254,202,202,0.26) 0%, transparent 55%)',
    Texture: CrimsonDiagonalTexture,
    Icon: XCircle,
    pctSuffix: 'tingkat pembatalan',
  },
  {
    key: 'unpaid',
    pctKey: 'unpaidPct',
    deltaKey: 'unpaidDeltaPct',
    label: 'Belum Dibayar',
    sublabel: 'Dimensi Status Pembayaran',
    gradient: 'linear-gradient(135deg, #4C1D95 0%, #7C3AED 55%, #A78BFA 100%)',
    borderClass: 'border-violet-400/30 hover:border-violet-300/70',
    shadowClass: 'shadow-[0_10px_28px_rgba(124,58,237,0.2)] hover:shadow-[0_18px_38px_rgba(124,58,237,0.32)]',
    radial: 'radial-gradient(circle at 92% 12%, rgba(237,233,254,0.28) 0%, transparent 55%)',
    Texture: VioletCircularTexture,
    Icon: Wallet,
    pctSuffix: 'belum lunas',
  },
];

const TransactionKpiSection = memo(function TransactionKpiSection({ kpis = {}, trend = [], hasCompare = false }) {
  const miniValues = useMemo(() => trend.map((t) => Number(t.total || 0)), [trend]);
  const totalDelta = kpis.totalDeltaPct;

  return (
    <div className="space-y-4">
      {/* 1. Hero Card: Total Transaksi */}
      <div
        className={`${KPI_CARD_HOVER} border border-blue-400/30 p-5 sm:p-6 text-white shadow-[0_14px_34px_rgba(29,78,216,0.26)] hover:border-blue-300/70 hover:shadow-[0_20px_44px_rgba(29,78,216,0.36)]`}
        style={{ background: 'linear-gradient(135deg, #172554 0%, #1D4ED8 54%, #3B82F6 100%)' }}
      >
        <BlueprintGridTexture />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 90% 15%, rgba(219,234,254,0.26) 0%, transparent 52%), radial-gradient(circle at 8% 95%, rgba(255,255,255,0.09) 0%, transparent 45%)',
          }}
        />
        <CardShineOverlay />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-xs">
                <Receipt size={18} className="text-blue-100" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-100">Total Transaksi</p>
                <p className="text-[11px] text-blue-100/80">Seluruh pesanan dalam periode & filter aktif</p>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-3 pt-0.5">
              <span className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums text-white">
                {fmtNum(kpis.total)}
              </span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-50 ring-1 ring-white/20">
                {fmtNum(kpis.completed)} selesai • {fmtNum(kpis.inProcess)} proses • {fmtNum(kpis.cancelled)} batal
              </span>
              {hasCompare && totalDelta !== null && totalDelta !== undefined && (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-white">
                  {totalDelta >= 0 ? '▲' : '▼'} {fmtPct(Math.abs(totalDelta))} vs pembanding
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <HeroTxMiniBars values={miniValues} />
          </div>
        </div>
      </div>

      {/* 2. Four Supporting KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SUPPORT_CARDS_CONFIG.map((cfg) => {
          const { Texture, Icon } = cfg;
          const val = Number(kpis[cfg.key] ?? 0);
          const pct = Number(kpis[cfg.pctKey] ?? 0);
          const delta = kpis[cfg.deltaKey];

          return (
            <div
              key={cfg.key}
              className={`${KPI_CARD_HOVER} border ${cfg.borderClass} ${cfg.shadowClass} p-5 text-white`}
              style={{ background: cfg.gradient }}
            >
              <Texture />
              <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: cfg.radial }} />
              <CardShineOverlay />

              <div className="relative z-10 flex h-full flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold tracking-wide text-white/95">{cfg.label}</p>
                    <p className="mt-0.5 text-[10.5px] text-white/75">{cfg.sublabel}</p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-xs">
                    <Icon size={17} className="text-white" />
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl sm:text-[28px] font-extrabold tracking-tight tabular-nums">
                    {fmtNum(val)}
                  </span>
                  <span className="rounded-full bg-white/18 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white ring-1 ring-white/20">
                    {fmtPct(pct)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10.5px] text-white/80">
                  <span>{cfg.pctSuffix}</span>
                  {hasCompare && delta !== null && delta !== undefined && (
                    <span className="font-semibold tabular-nums">
                      {delta >= 0 ? '▲' : '▼'} {fmtPct(Math.abs(delta))}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/* ============================================================================
 * 3. GRAFIK TREN TRANSAKSI (STACKED BAR + MULTI/SINGLE AREA)
 * ============================================================================ */
const TREND_METRICS = [
  { id: 'all', label: 'Semua Transaksi' },
  { id: 'completed', label: 'Transaksi Berhasil' },
  { id: 'inProcess', label: 'Dalam Proses' },
  { id: 'cancelled', label: 'Dibatalkan' },
];

const METRIC_STYLES = {
  completed: { label: 'Berhasil', color: '#10B981', hover: '#059669' },
  inProcess: { label: 'Dalam Proses', color: '#3B82F6', hover: '#2563EB' },
  cancelled: { label: 'Dibatalkan', color: '#EF4444', hover: '#DC2626' },
};

const COMPARE_BAR_COLOR = '#94A3B8';
const COMPARE_BAR_HOVER = '#64748B';

function topRoundedBarPath(x, y, w, h, radius = 5) {
  if (!Number.isFinite(h) || h <= 0 || w <= 0) return null;
  const r = Math.max(0, Math.min(radius, w / 2, h));
  const x2 = x + w;
  const y2 = y + h;
  return [
    `M ${x.toFixed(2)},${y2.toFixed(2)}`,
    `L ${x.toFixed(2)},${(y + r).toFixed(2)}`,
    `Q ${x.toFixed(2)},${y.toFixed(2)} ${(x + r).toFixed(2)},${y.toFixed(2)}`,
    `L ${(x2 - r).toFixed(2)},${y.toFixed(2)}`,
    `Q ${x2.toFixed(2)},${y.toFixed(2)} ${x2.toFixed(2)},${(y + r).toFixed(2)}`,
    `L ${x2.toFixed(2)},${y2.toFixed(2)}`,
    'Z',
  ].join(' ');
}

const TREND_W = 940;
const TREND_H = 290;
const TREND_PAD = { top: 18, right: 20, bottom: 32, left: 44 };
const TREND_PLOT_W = TREND_W - TREND_PAD.left - TREND_PAD.right;
const TREND_PLOT_H = TREND_H - TREND_PAD.top - TREND_PAD.bottom;

const TransactionTrendPanel = memo(function TransactionTrendPanel({ trend = [], hasCompare = false }) {
  const [chartType, setChartType] = useState('bar');
  const [metric, setMetric] = useState('all');
  const [hoverIdx, setHoverIdx] = useState(null);

  const revealPct = useSynchronizedReveal(2000, trend.length > 0);
  const morphAlpha = 1;

  const W = TREND_W;
  const H = TREND_H;
  const PAD = TREND_PAD;
  const plotW = TREND_PLOT_W;
  const plotH = TREND_PLOT_H;

  const maxVal = useMemo(() => {
    let m = 1;
    trend.forEach((d) => {
      if (metric === 'all') {
        m = Math.max(
          m,
          Number(d.completed || 0),
          Number(d.inProcess || 0),
          Number(d.cancelled || 0),
          hasCompare && chartType === 'area' ? Number(d.compareTotal || 0) : 0
        );
      } else {
        const cmpKey = `compare${metric.charAt(0).toUpperCase()}${metric.slice(1)}`;
        m = Math.max(m, Number(d[metric] || 0), hasCompare ? Number(d[cmpKey] || 0) : 0);
      }
    });
    return Math.max(4, Math.ceil(m * 1.14));
  }, [trend, metric, hasCompare, chartType]);

  const yTicks = useMemo(() => {
    return [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      val: Math.round(maxVal * t),
      y: TREND_PAD.top + TREND_PLOT_H * (1 - t),
    }));
  }, [maxVal]);

  const xStep = trend.length > 0 ? plotW / trend.length : plotW;
  const labelStride = Math.max(1, Math.ceil(trend.length / 12));

  const getY = (v) => PAD.top + plotH - (Math.max(0, Number(v || 0)) / maxVal) * plotH;

  const buildPolyline = (key) => {
    if (trend.length === 0) return '';
    return trend
      .map((d, i) => {
        const x = trend.length === 1 ? PAD.left + plotW / 2 : PAD.left + (i / (trend.length - 1)) * plotW;
        return `${x.toFixed(1)},${getY(d[key]).toFixed(1)}`;
      })
      .join(' ');
  };

  const buildAreaPath = (key) => {
    if (trend.length === 0) return '';
    const pts = buildPolyline(key);
    const firstX = trend.length === 1 ? PAD.left + plotW / 2 : PAD.left;
    const lastX = trend.length === 1 ? PAD.left + plotW / 2 : PAD.left + plotW;
    const baseY = PAD.top + plotH;
    return `M ${firstX},${baseY} L ${pts.split(' ').join(' L ')} L ${lastX},${baseY} Z`;
  };

  const hoveredItem = hoverIdx !== null && trend[hoverIdx] ? trend[hoverIdx] : null;
  const hoveredXFrac =
    hoverIdx !== null && trend.length > 0
      ? chartType === 'bar'
        ? (hoverIdx + 0.5) / trend.length
        : trend.length === 1
        ? 0.5
        : hoverIdx / (trend.length - 1)
      : 0.5;

  const activeSingleStyle = METRIC_STYLES[metric] || METRIC_STYLES.completed;

  return (
    <section className={PANEL_HOVER} style={{ minHeight: 375 }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Tren Transaksi</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Perbandingan volume transaksi berdasarkan status pesanan (WIB)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-1">
            {TREND_METRICS.map((m) => {
              const active = metric === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetric(m.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-[#059669] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-1">
            {[
              { id: 'area', label: 'Area' },
              { id: 'bar', label: 'Bar' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChartType(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 ${
                  chartType === opt.id
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Horizontal Legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
        {(metric === 'all' || metric === 'completed') && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#10B981]" /> Berhasil
          </span>
        )}
        {(metric === 'all' || metric === 'inProcess') && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#3B82F6]" /> Dalam Proses
          </span>
        )}
        {(metric === 'all' || metric === 'cancelled') && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#EF4444]" /> Dibatalkan
          </span>
        )}
        {hasCompare && (
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#94A3B8]" /> Periode Pembanding
          </span>
        )}
      </div>

      {/* Chart Area */}
      <div className="relative mt-2 w-full flex-1" style={{ minHeight: 280 }}>
        {trend.length === 0 ? (
          <div className="flex h-[270px] items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
            Tidak ada data transaksi pada periode dan filter ini.
          </div>
        ) : (
          <div className="relative w-full" onMouseLeave={() => setHoverIdx(null)}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-[285px] w-full overflow-visible"
              style={{ opacity: morphAlpha, transition: 'opacity 300ms ease' }}
            >
              <defs>
                <clipPath id="txTrendRevealClip">
                  <rect x="0" y="0" width={W * revealPct} height={H} />
                </clipPath>
                <linearGradient id="txAreaCompleted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="txAreaInProcess" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="txAreaCancelled" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#EF4444" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#EF4444" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Soft Horizontal Gridlines & Y Axis (No vertical gridlines) */}
              {yTicks.map((t, idx) => (
                <g key={idx}>
                  <line
                    x1={PAD.left}
                    y1={t.y}
                    x2={W - PAD.right}
                    y2={t.y}
                    stroke="currentColor"
                    className={idx === 0 ? 'text-slate-300 dark:text-slate-700' : 'text-slate-200/75 dark:text-slate-800/80'}
                    strokeWidth={idx === 0 ? 1 : 0.8}
                  />
                  <text
                    x={PAD.left - 8}
                    y={t.y + 4}
                    textAnchor="end"
                    className="fill-slate-400 dark:fill-slate-500 text-[10.5px] font-medium tabular-nums"
                  >
                    {fmtNum(t.val)}
                  </text>
                </g>
              ))}

              {/* Main Series */}
              <g clipPath="url(#txTrendRevealClip)">
                {chartType === 'bar' && metric === 'all' && (
                  <>
                    {trend.map((d, i) => {
                      const intraGap = xStep > 36 ? 3 : 1.5;
                      const maxGroupW = Math.min(54, xStep * 0.72);
                      const bw = Math.max(3, Math.min(16, (maxGroupW - intraGap * 2) / 3));
                      const gw = 3 * bw + 2 * intraGap;
                      const cx = PAD.left + (i + 0.5) * xStep;
                      const startX = cx - gw / 2;
                      const baseY = PAD.top + plotH;
                      const isActive = hoverIdx === i;

                      const series = [
                        { key: 'completed', val: Number(d.completed || 0), color: isActive ? '#059669' : '#10B981' },
                        { key: 'inProcess', val: Number(d.inProcess || 0), color: isActive ? '#2563EB' : '#3B82F6' },
                        { key: 'cancelled', val: Number(d.cancelled || 0), color: isActive ? '#DC2626' : '#EF4444' },
                      ];

                      return (
                        <g
                          key={d.date}
                          className="transition-opacity duration-[250ms]"
                          style={{ opacity: hoverIdx !== null && !isActive ? 0.42 : 1 }}
                        >
                          {series.map((s, j) => {
                            const bh = s.val <= 0 ? 0 : (s.val / maxVal) * plotH;
                            const path = topRoundedBarPath(startX + j * (bw + intraGap), baseY - bh, bw, bh, 4.5);
                            if (!path) return null;
                            return (
                              <path
                                key={s.key}
                                d={path}
                                fill={s.color}
                                className="transition-colors duration-[250ms]"
                              />
                            );
                          })}
                        </g>
                      );
                    })}
                    {hasCompare && (
                      <polyline
                        fill="none"
                        stroke={COMPARE_BAR_COLOR}
                        strokeWidth="2"
                        strokeDasharray="5 4"
                        points={trend
                          .map((d, i) => `${(PAD.left + (i + 0.5) * xStep).toFixed(1)},${getY(d.compareTotal).toFixed(1)}`)
                          .join(' ')}
                      />
                    )}
                  </>
                )}

                {chartType === 'bar' && metric !== 'all' && (
                  <>
                    {trend.map((d, i) => {
                      const cmpKey = `compare${metric.charAt(0).toUpperCase()}${metric.slice(1)}`;
                      const curVal = Number(d[metric] || 0);
                      const cmpVal = hasCompare ? Number(d[cmpKey] || 0) : 0;
                      const intraGap = xStep > 30 ? 3 : 1.5;
                      const bw = hasCompare
                        ? Math.max(4, Math.min(18, (xStep * 0.64 - intraGap) / 2))
                        : Math.max(6, Math.min(28, xStep * 0.52));
                      const cx = PAD.left + (i + 0.5) * xStep;
                      const baseY = PAD.top + plotH;
                      const hCur = curVal <= 0 ? 0 : (curVal / maxVal) * plotH;
                      const hCmp = cmpVal <= 0 ? 0 : (cmpVal / maxVal) * plotH;
                      const isActive = hoverIdx === i;

                      const curX = hasCompare ? cx - bw - intraGap / 2 : cx - bw / 2;
                      const cmpX = cx + intraGap / 2;
                      const curPath = topRoundedBarPath(curX, baseY - hCur, bw, hCur, 5);
                      const cmpPath = hasCompare ? topRoundedBarPath(cmpX, baseY - hCmp, bw, hCmp, 5) : null;

                      return (
                        <g
                          key={d.date}
                          className="transition-opacity duration-[250ms]"
                          style={{ opacity: hoverIdx !== null && !isActive ? 0.42 : 1 }}
                        >
                          {curPath && (
                            <path
                              d={curPath}
                              fill={isActive ? activeSingleStyle.hover : activeSingleStyle.color}
                              className="transition-colors duration-[250ms]"
                            />
                          )}
                          {cmpPath && (
                            <path
                              d={cmpPath}
                              fill={isActive ? COMPARE_BAR_HOVER : COMPARE_BAR_COLOR}
                              className="transition-colors duration-[250ms]"
                            />
                          )}
                        </g>
                      );
                    })}
                  </>
                )}

                {chartType === 'area' && metric === 'all' && (
                  <>
                    <path d={buildAreaPath('completed')} fill="url(#txAreaCompleted)" />
                    <path d={buildAreaPath('inProcess')} fill="url(#txAreaInProcess)" />
                    <path d={buildAreaPath('cancelled')} fill="url(#txAreaCancelled)" />
                    <polyline fill="none" stroke="#10B981" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" points={buildPolyline('completed')} />
                    <polyline fill="none" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={buildPolyline('inProcess')} />
                    <polyline fill="none" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={buildPolyline('cancelled')} />
                    {hasCompare && (
                      <polyline fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="5 4" points={buildPolyline('compareTotal')} />
                    )}
                    {trend.length <= 31 &&
                      trend.map((d, i) => {
                        const x = trend.length === 1 ? PAD.left + plotW / 2 : PAD.left + (i / (trend.length - 1)) * plotW;
                        const isActive = hoverIdx === i;
                        return (
                          <g key={d.date}>
                            <circle cx={x} cy={getY(d.completed)} r={isActive ? 5 : 3.2} fill="#fff" stroke="#10B981" strokeWidth="2" />
                            <circle cx={x} cy={getY(d.inProcess)} r={isActive ? 4.5 : 2.6} fill="#fff" stroke="#3B82F6" strokeWidth="1.8" />
                            <circle cx={x} cy={getY(d.cancelled)} r={isActive ? 4.5 : 2.6} fill="#fff" stroke="#EF4444" strokeWidth="1.8" />
                          </g>
                        );
                      })}
                  </>
                )}

                {chartType === 'area' && metric !== 'all' && (
                  <>
                    <path
                      d={buildAreaPath(metric)}
                      fill={
                        metric === 'completed'
                          ? 'url(#txAreaCompleted)'
                          : metric === 'inProcess'
                          ? 'url(#txAreaInProcess)'
                          : 'url(#txAreaCancelled)'
                      }
                    />
                    <polyline
                      fill="none"
                      stroke={activeSingleStyle.color}
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={buildPolyline(metric)}
                    />
                    {hasCompare && (
                      <polyline
                        fill="none"
                        stroke="#94A3B8"
                        strokeWidth="2"
                        strokeDasharray="5 4"
                        points={buildPolyline(`compare${metric.charAt(0).toUpperCase()}${metric.slice(1)}`)}
                      />
                    )}
                    {trend.length <= 31 &&
                      trend.map((d, i) => {
                        const x = trend.length === 1 ? PAD.left + plotW / 2 : PAD.left + (i / (trend.length - 1)) * plotW;
                        const isActive = hoverIdx === i;
                        return (
                          <circle
                            key={d.date}
                            cx={x}
                            cy={getY(d[metric])}
                            r={isActive ? 5.5 : 3.4}
                            fill="#fff"
                            stroke={activeSingleStyle.color}
                            strokeWidth="2.2"
                          />
                        );
                      })}
                  </>
                )}
              </g>

              {/* Vertical Crosshair on hover */}
              {hoverIdx !== null && trend[hoverIdx] && (
                <line
                  x1={
                    chartType === 'bar'
                      ? PAD.left + (hoverIdx + 0.5) * xStep
                      : trend.length === 1
                      ? PAD.left + plotW / 2
                      : PAD.left + (hoverIdx / (trend.length - 1)) * plotW
                  }
                  y1={PAD.top}
                  x2={
                    chartType === 'bar'
                      ? PAD.left + (hoverIdx + 0.5) * xStep
                      : trend.length === 1
                      ? PAD.left + plotW / 2
                      : PAD.left + (hoverIdx / (trend.length - 1)) * plotW
                  }
                  y2={PAD.top + plotH}
                  stroke="#94A3B8"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              )}

              {/* X Axis Labels */}
              {trend.map((d, i) => {
                if (i % labelStride !== 0 && i !== trend.length - 1) return null;
                const x =
                  chartType === 'bar'
                    ? PAD.left + (i + 0.5) * xStep
                    : trend.length === 1
                    ? PAD.left + plotW / 2
                    : PAD.left + (i / (trend.length - 1)) * plotW;
                return (
                  <text
                    key={`${d.date}-${i}`}
                    x={x}
                    y={H - 10}
                    textAnchor="middle"
                    className="fill-slate-400 dark:fill-slate-500 text-[10.5px] font-medium tabular-nums"
                  >
                    {d.label}
                  </text>
                );
              })}

              {/* Hover Hitboxes */}
              {trend.map((d, i) => (
                <rect
                  key={`hit-${d.date}`}
                  x={PAD.left + i * xStep}
                  y={PAD.top}
                  width={Math.max(10, xStep)}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              ))}
            </svg>

            {/* Floating Tooltip (150ms) */}
            {hoveredItem && (
              <div
                className="pointer-events-none absolute top-2 z-20 min-w-[185px] -translate-x-1/2 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-3 shadow-xl backdrop-blur-xs transition-all duration-150"
                style={{ left: `${Math.min(84, Math.max(16, hoveredXFrac * 100))}%` }}
              >
                <p className="text-[11px] font-bold text-slate-900 dark:text-white">{hoveredItem.date}</p>
                <div className="mt-1.5 space-y-1 text-[11px] tabular-nums">
                  {metric === 'all' ? (
                    <>
                      <div className="flex items-center justify-between gap-4 font-semibold text-slate-800 dark:text-slate-100">
                        <span>Total</span>
                        <span>{fmtNum(hoveredItem.total)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-[#059669]">
                        <span>• Berhasil</span>
                        <span className="font-semibold">{fmtNum(hoveredItem.completed)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-amber-600 dark:text-amber-400">
                        <span>• Dalam Proses</span>
                        <span className="font-semibold">{fmtNum(hoveredItem.inProcess)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-[#DC2626]">
                        <span>• Dibatalkan</span>
                        <span className="font-semibold">{fmtNum(hoveredItem.cancelled)}</span>
                      </div>
                      {hasCompare && hoveredItem.compareTotal !== null && (
                        <div className="mt-1 border-t border-slate-100 dark:border-slate-800 pt-1 flex items-center justify-between gap-4 text-[#2563EB]">
                          <span>Pembanding</span>
                          <span className="font-semibold">{fmtNum(hoveredItem.compareTotal)}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-4 font-semibold text-slate-800 dark:text-slate-100">
                        <span>{activeSingleStyle.label}</span>
                        <span>{fmtNum(hoveredItem[metric])}</span>
                      </div>
                      {hasCompare && (
                        <div className="flex items-center justify-between gap-4 text-[#2563EB]">
                          <span>Pembanding</span>
                          <span className="font-semibold">
                            {fmtNum(hoveredItem[`compare${metric.charAt(0).toUpperCase()}${metric.slice(1)}`])}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
});

/* ============================================================================
 * 4 & 5. PREMIUM GRADIENT DONUT CHART (STATUS PESANAN & STATUS PEMBAYARAN)
 * ============================================================================ */
const PremiumDonutPanel = memo(function PremiumDonutPanel({
  title,
  subtitle,
  items = [],
  centerLabel,
  centerValue,
  paletteMap,
  idPrefix,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const total = useMemo(() => items.reduce((acc, it) => acc + Number(it.count || 0), 0), [items]);
  const revealPct = useSynchronizedReveal(2000, total > 0);

  const size = 196;
  const stroke = 26;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;

  const segments = useMemo(() => {
    if (total <= 0) return [];
    let offset = 0;
    return items
      .filter((it) => Number(it.count || 0) > 0)
      .map((it, idx) => {
        const val = Number(it.count || 0);
        const len = (val / total) * circ;
        const meta = paletteMap[it.status] || {};
        const seg = {
          ...it,
          idx,
          len,
          offset,
          gradFrom: meta.gradFrom || it.color || '#059669',
          gradTo: meta.gradTo || it.color || '#34D399',
          dotColor: meta.color || it.color || '#059669',
        };
        offset += len;
        return seg;
      });
  }, [items, total, circ, paletteMap]);

  const activeSeg = hoverIdx !== null ? segments.find((s) => s.idx === hoverIdx) : null;

  return (
    <section className={PANEL_HOVER}>
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>

      <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row sm:items-center">
        {/* Donut SVG */}
        <div className="relative flex shrink-0 items-center justify-center">
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 overflow-visible">
            <defs>
              {segments.map((s) => (
                <linearGradient key={s.status} id={`${idPrefix}-${s.status}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={s.gradFrom} />
                  <stop offset="100%" stopColor={s.gradTo} />
                </linearGradient>
              ))}
            </defs>

            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke="currentColor"
              className="text-slate-100 dark:text-slate-800"
              strokeWidth={stroke}
            />

            {segments.map((s) => {
              const isActive = hoverIdx === s.idx;
              const dimmed = hoverIdx !== null && !isActive;
              return (
                <circle
                  key={s.status}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={`url(#${idPrefix}-${s.status})`}
                  strokeWidth={isActive ? stroke + 4 : stroke}
                  strokeDasharray={`${(s.len * revealPct).toFixed(2)} ${circ.toFixed(2)}`}
                  strokeDashoffset={(-s.offset * revealPct).toFixed(2)}
                  strokeLinecap="butt"
                  className="transition-all duration-200"
                  style={{ opacity: dimmed ? 0.38 : 1 }}
                  onMouseEnter={() => setHoverIdx(s.idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              );
            })}
          </svg>

          {/* Center label */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {activeSeg ? activeSeg.label : centerLabel}
            </span>
            <span className="mt-0.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {activeSeg ? fmtNum(activeSeg.count) : centerValue}
            </span>
            {activeSeg && (
              <span className="text-[11px] font-bold tabular-nums text-[#059669] dark:text-emerald-400">
                {fmtPct(activeSeg.pct)}
              </span>
            )}
          </div>
        </div>

        {/* Breakdown Legend */}
        <div className="w-full flex-1 space-y-2.5">
          {items.map((it) => {
            const meta = paletteMap[it.status] || {};
            const seg = segments.find((s) => s.status === it.status);
            const isActive = seg && hoverIdx === seg.idx;
            return (
              <div
                key={it.status}
                onMouseEnter={() => seg && setHoverIdx(seg.idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 transition-all duration-150 ${
                  isActive
                    ? 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/80 shadow-xs'
                    : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/30'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full shadow-xs"
                    style={{
                      background: `linear-gradient(135deg, ${meta.gradFrom || it.color}, ${meta.gradTo || it.color})`,
                    }}
                  />
                  <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {it.label}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{fmtNum(it.count)}</span>
                  <span className="min-w-[44px] rounded-md bg-white dark:bg-slate-900 px-1.5 py-0.5 text-right text-[11px] font-semibold text-slate-500 dark:text-slate-400 ring-1 ring-slate-200/70 dark:ring-slate-700">
                    {fmtPct(it.pct)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});

/* ============================================================================
 * 6. ANALISIS PEMBATALAN TRANSAKSI
 * ============================================================================ */
const CancellationAnalysisPanel = memo(function CancellationAnalysisPanel({ analysis = {} }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const trend = analysis.trend || [];
  const reasons = analysis.reasons || [];
  const actors = analysis.actors || [];
  const maxTrend = Math.max(1, ...trend.map((t) => Number(t.count || 0)));
  const revealPct = useSynchronizedReveal(2000, trend.length > 0 || reasons.length > 0);

  const W = 520;
  const H = 165;
  const PAD = { top: 14, right: 12, bottom: 26, left: 32 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const xStep = trend.length > 0 ? plotW / trend.length : plotW;
  const labelStride = Math.max(1, Math.ceil(trend.length / 8));

  return (
    <section
      className="relative min-w-0 max-w-full overflow-hidden rounded-[18px] border border-rose-200/90 dark:border-rose-900/50 p-4 sm:p-6 shadow-xs bg-gradient-to-br from-rose-50/90 via-white to-red-50/70 dark:from-rose-950/35 dark:via-slate-900 dark:to-red-950/25"
    >
      <SoftCrimsonPanelTexture />

      <div className="relative z-10 space-y-5">
        {/* Header & 3 Aligned Summary Indicators */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EF4444] text-white shadow-xs">
              <AlertTriangle size={19} />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Analisis Pembatalan Transaksi</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pesanan dibatalkan tidak masuk pendapatan dan tidak dihitung sebagai kerugian atau refund
              </p>
            </div>
          </div>

          <div className="grid w-full sm:w-auto grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-rose-200/80 dark:border-rose-800/60 bg-white/90 dark:bg-slate-900/80 px-4 py-2.5">
              <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">Total Pembatalan</p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#EF4444] dark:text-rose-400">
                {fmtNum(analysis.totalCancelled)}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200/80 dark:border-rose-800/60 bg-white/90 dark:bg-slate-900/80 px-4 py-2.5">
              <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">Tingkat Pembatalan</p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#DC2626] dark:text-rose-400">
                {fmtPct(analysis.cancellationRatePct)}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200/80 dark:border-rose-800/60 bg-white/90 dark:bg-slate-900/80 px-4 py-2.5">
              <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                Potensi Penjualan Tidak Terealisasi
              </p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                {money(analysis.unrealizedRevenue ?? analysis.cancelledAmount ?? 0)}
              </p>
            </div>
          </div>
        </div>

        {/* Trend Bar Chart + Reasons Horizontal Bar Chart */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Vertical Bar Trend (Solid #EF4444, no gradient) */}
          <div className="rounded-2xl border border-rose-200/70 dark:border-rose-900/40 bg-white/90 dark:bg-slate-900/85 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">Tren Pembatalan</p>
              {hoverIdx !== null && trend[hoverIdx] && (
                <span className="rounded-md bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#DC2626] dark:text-rose-300 transition-opacity duration-150">
                  {trend[hoverIdx].label}: {fmtNum(trend[hoverIdx].count)} batal ({money(trend[hoverIdx].amount)})
                </span>
              )}
            </div>

            {trend.length === 0 ? (
              <div className="flex h-[165px] items-center justify-center text-xs text-slate-400">
                Tidak ada data tren pembatalan.
              </div>
            ) : (
              <svg viewBox={`0 0 ${W} ${H}`} className="h-[170px] w-full overflow-visible" onMouseLeave={() => setHoverIdx(null)}>
                <defs>
                  <clipPath id="txCancelTrendClip">
                    <rect x="0" y="0" width={W * revealPct} height={H} />
                  </clipPath>
                </defs>

                {[0, 0.5, 1].map((t, idx) => {
                  const y = PAD.top + plotH * (1 - t);
                  return (
                    <g key={idx}>
                      <line
                        x1={PAD.left}
                        y1={y}
                        x2={W - PAD.right}
                        y2={y}
                        stroke="currentColor"
                        className={idx === 0 ? 'text-slate-300 dark:text-slate-700' : 'text-rose-100/80 dark:text-slate-800'}
                        strokeWidth={idx === 0 ? 1 : 0.8}
                      />
                      <text x={PAD.left - 6} y={y + 3.5} textAnchor="end" className="fill-slate-400 text-[10px] tabular-nums">
                        {Math.round(maxTrend * t)}
                      </text>
                    </g>
                  );
                })}

                <g clipPath="url(#txCancelTrendClip)">
                  {trend.map((d, i) => {
                    const cnt = Number(d.count || 0);
                    const bw = Math.max(5, Math.min(22, xStep * 0.52));
                    const cx = PAD.left + (i + 0.5) * xStep;
                    const bh = cnt <= 0 ? 0 : (cnt / maxTrend) * plotH;
                    const isActive = hoverIdx === i;
                    const barPath = topRoundedBarPath(cx - bw / 2, PAD.top + plotH - bh, bw, bh, 4.5);
                    return (
                      <g
                        key={d.date}
                        className="transition-opacity duration-[250ms]"
                        style={{ opacity: hoverIdx !== null && !isActive ? 0.45 : 1 }}
                      >
                        {barPath && (
                          <path
                            d={barPath}
                            fill={isActive ? '#DC2626' : '#EF4444'}
                            className="transition-colors duration-[250ms]"
                          />
                        )}
                        <rect
                          x={PAD.left + i * xStep}
                          y={PAD.top}
                          width={Math.max(8, xStep)}
                          height={plotH}
                          fill="transparent"
                          onMouseEnter={() => setHoverIdx(i)}
                        />
                      </g>
                    );
                  })}
                </g>

                {trend.map((d, i) => {
                  if (i % labelStride !== 0 && i !== trend.length - 1) return null;
                  return (
                    <text
                      key={`${d.date}-lbl`}
                      x={PAD.left + (i + 0.5) * xStep}
                      y={H - 6}
                      textAnchor="middle"
                      className="fill-slate-400 text-[9.5px] tabular-nums"
                    >
                      {d.label}
                    </text>
                  );
                })}
              </svg>
            )}
          </div>

          {/* Horizontal Cancel Reasons Bar Chart (Solid #EF4444, no gradient) */}
          <div className="rounded-2xl border border-rose-200/70 dark:border-rose-900/40 bg-white/90 dark:bg-slate-900/85 p-4">
            <p className="mb-3 text-xs font-bold text-slate-800 dark:text-slate-100">Distribusi Alasan Pembatalan</p>
            {reasons.length === 0 ? (
              <div className="flex h-[165px] flex-col items-center justify-center gap-1.5 text-center text-xs text-slate-400">
                <Info size={16} className="text-slate-400" />
                <span>Belum ada pesanan dibatalkan pada filter ini.</span>
              </div>
            ) : (
              <div className="space-y-3">
                {reasons.map((r) => (
                  <div key={r.reason} className="space-y-1">
                    <div className="flex items-start justify-between gap-3 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 leading-snug">
                        {r.reason}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-[#EF4444] dark:text-rose-400">
                        {fmtNum(r.count)} ({fmtPct(r.pct)})
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-rose-100/80 dark:bg-rose-950/60">
                      <div
                        className="h-full rounded-full bg-[#EF4444] transition-all duration-700 ease-out"
                        style={{
                          width: `${r.count > 0 ? Math.max(3, Math.min(100, r.pct * revealPct)) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cancelling Party Segmented Horizontal Bar (Pelanggan #3B82F6, Kasir #F59E0B, Tidak Tercatat #94A3B8) */}
        <div className="rounded-2xl border border-rose-200/70 dark:border-rose-900/40 bg-white/90 dark:bg-slate-900/85 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">Pihak yang Membatalkan</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Distribusi pembatalan oleh Pelanggan vs Kasir (data historis tanpa atribut pihak ditampilkan sebagai Tidak Tercatat)
              </p>
            </div>
          </div>

          <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 flex">
            {Number(analysis.totalCancelled || 0) > 0 &&
              actors
                .filter((a) => Number(a.count || 0) > 0)
                .map((a) => (
                  <div
                    key={a.actor}
                    title={`${a.label}: ${fmtNum(a.count)} (${fmtPct(a.pct)})`}
                    className="h-full transition-all duration-700 ease-out"
                    style={{
                      width: `${Math.max(2, a.pct * revealPct)}%`,
                      backgroundColor: a.color,
                    }}
                  />
                ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
            {actors.map((a) => (
              <div key={a.actor} className="inline-flex items-center gap-2 rounded-lg border border-slate-200/70 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/50 px-3 py-1.5">
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: a.color }} />
                <span className="font-semibold text-slate-700 dark:text-slate-200">{a.label}:</span>
                <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                  {fmtNum(a.count)} ({fmtPct(a.pct)})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});

/* ============================================================================
 * 7 & 8. TABEL RIWAYAT TRANSAKSI & EXPANDABLE ROW DETAIL
 * ============================================================================ */
function StatusPill({ code, metaMap }) {
  const m = metaMap[code] || {
    label: code || '-',
    pillClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  const Icon =
    code === 'COMPLETED' || code === 'PAID'
      ? CheckCircle2
      : code === 'CANCELLED' || code === 'FAILED'
      ? XCircle
      : code === 'PENDING' || code === 'UNPAID'
      ? Wallet
      : Clock;

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${m.pillClass}`}>
      <Icon size={11} className="shrink-0" />
      <span>{m.label}</span>
    </span>
  );
}

const TransactionHistoryTable = memo(function TransactionHistoryTable({
  table = {},
  loading = false,
  error = '',
  tableControls = {},
}) {
  const [expandedId, setExpandedId] = useState(null);
  const rows = table.rows || [];
  const pagination = table.pagination || { page: 1, perPage: 15, total: 0, totalPages: 1 };

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const renderSortIcon = (key) => {
    if (tableControls.sortBy !== key) return <ArrowUpDown size={12} className="opacity-45" />;
    return tableControls.sortDir === 'asc' ? <ArrowUp size={12} className="text-[#059669]" /> : <ArrowDown size={12} className="text-[#059669]" />;
  };

  const columns = [
    { key: 'txId', label: 'Nomor Transaksi', sortable: true },
    { key: 'createdAt', label: 'Tanggal & Waktu WIB', sortable: true },
    { key: 'orderType', label: 'Jenis Pesanan', sortable: true },
    { key: 'tableNumber', label: 'Meja', sortable: true },
    { key: 'cashier', label: 'Kasir', sortable: true },
    { key: 'paymentMethod', label: 'Metode', sortable: true },
    { key: 'totalAmount', label: 'Total Nominal', sortable: true, align: 'right' },
    { key: 'orderStatus', label: 'Status Pesanan', sortable: true },
    { key: 'paymentStatus', label: 'Status Pembayaran', sortable: true },
    { key: '_expand', label: 'Detail', sortable: false, align: 'center' },
  ];

  return (
    <section className={PANEL_HOVER}>
      {/* Header & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Riwayat Transaksi</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Menampilkan {fmtNum(pagination.total)} hasil transaksi • Klik baris untuk melihat detail menu & timeline
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={tableControls.search || ''}
            onChange={(e) => tableControls.onSearchChange?.(e.target.value)}
            placeholder="Cari nomor transaksi, tiket, kasir..."
            className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 pl-8 pr-3 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#059669] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {/* Table Wrapper (Horizontal scroll strictly contained inside wrapper) */}
      <div className="mt-4 max-h-[600px] w-full max-w-full overflow-x-auto overflow-y-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
        <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-gradient-to-r from-[#ECFDF5] via-[#EFF6FF] to-[#ECFDF5] dark:from-slate-800 dark:via-slate-800/95 dark:to-slate-800 backdrop-blur-xs">
            <tr className="border-b border-slate-200 dark:border-slate-700">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-3.5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                  }`}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => tableControls.onSortChange?.(col.key)}
                      className={`inline-flex items-center gap-1 hover:text-[#059669] dark:hover:text-emerald-400 ${
                        col.align === 'right' ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{col.label}</span>
                      {renderSortIcon(col.key)}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {loading && rows.length === 0 ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx} className="h-[48px]">
                  <td colSpan={10} className="px-4 py-2">
                    <div className="h-5 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                  </td>
                </tr>
              ))
            ) : error ? (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    <AlertCircle size={15} />
                    <span>{error}</span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-xs text-slate-400">
                  Tidak ada transaksi yang cocok dengan filter atau kata kunci pencarian.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isOpen = expandedId === row.id;
                return (
                  <Fragment key={row.id}>
                    <tr
                      onClick={() => toggleExpand(row.id)}
                      className={`h-[48px] cursor-pointer transition-colors duration-150 ${
                        isOpen
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/25'
                          : 'even:bg-slate-50/45 dark:even:bg-slate-800/20 hover:bg-blue-50/45 dark:hover:bg-slate-800/55'
                      }`}
                    >
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div className="font-bold text-slate-900 dark:text-white tabular-nums">{row.txId}</div>
                        <div className="text-[10.5px] text-slate-400 tabular-nums">{row.orderId}</div>
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                        {row.createdAt}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                          {row.orderType === 'Dine In' ? (
                            <Utensils size={12} className="text-[#059669]" />
                          ) : (
                            <ShoppingBag size={12} className="text-[#2563EB]" />
                          )}
                          {row.orderType}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        {row.orderType === 'Dine In' && row.tableNumber !== '-' ? `Meja ${row.tableNumber}` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {row.cashier}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                          {row.paymentMethod === 'QRIS' ? (
                            <QrCode size={12} className="text-[#2563EB]" />
                          ) : (
                            <Banknote size={12} className="text-[#059669]" />
                          )}
                          {row.paymentMethod}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-right font-bold tabular-nums text-slate-900 dark:text-white">
                        {money(row.totalAmount)}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <StatusPill code={row.orderStatus} metaMap={ORDER_STATUS_META} />
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <StatusPill code={row.paymentStatus} metaMap={PAYMENT_STATUS_META} />
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-label="Expand Detail Transaksi"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpand(row.id);
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#059669] hover:text-[#059669]"
                        >
                          <ChevronDown
                            size={14}
                            className={`transition-transform duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              isOpen ? 'rotate-180 text-[#059669]' : ''
                            }`}
                          />
                        </button>
                      </td>
                    </tr>

                    {/* Expandable Row Detail (250ms smooth reveal) */}
                    <tr>
                      <td colSpan={10} className="p-0 border-0">
                        <div
                          className={`grid transition-[grid-template-rows,opacity] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                            isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                          }`}
                        >
                          <div className="overflow-hidden">
                            {isOpen && (
                              <div className="border-t border-emerald-200/70 dark:border-emerald-800/50 bg-slate-50/90 dark:bg-slate-800/50 p-4 sm:p-5">
                                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                                  {/* Metadata & Timeline */}
                                  <div className="lg:col-span-5 space-y-3">
                                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-2">
                                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                        Informasi Transaksi
                                      </p>
                                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                                        <span className="text-slate-500">Nomor Transaksi</span>
                                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">{row.txId}</span>
                                        <span className="text-slate-500">Nomor Tiket</span>
                                        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">{row.orderId}</span>
                                        <span className="text-slate-500">Waktu (WIB)</span>
                                        <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">{row.createdAt}</span>
                                        <span className="text-slate-500">Jenis / Meja</span>
                                        <span className="font-medium text-slate-800 dark:text-slate-200">
                                          {row.orderType}
                                          {row.orderType === 'Dine In' && row.tableNumber !== '-' ? ` (Meja ${row.tableNumber})` : ''}
                                        </span>
                                        <span className="text-slate-500">Kasir</span>
                                        <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                                          <User size={11} className="text-slate-400" /> {row.cashier}
                                        </span>
                                        <span className="text-slate-500">Metode Bayar</span>
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">{row.paymentMethod}</span>
                                      </div>

                                      {row.notes && (
                                        <div className="mt-2 rounded-lg bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                                          <span className="font-semibold">Catatan:</span> {row.notes}
                                        </div>
                                      )}

                                      {row.cancelReason && (
                                        <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 px-2.5 py-1.5 text-[11px] font-semibold text-[#B91C1C] dark:text-rose-300">
                                          <Ban size={12} />
                                          <span>Alasan Batal: {row.cancelReason}</span>
                                        </div>
                                      )}
                                    </div>

                                    {/* Real Stage Timeline */}
                                    {(row.timeline || []).length > 0 && (
                                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5">
                                        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                          Timeline Status Aktual (WIB)
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2">
                                          {row.timeline.map((step, idx) => (
                                            <div key={`${step.key}-${idx}`} className="flex items-center gap-2">
                                              <div
                                                className={`rounded-lg border px-2.5 py-1 text-[11px] ${
                                                  step.key === 'CANCELLED'
                                                    ? 'border-rose-200 bg-rose-50 text-[#B91C1C] dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                                                    : step.key === 'COMPLETED'
                                                    ? 'border-emerald-200 bg-emerald-50 text-[#047857] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                                }`}
                                              >
                                                <div className="font-bold">{step.label}</div>
                                                <div className="text-[10px] opacity-80 tabular-nums">{step.time}</div>
                                              </div>
                                              {idx < row.timeline.length - 1 && (
                                                <span className="text-slate-300 dark:text-slate-600">→</span>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  {/* Order Items & Financial Summary */}
                                  <div className="lg:col-span-7 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 flex flex-col justify-between">
                                    <div>
                                      <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                        Rincian Menu Dipesan (Harga Historis)
                                      </p>
                                      {(row.items || []).length === 0 ? (
                                        <p className="py-4 text-center text-xs text-slate-400">
                                          Detail item menu tidak tersedia.
                                        </p>
                                      ) : (
                                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                          {row.items.map((it, idx) => (
                                            <div key={idx} className="flex items-start justify-between gap-3 py-2 text-xs">
                                              <div className="min-w-0">
                                                <div className="font-semibold text-slate-800 dark:text-slate-100">
                                                  {it.name}
                                                </div>
                                                {(it.variants?.length > 0 || it.notes) && (
                                                  <div className="mt-0.5 text-[10.5px] text-slate-400">
                                                    {it.variants?.join(', ')}
                                                    {it.variants?.length > 0 && it.notes ? ' • ' : ''}
                                                    {it.notes}
                                                  </div>
                                                )}
                                              </div>
                                              <div className="shrink-0 text-right tabular-nums">
                                                <span className="text-slate-500">
                                                  {it.quantity} × {money(it.unitPrice)}
                                                </span>
                                                <span className="ml-3 font-bold text-slate-900 dark:text-white">
                                                  {money(it.subtotal)}
                                                </span>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    <div className="mt-3 border-t border-slate-200 dark:border-slate-700 pt-3 space-y-1 text-xs tabular-nums">
                                      <div className="flex justify-between text-slate-500">
                                        <span>Subtotal Transaksi</span>
                                        <span>{money(row.subtotal)}</span>
                                      </div>
                                      <div className="flex justify-between text-slate-500">
                                        <span>Diskon</span>
                                        <span>{money(row.discount ?? 0)}</span>
                                      </div>
                                      <div className="flex justify-between text-sm font-extrabold text-slate-900 dark:text-white pt-1">
                                        <span>Total Transaksi</span>
                                        <span>{money(row.totalAmount)}</span>
                                      </div>
                                      <div className="flex justify-between text-[11px] text-slate-500">
                                        <span>Nominal Pembayaran</span>
                                        <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                                          {row.paymentStatus === 'PAID' ? money(row.paidAmount ?? row.totalAmount) : 'Belum Dibayar'}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <span>Tampilkan</span>
          <select
            value={tableControls.perPage || pagination.perPage || 15}
            onChange={(e) => tableControls.onPerPageChange?.(Number(e.target.value))}
            className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-semibold"
          >
            {[10, 15, 25, 50].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <span className="tabular-nums">
            dari <strong>{fmtNum(pagination.total)}</strong> transaksi
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={(pagination.page || 1) <= 1}
            onClick={() => tableControls.onPageChange?.((pagination.page || 1) - 1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="px-2 font-semibold tabular-nums">
            Hal {pagination.page || 1} / {pagination.totalPages || 1}
          </span>
          <button
            type="button"
            disabled={(pagination.page || 1) >= (pagination.totalPages || 1)}
            onClick={() => tableControls.onPageChange?.((pagination.page || 1) + 1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </section>
  );
});

/* ============================================================================
 * MAIN EXPORTED VIEW
 * ============================================================================ */
export const AnalyticsTransactionsView = memo(function AnalyticsTransactionsView({
  data,
  hasCompare = false,
  loading = false,
  error = '',
  tableControls,
}) {
  const kpis = data?.kpis || {};
  const trend = useMemo(() => data?.trend || [], [data?.trend]);
  const orderDist = useMemo(() => data?.orderStatusDistribution || [], [data?.orderStatusDistribution]);
  const paymentDist = useMemo(() => data?.paymentStatusDistribution || [], [data?.paymentStatusDistribution]);
  const cancellation = data?.cancellationAnalysis || {};
  const table = data?.table || { rows: [], pagination: { page: 1, perPage: 15, total: 0, totalPages: 1 } };

  return (
    <div className="min-w-0 max-w-full space-y-4">
      <TransactionKpiSection kpis={kpis} trend={trend} hasCompare={hasCompare} />

      <TransactionTrendPanel trend={trend} hasCompare={hasCompare} />

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <PremiumDonutPanel
          idPrefix="orderStatus"
          title="Distribusi Status Pesanan"
          subtitle="Komposisi seluruh pesanan berdasarkan status operasional aktual"
          items={orderDist}
          centerLabel="Total Pesanan"
          centerValue={fmtNum(kpis.total)}
          paletteMap={ORDER_STATUS_META}
        />
        <PremiumDonutPanel
          idPrefix="paymentStatus"
          title="Distribusi Status Pembayaran"
          subtitle="Dimensi pembayaran independen (tidak mencampur status batal sebagai refund)"
          items={paymentDist}
          centerLabel="Tingkat Lunas"
          centerValue={fmtPct(kpis.paidPct)}
          paletteMap={PAYMENT_STATUS_META}
        />
      </div>

      <CancellationAnalysisPanel analysis={cancellation} />

      <TransactionHistoryTable
        table={table}
        loading={loading}
        error={error}
        tableControls={tableControls}
      />
    </div>
  );
});
