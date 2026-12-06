"use client";

import { memo, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Info,
  Layers,
  Receipt,
  Search,
  ShoppingBag,
  Tag,
  Target,
  TrendingDown,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import {
  useStandardMorph,
  useSynchronizedReveal,
} from '@/features/admin/reports/chart-animation';
import {
  AbstractWavesTexture,
  BlueprintGridTexture,
  CardShineOverlay,
  GeometricAbstractTexture,
  getCategoryStyle,
  KPI_CARD_HOVER,
  PANEL_HOVER,
  SilverDiagonalTexture,
  TopographicTexture,
} from '@/features/admin/reports/sales-visual-patterns';

import {
  fmtCompactRp,
  fmtNum,
  fmtPct,
} from '@/features/admin/reports/report-formatters';

/* ============================================================================
 * SPARKLINES FOR HERO KPI CARDS
 * ============================================================================ */
function HeroAreaSparkline({ values = [] }) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const pts = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(1, max - min);
  const w = 124;
  const h = 42;
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * w;
    const y = h - 5 - ((v - min) / span) * (h - 10);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const area = `0,${h} ${coords.join(' ')} ${w},${h}`;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="relative z-10 shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="heroEmeraldSpark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ECFDF5" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ECFDF5" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#heroEmeraldSpark)" />
      <polyline
        fill="none"
        stroke="#ECFDF5"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
    </svg>
  );
}

function HeroMiniBarChart({ values = [] }) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const bars = values.slice(-10);
  const max = Math.max(1, ...bars);
  const w = 124;
  const h = 42;
  const gap = 3;
  const bw = Math.max(5, (w - gap * (bars.length - 1)) / bars.length);

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="relative z-10 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="heroBlueMiniBar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EFF6FF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      {bars.map((v, i) => {
        const bh = v <= 0 ? 0 : Math.max(4, (v / max) * (h - 4));
        const x = i * (bw + gap);
        return <rect key={i} x={x} y={h - bh} width={bw} height={bh} rx="2" fill="url(#heroBlueMiniBar)" />;
      })}
    </svg>
  );
}

function DeltaBadge({ deltaPct, light = false }) {
  if (deltaPct === null || deltaPct === undefined) return null;
  const n = Number(deltaPct);
  const pos = n > 0;
  const neg = n < 0;
  if (light) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
        {pos ? <TrendingUp size={11} /> : neg ? <TrendingDown size={11} /> : null}
        {pos ? `+${fmtPct(n)}` : fmtPct(n)}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
        pos
          ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-emerald-400'
          : neg
            ? 'bg-red-50 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
      }`}
    >
      {pos ? <TrendingUp size={11} /> : neg ? <TrendingDown size={11} /> : null}
      {pos ? `+${fmtPct(n)}` : fmtPct(n)}
    </span>
  );
}

/* ============================================================================
 * ROW 3: PREMIUM AREA & BAR CHART — TREN PENJUALAN
 * ============================================================================ */
const SALES_METRICS = [
  { id: 'gross', label: 'Pendapatan Kotor', key: 'gross', compKey: 'compareGross', isCurrency: true },
  { id: 'net', label: 'Pendapatan Bersih', key: 'net', compKey: 'compareNet', isCurrency: true },
  { id: 'orders', label: 'Total Transaksi', key: 'orders', compKey: 'compareOrders', isCurrency: false, suffix: ' trx' },
  { id: 'productsSold', label: 'Produk Terjual', key: 'productsSold', compKey: 'compareProductsSold', isCurrency: false, suffix: ' pcs' },
];

const SalesTrendPanel = memo(function SalesTrendPanel({
  trend = [],
  hasCompare = false,
  loading = false,
}) {
  const [metricId, setMetricId] = useState('net');
  const [chartType, setChartType] = useState('area');
  const [hoverIdx, setHoverIdx] = useState(null);
  const reveal = useSynchronizedReveal(2000, !loading && trend.length > 0);
  const morph = useStandardMorph([metricId, chartType, trend]);

  const metric = SALES_METRICS.find((m) => m.id === metricId) || SALES_METRICS[1];
  const W = 860;
  const H = 250;
  const PAD = { top: 20, right: 18, bottom: 32, left: 60 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const { maxVal, points, barWidth } = useMemo(() => {
    const vals = trend.map((t) => Number(t[metric.key] ?? 0));
    const cmpVals = hasCompare ? trend.map((t) => Number(t[metric.compKey] ?? 0)) : [];
    const max = Math.max(1, ...vals, ...cmpVals) * 1.12;
    const pts = trend.map((t, i) => {
      const v = Number(t[metric.key] ?? 0);
      const cv = hasCompare ? Number(t[metric.compKey] ?? 0) : null;
      const x =
        trend.length === 1
          ? PAD.left + plotW / 2
          : PAD.left + (i / (trend.length - 1)) * plotW;
      const y = PAD.top + plotH - (v / max) * plotH;
      const cy = cv !== null ? PAD.top + plotH - (cv / max) * plotH : null;
      return { ...t, v, cv, x, y, cy };
    });
    const bw = Math.max(8, Math.min(30, (plotW / Math.max(1, trend.length)) * (hasCompare ? 0.34 : 0.54)));
    return { maxVal: max, points: pts, barWidth: bw };
  }, [trend, metric, hasCompare, plotW, plotH, PAD.left, PAD.top]);

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L${points[points.length - 1].x.toFixed(1)},${(PAD.top + plotH).toFixed(1)} L${points[0].x.toFixed(1)},${(PAD.top + plotH).toFixed(1)} Z`
      : '';
  const compPath = hasCompare
    ? points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${(p.cy ?? p.y).toFixed(1)}`).join(' ')
    : '';

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;
  const formatVal = (val) => (metric.isCurrency ? money(val) : `${fmtNum(val)}${metric.suffix || ''}`);

  return (
    <section className={PANEL_HOVER} aria-label="Tren Penjualan">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Tren Penjualan</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Visualisasi {metric.label.toLowerCase()} sesuai periode &amp; filter aktif
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-1">
            {SALES_METRICS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetricId(m.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all duration-200 ${
                  metricId === m.id
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-1">
            {[
              { id: 'area', label: 'Area' },
              { id: 'bar', label: 'Bar' },
            ].map((ct) => (
              <button
                key={ct.id}
                type="button"
                onClick={() => setChartType(ct.id)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all duration-200 ${
                  chartType === ct.id
                    ? 'bg-[#047857] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                }`}
              >
                {ct.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-2 flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" /> Periode Aktual
        </span>
        {hasCompare && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Periode Pembanding
          </span>
        )}
      </div>

      {loading ? (
        <div className="h-[250px] w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
      ) : points.length === 0 ? (
        <div className="flex h-[250px] items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
          Tidak terdapat data penjualan pada periode ini.
        </div>
      ) : (
        <div className="relative w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-[250px] w-full min-w-[560px] select-none"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="salesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#059669" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="salesBarEmerald" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6EE7B7" />
                <stop offset="45%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
              <linearGradient id="salesBarBlue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#93C5FD" />
                <stop offset="50%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E40AF" />
              </linearGradient>
              <filter id="salesLineShadow" x="-5%" y="-10%" width="110%" height="130%">
                <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#059669" floodOpacity="0.28" />
              </filter>
              <clipPath id="salesRevealClip">
                <rect x={PAD.left} y={0} width={plotW * reveal + 16} height={H} />
              </clipPath>
            </defs>

            {/* Thin dashed gridlines + Y-axis */}
            {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
              const gy = PAD.top + plotH * (1 - t);
              const val = maxVal * t;
              return (
                <g key={i}>
                  <line
                    x1={PAD.left}
                    y1={gy}
                    x2={W - PAD.right}
                    y2={gy}
                    stroke="#CBD5E1"
                    className="dark:stroke-slate-700"
                    strokeWidth="1"
                    strokeDasharray={i === 0 ? undefined : '4 4'}
                  />
                  <text x={PAD.left - 8} y={gy + 4} textAnchor="end" fontSize="10.5" fill="#64748B">
                    {metric.isCurrency ? fmtCompactRp(val) : fmtNum(val)}
                  </text>
                </g>
              );
            })}

            {/* Vertical Crosshair on Hover */}
            {hovered && (
              <line
                x1={chartType === 'bar' ? PAD.left + (hoverIdx + 0.5) * (plotW / Math.max(1, points.length)) : hovered.x}
                y1={PAD.top}
                x2={chartType === 'bar' ? PAD.left + (hoverIdx + 0.5) * (plotW / Math.max(1, points.length)) : hovered.x}
                y2={PAD.top + plotH}
                stroke="#059669"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                strokeOpacity="0.7"
              />
            )}

            <g clipPath="url(#salesRevealClip)" style={{ opacity: morph ? 0.85 : 1, transition: 'opacity 300ms ease' }}>
              {chartType === 'area' ? (
                <>
                  <path d={areaPath} fill="url(#salesAreaGrad)" />
                  {hasCompare && compPath && (
                    <path d={compPath} fill="none" stroke="#2563EB" strokeWidth="2" strokeDasharray="5 4" />
                  )}
                  <path d={linePath} fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" filter="url(#salesLineShadow)" />
                  {points.length <= 35 &&
                    points.map((p, i) => (
                      <circle
                        key={i}
                        cx={p.x}
                        cy={p.y}
                        r={hoverIdx === i ? 5.5 : 3.5}
                        fill="#FFFFFF"
                        stroke="#059669"
                        strokeWidth={hoverIdx === i ? 2.8 : 2}
                        style={{ transition: 'r 150ms ease' }}
                      />
                    ))}
                </>
              ) : (
                points.map((p, i) => {
                  const slotW = plotW / Math.max(1, points.length);
                  const cx = PAD.left + i * slotW + slotW / 2;
                  const hAct = p.v <= 0 ? 0 : Math.max(2, PAD.top + plotH - p.y);
                  const yAct = PAD.top + plotH - hAct;
                  const hCmp = hasCompare && p.cv !== null && p.cv > 0 ? Math.max(2, PAD.top + plotH - p.cy) : 0;
                  const yCmp = PAD.top + plotH - hCmp;
                  const dim = hoverIdx !== null && hoverIdx !== i ? 0.45 : 1;
                  return (
                    <g key={i} style={{ opacity: dim, transition: 'opacity 150ms ease' }}>
                      {hasCompare ? (
                        <>
                          <rect x={cx - barWidth - 1} y={yAct} width={barWidth} height={hAct} rx="4" fill="url(#salesBarEmerald)" />
                          <rect x={cx + 1} y={yCmp} width={barWidth} height={hCmp} rx="4" fill="url(#salesBarBlue)" />
                        </>
                      ) : (
                        <>
                          <rect x={cx - barWidth / 2} y={yAct} width={barWidth} height={hAct} rx="4" fill="url(#salesBarEmerald)" />
                          {hAct > 6 && (
                            <rect
                              x={cx - barWidth / 2 + 1.5}
                              y={yAct + 1.5}
                              width={Math.max(1, barWidth - 3)}
                              height={2.5}
                              rx="1"
                              fill="#FFFFFF"
                              fillOpacity="0.35"
                            />
                          )}
                        </>
                      )}
                    </g>
                  );
                })
              )}
            </g>

            {/* X-Axis Labels + Hover Hit Targets */}
            {points.map((p, i) => {
              const step = Math.max(1, Math.ceil(points.length / 8));
              const slotW = plotW / Math.max(1, points.length);
              const hitX = chartType === 'bar' ? PAD.left + i * slotW : p.x - slotW / 2;
              return (
                <g key={i}>
                  {(i % step === 0 || i === points.length - 1) && (
                    <text
                      x={chartType === 'bar' ? PAD.left + i * slotW + slotW / 2 : p.x}
                      y={H - 8}
                      textAnchor="middle"
                      fontSize="10.5"
                      fill="#64748B"
                    >
                      {p.label || p.date}
                    </text>
                  )}
                  <rect
                    x={Math.max(PAD.left, hitX)}
                    y={PAD.top}
                    width={Math.max(10, slotW)}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHoverIdx(i)}
                  />
                </g>
              );
            })}
          </svg>

          {hovered && (
            <div className="pointer-events-none absolute right-4 top-2 z-20 rounded-xl border border-slate-700/80 bg-slate-900/95 px-3.5 py-2.5 text-xs text-white shadow-xl backdrop-blur-xs transition-all duration-150">
              <div className="font-bold text-[#FFC400]">{hovered.date || hovered.label}</div>
              <div className="mt-1 flex items-center justify-between gap-4">
                <span className="text-emerald-300">Aktual:</span>
                <span className="font-bold">{formatVal(hovered.v)}</span>
              </div>
              {hasCompare && hovered.cv !== null && (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-blue-300">Pembanding:</span>
                    <span className="font-semibold">{formatVal(hovered.cv)}</span>
                  </div>
                  {hovered.deltaPct !== null && hovered.deltaPct !== undefined && (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-300">Perubahan:</span>
                      <span className={hovered.deltaPct >= 0 ? 'font-bold text-emerald-400' : 'font-bold text-red-400'}>
                        {hovered.deltaPct > 0 ? `+${fmtPct(hovered.deltaPct)}` : fmtPct(hovered.deltaPct)}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
});

/* ============================================================================
 * ROW 4 RIGHT: PREMIUM TARGET GAUGE (180° GRADIENT ARC + TICKS + ENDPOINT DOT)
 * ============================================================================ */
function TargetGaugeCard({ target = {}, loading = false }) {
  const configured = Boolean(target?.configured);
  const actualPct = Number(target?.achievementPct ?? 0);
  const visualPct = Math.max(0, Math.min(100, actualPct));
  const r = 74;
  const cx = 110;
  const cy = 98;
  const arcLen = Math.PI * r;
  const dashOffset = arcLen * (1 - visualPct / 100);

  // Endpoint dot coordinates on semicircle (PI -> 0)
  const theta = Math.PI * (1 - visualPct / 100);
  const dotX = cx + r * Math.cos(theta);
  const dotY = cy - r * Math.sin(theta);

  const tier = actualPct >= 100 ? 'emerald' : actualPct >= 75 ? 'amber' : 'red';
  const gradId = tier === 'emerald' ? 'gaugeEmerald' : tier === 'amber' ? 'gaugeAmber' : 'gaugeRed';
  const dotStroke = tier === 'emerald' ? '#047857' : tier === 'amber' ? '#B45309' : '#B91C1C';

  const statusColor =
    tier === 'emerald'
      ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
      : tier === 'amber'
        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
        : 'bg-red-50 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400 border-red-200 dark:border-red-800';

  return (
    <section className={PANEL_HOVER} aria-label="Analisis Pencapaian Target">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Pencapaian Target</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mengikuti konfigurasi target harian Dashboard
          </p>
        </div>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#059669] to-[#047857] text-white shadow-xs transition-colors duration-150">
          <Target size={16} />
        </span>
      </div>

      {loading ? (
        <div className="h-[220px] animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
      ) : !configured ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center">
          <AlertCircle size={28} className="mb-2 text-slate-400" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {target?.status || 'Target Belum Ditetapkan'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {target?.note || 'Atur target penjualan harian pada halaman Dashboard untuk melihat analisis pencapaian.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div className="flex flex-col items-center">
            <svg width="220" height="114" viewBox="0 0 220 114" className="overflow-visible">
              <defs>
                <linearGradient id="gaugeEmerald" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#047857" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>
                <linearGradient id="gaugeAmber" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#B45309" />
                  <stop offset="100%" stopColor="#FBBF24" />
                </linearGradient>
                <linearGradient id="gaugeRed" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#B91C1C" />
                  <stop offset="100%" stopColor="#F87171" />
                </linearGradient>
              </defs>

              {/* Scale Tick Marks */}
              {[0, 25, 50, 75, 100].map((pct) => {
                const a = Math.PI * (1 - pct / 100);
                const x1 = cx + (r + 12) * Math.cos(a);
                const y1 = cy - (r + 12) * Math.sin(a);
                const x2 = cx + (r + 17) * Math.cos(a);
                const y2 = cy - (r + 17) * Math.sin(a);
                return <line key={pct} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />;
              })}

              {/* Track */}
              <path
                d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                fill="none"
                stroke="#E2E8F0"
                className="dark:stroke-slate-800"
                strokeWidth="16"
                strokeLinecap="round"
              />
              {/* Progress Gradient Arc */}
              <path
                d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={arcLen}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 600ms ease' }}
              />
              {/* Circular Endpoint Indicator */}
              {visualPct > 0 && (
                <circle cx={dotX} cy={dotY} r="6.5" fill="#FFFFFF" stroke={dotStroke} strokeWidth="3" />
              )}

              <text x={cx} y={cy - 18} textAnchor="middle" fontSize="24" fontWeight="800" className="fill-slate-900 dark:fill-white">
                {fmtPct(actualPct)}
              </text>
              <text x={cx} y={cy - 2} textAnchor="middle" fontSize="10" className="fill-slate-500 dark:fill-slate-400">
                Pencapaian Target
              </text>
            </svg>
            <span className={`mt-1 inline-flex rounded-full border px-3 py-0.5 text-xs font-bold ${statusColor}`}>
              {target.status}
            </span>
          </div>

          <div className="space-y-1.5 rounded-xl border border-slate-200/70 dark:border-slate-700/70 bg-slate-50/80 dark:bg-slate-800/60 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Target Penjualan</span>
              <span className="font-bold text-slate-900 dark:text-white">{money(target.periodTarget)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Pendapatan Bersih Aktual</span>
              <span className="font-bold text-[#059669] dark:text-emerald-400">{money(target.actualNet)}</span>
            </div>
            {target.surplus > 0 ? (
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Kelebihan Target</span>
                <span className="font-bold text-[#047857] dark:text-emerald-400">+{money(target.surplus)}</span>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Kekurangan Target</span>
                <span className="font-bold text-[#DC2626] dark:text-red-400">-{money(target.shortfall)}</span>
              </div>
            )}
          </div>

          {target.note && (
            <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 text-[11px] leading-snug text-amber-700 dark:text-amber-300">
              <Info size={13} className="mt-0.5 shrink-0" />
              <span>{target.note}</span>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/* ============================================================================
 * ROW 6: PROFESSIONAL SVG VERTICAL BAR CHARTS (PER JAM & PER HARI)
 * ============================================================================ */
function VerticalSalesBarChart({
  items = [],
  labelKey = 'hour',
  valueKey = 'revenue',
  peakKey = '',
  palette = 'emerald',
  hoverIdx,
  onHover,
  tooltipContent,
}) {
  const W = 480;
  const H = 205;
  const PAD = { top: 18, right: 10, bottom: 26, left: 50 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const maxVal = Math.max(1, ...items.map((x) => Number(x[valueKey] ?? 0))) * 1.12;
  const slotW = plotW / Math.max(1, items.length);
  const bw = Math.max(10, Math.min(34, slotW * 0.62));

  const gradNorm = palette === 'emerald' ? 'vBarEmerald' : 'vBarBlue';
  const gradPeak = palette === 'emerald' ? 'vBarEmeraldPeak' : 'vBarBluePeak';

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[205px] w-full select-none" onMouseLeave={() => onHover(null)}>
        <defs>
          <linearGradient id="vBarEmerald" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6EE7B7" />
            <stop offset="50%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>
          <linearGradient id="vBarEmeraldPeak" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#064E3B" />
          </linearGradient>
          <linearGradient id="vBarBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="50%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
          <linearGradient id="vBarBluePeak" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
        </defs>

        {/* Dashed horizontal gridlines starting from 0 baseline */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
          const gy = PAD.top + plotH * (1 - t);
          return (
            <g key={i}>
              <line
                x1={PAD.left}
                y1={gy}
                x2={W - PAD.right}
                y2={gy}
                stroke="#CBD5E1"
                className="dark:stroke-slate-700"
                strokeWidth="1"
                strokeDasharray={i === 0 ? undefined : '4 4'}
              />
              <text x={PAD.left - 6} y={gy + 3.5} textAnchor="end" fontSize="9.5" fill="#64748B">
                {fmtCompactRp(maxVal * t)}
              </text>
            </g>
          );
        })}

        {items.map((item, i) => {
          const val = Number(item[valueKey] ?? 0);
          const inPeriod = item.inPeriod !== false;
          // Zero value -> strictly 0 height (no misleading minimum bar height)
          const bh = !inPeriod || val <= 0 ? 0 : Math.max(2, (val / maxVal) * plotH);
          const x = PAD.left + i * slotW + (slotW - bw) / 2;
          const y = PAD.top + plotH - bh;
          const isPeak = peakKey && item[labelKey] === peakKey && val > 0;
          const dim = hoverIdx !== null && hoverIdx !== i ? 0.5 : 1;

          return (
            <g key={i} onMouseEnter={() => onHover(i)} style={{ opacity: dim, transition: 'opacity 150ms ease' }}>
              {bh > 0 && (
                <rect x={x} y={y} width={bw} height={bh} rx="4" fill={`url(#${isPeak ? gradPeak : gradNorm})`} />
              )}
              {!inPeriod && (
                <line
                  x1={x}
                  y1={PAD.top + plotH - 1}
                  x2={x + bw}
                  y2={PAD.top + plotH - 1}
                  stroke="#94A3B8"
                  strokeWidth="2"
                  strokeDasharray="3 2"
                />
              )}
              <text
                x={x + bw / 2}
                y={H - 8}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight={isPeak ? '700' : '500'}
                fill={isPeak ? (palette === 'emerald' ? '#047857' : '#1D4ED8') : '#64748B'}
              >
                {String(item[labelKey]).slice(0, 5)}
              </text>
              <rect x={PAD.left + i * slotW} y={PAD.top} width={slotW} height={plotH} fill="transparent" />
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && items[hoverIdx] && (
        <div className="pointer-events-none absolute right-2 top-0 z-20 rounded-xl border border-slate-700/80 bg-slate-900/95 px-3 py-1.5 text-[11px] text-white shadow-xl transition-all duration-150">
          {tooltipContent(items[hoverIdx])}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MAIN SALES VIEW COMPONENT
 * ============================================================================ */
export function AnalyticsSalesView({
  data,
  hasCompare = false,
  loading = false,
  error = '',
  tableControls,
}) {
  const [expandedKeys, setExpandedKeys] = useState(() => new Set());
  const [catHover, setCatHover] = useState(null);
  const [otHover, setOtHover] = useState(null);
  const [hourHover, setHourHover] = useState(null);
  const [dayHover, setDayHover] = useState(null);

  const k = data?.kpis || {};
  const trend = useMemo(() => (Array.isArray(data?.trend) ? data.trend : []), [data?.trend]);
  const byCategory = Array.isArray(data?.byCategory) ? data.byCategory : [];
  const targetPerf = data?.targetPerformance || {};
  const byOrderType = Array.isArray(data?.byOrderType) ? data.byOrderType : [];
  const byHour = Array.isArray(data?.byHour) ? data.byHour : [];
  const hourSummary = data?.hourSummary || {};
  const byDay = Array.isArray(data?.byDay) ? data.byDay : [];
  const daySummary = data?.daySummary || {};
  const transactions = useMemo(
    () => (Array.isArray(data?.transactions) ? data.transactions : []),
    [data?.transactions]
  );
  const tableData = data?.table || { rows: [], pagination: { page: 1, perPage: 15, total: 0, totalPages: 1 }, grandTotal: {} };

  const grossSpark = useMemo(() => trend.map((t) => Number(t.gross ?? 0)), [trend]);
  const netSpark = useMemo(() => trend.map((t) => Number(t.net ?? 0)), [trend]);
  const txByBucket = useMemo(() => {
    const map = new Map();
    transactions.forEach((tx) => {
      const list = map.get(tx.bucketKey) || [];
      list.push(tx);
      map.set(tx.bucketKey, list);
    });
    return map;
  }, [transactions]);

  const toggleExpand = (key) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (!data && !loading && error) {
    return (
      <div className={PANEL_HOVER}>
        <p className="text-xs font-medium text-[#DC2626] dark:text-red-400">{error}</p>
      </div>
    );
  }

  const maxCatRev = Math.max(1, ...byCategory.map((c) => Number(c.revenue ?? 0)));
  const dineObj = byOrderType.find((o) => o.label === 'Dine In') || { revenue: 0, orders: 0, pct: 0, aov: 0 };
  const takeObj = byOrderType.find((o) => o.label === 'Takeaway') || { revenue: 0, orders: 0, pct: 0, aov: 0 };

  return (
    <div className="space-y-4">
      {/* BARIS 1: 2 KARTU UTAMA BESAR */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Pendapatan Kotor */}
        <div
          className={`${KPI_CARD_HOVER} flex items-center justify-between gap-4 border border-emerald-500/30 p-[20px] text-white shadow-md hover:border-emerald-300/60 hover:shadow-xl hover:shadow-emerald-900/20`}
          style={{
            backgroundImage:
              'radial-gradient(circle at 92% 12%, rgba(167,243,208,0.22), transparent 55%), linear-gradient(135deg, #043C31 0%, #047857 52%, #10B981 100%)',
          }}
        >
          <TopographicTexture />
          <CardShineOverlay />
          <div className="relative z-10 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-100">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 transition-colors duration-150">
                <DollarSign size={15} />
              </span>
              <span>Pendapatan Kotor</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {loading ? '...' : money(k.grossSales?.value ?? 0)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-emerald-100/95">
              {hasCompare && <DeltaBadge deltaPct={k.grossSales?.deltaPct} light />}
              <span>
                {hasCompare && k.grossSales?.prev !== null && k.grossSales?.prev !== undefined
                  ? `vs ${money(k.grossSales.prev)}`
                  : 'Total penjualan berhasil sebelum diskon'}
              </span>
            </div>
          </div>
          <HeroAreaSparkline values={grossSpark} />
        </div>

        {/* Pendapatan Bersih */}
        <div
          className={`${KPI_CARD_HOVER} flex items-center justify-between gap-4 border border-blue-400/30 p-[20px] text-white shadow-md hover:border-blue-300/60 hover:shadow-xl hover:shadow-blue-950/25`}
          style={{
            backgroundImage:
              'radial-gradient(circle at 88% 14%, rgba(147,197,253,0.25), transparent 55%), linear-gradient(135deg, #172554 0%, #1D4ED8 54%, #3B82F6 100%)',
          }}
        >
          <BlueprintGridTexture />
          <CardShineOverlay />
          <div className="relative z-10 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-100">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 transition-colors duration-150">
                <TrendingUp size={15} />
              </span>
              <span>Pendapatan Bersih</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {loading ? '...' : money(k.netSales?.value ?? 0)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-blue-100/95">
              {hasCompare && <DeltaBadge deltaPct={k.netSales?.deltaPct} light />}
              <span>
                {hasCompare && k.netSales?.prev !== null && k.netSales?.prev !== undefined
                  ? `vs ${money(k.netSales.prev)}`
                  : 'Pendapatan kotor dikurangi diskon'}
              </span>
            </div>
          </div>
          <HeroMiniBarChart values={netSpark} />
        </div>
      </div>

      {/* BARIS 2: 3 KARTU PENDUKUNG (REDESIGNED WITH TEXTURE + GRADIENT + ICON BADGE) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Total Transaksi */}
        <div
          className={`${KPI_CARD_HOVER} flex h-full flex-col justify-between border border-blue-200/80 dark:border-blue-800/60 bg-gradient-to-br from-[#EFF6FF] via-white to-[#DBEAFE]/70 dark:from-blue-950/50 dark:via-slate-900 dark:to-blue-900/30 p-[20px] shadow-sm hover:border-blue-400/70 hover:shadow-lg`}
        >
          <GeometricAbstractTexture />
          <CardShineOverlay />
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold text-blue-900/80 dark:text-blue-200">Total Transaksi</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white shadow-xs transition-colors duration-150">
              <Receipt size={16} />
            </span>
          </div>
          <div className="relative z-10 mt-2.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {loading ? '...' : fmtNum(k.orders?.value ?? 0)}
            </span>
            {hasCompare && <DeltaBadge deltaPct={k.orders?.deltaPct} />}
          </div>
          <span className="relative z-10 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Transaksi lunas (tidak dibatalkan)
          </span>
        </div>

        {/* Rata-rata Transaksi */}
        <div
          className={`${KPI_CARD_HOVER} flex h-full flex-col justify-between border border-emerald-200/80 dark:border-emerald-800/60 bg-gradient-to-br from-[#ECFDF5] via-white to-[#D1FAE5]/70 dark:from-emerald-950/50 dark:via-slate-900 dark:to-emerald-900/30 p-[20px] shadow-sm hover:border-emerald-400/70 hover:shadow-lg`}
        >
          <AbstractWavesTexture />
          <CardShineOverlay />
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900/80 dark:text-emerald-200">Rata-rata Transaksi</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#059669] to-[#047857] text-white shadow-xs transition-colors duration-150">
              <Wallet size={16} />
            </span>
          </div>
          <div className="relative z-10 mt-2.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {loading ? '...' : money(k.aov?.value ?? 0)}
            </span>
            {hasCompare && <DeltaBadge deltaPct={k.aov?.deltaPct} />}
          </div>
          <span className="relative z-10 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Pendapatan bersih / transaksi berhasil
          </span>
        </div>

        {/* Total Diskon */}
        <div
          className={`${KPI_CARD_HOVER} flex h-full flex-col justify-between border border-slate-200/90 dark:border-slate-700/80 bg-gradient-to-br from-slate-100 via-white to-slate-200/60 dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-800/40 p-[20px] shadow-sm hover:border-slate-400/70 hover:shadow-lg`}
        >
          <SilverDiagonalTexture />
          <CardShineOverlay />
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Total Diskon</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-500 to-slate-700 text-white shadow-xs transition-colors duration-150">
              <Tag size={16} />
            </span>
          </div>
          <div className="relative z-10 mt-2.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {loading ? '...' : money(k.discountTotal?.value ?? 0)}
            </span>
            {hasCompare && <DeltaBadge deltaPct={0} />}
          </div>
          <span className="relative z-10 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Potongan harga tercatat (sementara Rp0)
          </span>
        </div>
      </div>

      {/* BARIS 3: GRAFIK TREN PENJUALAN LEBAR PENUH */}
      <SalesTrendPanel trend={trend} hasCompare={hasCompare} loading={loading} />

      {/* BARIS 4: PENJUALAN PER KATEGORI + ANALISIS PENCAPAIAN TARGET */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className={`${PANEL_HOVER} lg:col-span-7`} aria-label="Penjualan per Kategori">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Penjualan per Kategori</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Berdasarkan kategori aktual &amp; harga historis transaksi
              </p>
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#059669] to-[#047857] text-white shadow-xs transition-colors duration-150">
              <Layers size={16} />
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : byCategory.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-8 text-xs text-slate-500 dark:text-slate-400">
              Belum ada data penjualan kategori pada periode ini.
            </div>
          ) : (
            <div className="relative space-y-3.5">
              {byCategory.map((cat, idx) => {
                const rev = Number(cat.revenue ?? 0);
                const widthPct = rev <= 0 ? 0 : (rev / maxCatRev) * 100;
                const style = getCategoryStyle(cat.category);
                const isHovered = catHover === idx;
                return (
                  <div
                    key={cat.category}
                    className={`relative rounded-xl p-1.5 transition-all duration-150 ${
                      isHovered ? 'bg-slate-50 dark:bg-slate-800/60' : ''
                    }`}
                    onMouseEnter={() => setCatHover(idx)}
                    onMouseLeave={() => setCatHover(null)}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-100">{cat.category}</span>
                      <div className="flex items-center gap-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${style.badgeBg}`}>
                          {fmtPct(cat.pct)}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">{fmtNum(cat.qty)} pcs</span>
                        <span className="font-bold text-slate-900 dark:text-white">{money(rev)}</span>
                      </div>
                    </div>
                    <div className="h-[18px] w-full overflow-hidden rounded-full bg-slate-100/90 dark:bg-slate-800/90">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${widthPct}%`,
                          backgroundImage: `linear-gradient(90deg, ${style.from}, ${style.to})`,
                          filter: isHovered ? 'brightness(1.08)' : undefined,
                        }}
                      />
                    </div>
                  </div>
                );
              })}

              {catHover !== null && byCategory[catHover] && (
                <div className="pointer-events-none absolute right-2 top-0 z-20 rounded-xl border border-slate-700/80 bg-slate-900/95 px-3 py-2 text-xs text-white shadow-xl">
                  <div className="font-bold text-[#FFC400]">{byCategory[catHover].category}</div>
                  <div>Pendapatan: {money(byCategory[catHover].revenue)} ({fmtPct(byCategory[catHover].pct)})</div>
                  <div>Terjual: {fmtNum(byCategory[catHover].qty)} pcs</div>
                </div>
              )}
            </div>
          )}
        </section>

        <div className="lg:col-span-5">
          <TargetGaugeCard target={targetPerf} loading={loading} />
        </div>
      </div>

      {/* BARIS 5: PENJUALAN BERDASARKAN JENIS PESANAN */}
      <section className={PANEL_HOVER} aria-label="Penjualan berdasarkan Jenis Pesanan">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Penjualan berdasarkan Jenis Pesanan</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Persentase kontribusi dihitung berdasarkan total pendapatan bersih
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#047857] dark:text-emerald-400">
              <Utensils size={14} /> Dine In ({fmtPct(dineObj.pct)})
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#2563EB] dark:text-blue-400">
              <ShoppingBag size={14} /> Takeaway ({fmtPct(takeObj.pct)})
            </span>
          </div>
        </div>

        {/* Segmented Horizontal Bar with subtle top highlight */}
        <div className="relative mb-4 flex h-5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 shadow-inner">
          <div
            onMouseEnter={() => setOtHover('Dine In')}
            onMouseLeave={() => setOtHover(null)}
            className="relative h-full bg-gradient-to-r from-[#047857] to-[#10B981] transition-all duration-500"
            style={{
              width: `${Math.max(0, Math.min(100, Number(dineObj.pct ?? 0)))}%`,
              filter: otHover === 'Dine In' ? 'brightness(1.1)' : undefined,
            }}
          >
            <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-white/25" />
          </div>
          <div
            onMouseEnter={() => setOtHover('Takeaway')}
            onMouseLeave={() => setOtHover(null)}
            className="relative h-full bg-gradient-to-r from-[#1D4ED8] to-[#3B82F6] transition-all duration-500"
            style={{
              width: `${Math.max(0, Math.min(100, Number(takeObj.pct ?? 0)))}%`,
              filter: otHover === 'Takeaway' ? 'brightness(1.1)' : undefined,
            }}
          >
            <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-white/25" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            {
              ...dineObj,
              label: 'Dine In',
              bg: 'bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5]/60 dark:from-emerald-950/50 dark:to-emerald-900/20 border-emerald-200/80 dark:border-emerald-800/50',
              accent: 'text-[#047857] dark:text-emerald-400',
            },
            {
              ...takeObj,
              label: 'Takeaway',
              bg: 'bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE]/60 dark:from-blue-950/50 dark:to-blue-900/20 border-blue-200/80 dark:border-blue-800/50',
              accent: 'text-[#2563EB] dark:text-blue-400',
            },
          ].map((ot) => (
            <div
              key={ot.label}
              onMouseEnter={() => setOtHover(ot.label)}
              onMouseLeave={() => setOtHover(null)}
              className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-all duration-200 ${ot.bg} ${
                otHover === ot.label ? 'shadow-md ring-1 ring-emerald-400/40' : ''
              }`}
            >
              <div>
                <div className={`text-xs font-bold ${ot.accent}`}>{ot.label}</div>
                <div className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">{money(ot.revenue)}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  {fmtNum(ot.orders)} transaksi · Rata-rata {money(ot.aov)}
                </div>
              </div>
              <div className={`text-xl font-extrabold ${ot.accent}`}>{fmtPct(ot.pct)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* BARIS 6: PENJUALAN PER JAM + PENJUALAN PER HARI (PROFESSIONAL SVG VERTICAL BAR CHARTS) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={PANEL_HOVER} aria-label="Penjualan per Jam">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Penjualan per Jam (WIB)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Jam operasional 09:00–23:00 WIB</p>
            </div>
            {hourSummary.peak && (
              <div className="text-right text-[11px]">
                <div className="font-bold text-[#047857] dark:text-emerald-400">
                  Puncak: {hourSummary.peak.interval} ({money(hourSummary.peak.revenue)})
                </div>
                {hourSummary.lowest && (
                  <div className="text-slate-500 dark:text-slate-400">
                    Terendah: {hourSummary.lowest.interval} ({money(hourSummary.lowest.revenue)})
                  </div>
                )}
              </div>
            )}
          </div>

          <VerticalSalesBarChart
            items={byHour}
            labelKey="hour"
            valueKey="revenue"
            peakKey={hourSummary.peak?.hour || ''}
            palette="emerald"
            hoverIdx={hourHover}
            onHover={setHourHover}
            tooltipContent={(h) => (
              <>
                <div className="font-bold text-[#FFC400]">{h.interval} WIB</div>
                <div>{money(h.revenue)} · {fmtNum(h.orders)} trx</div>
              </>
            )}
          />
        </section>

        <section className={PANEL_HOVER} aria-label="Penjualan per Hari">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Penjualan per Hari</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {daySummary.isMultiWeek
                  ? 'Total agregat per hari dalam minggu pada periode terpilih'
                  : 'Performa harian (garis putus-putus = di luar periode)'}
              </p>
            </div>
            {daySummary.peak && (
              <div className="text-right text-[11px]">
                <div className="font-bold text-[#2563EB] dark:text-blue-400">
                  Tertinggi: {daySummary.peak.day} ({money(daySummary.peak.revenue)})
                </div>
                {daySummary.lowest && (
                  <div className="text-slate-500 dark:text-slate-400">
                    Terendah: {daySummary.lowest.day} ({money(daySummary.lowest.revenue)})
                  </div>
                )}
              </div>
            )}
          </div>

          <VerticalSalesBarChart
            items={byDay}
            labelKey="shortDay"
            valueKey="revenue"
            peakKey={daySummary.peak?.shortDay || ''}
            palette="blue"
            hoverIdx={dayHover}
            onHover={setDayHover}
            tooltipContent={(d) => (
              <>
                <div className="font-bold text-[#FFC400]">{d.day}</div>
                {d.inPeriod ? (
                  <div>{money(d.revenue)} · {fmtNum(d.orders)} trx</div>
                ) : (
                  <div className="text-slate-300">Di luar periode terpilih</div>
                )}
              </>
            )}
          />
        </section>
      </div>

      {/* BARIS 7: TABEL RINCIAN PENJUALAN DENGAN EXPANDABLE ROW */}
      <section className={PANEL_HOVER} aria-label="Tabel Rincian Penjualan">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Rincian Penjualan</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Klik baris untuk melihat detail transaksi individual pada interval tersebut
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={tableControls.search}
                onChange={(e) => tableControls.onSearchChange(e.target.value)}
                placeholder="Cari tanggal / interval..."
                className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-3 text-xs text-slate-800 dark:text-slate-100 focus:border-[#059669] focus:outline-none"
              />
            </div>
            <select
              value={tableControls.perPage}
              onChange={(e) => tableControls.onPerPageChange(Number(e.target.value))}
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-700 dark:text-slate-200"
              aria-label="Jumlah baris per halaman"
            >
              {[10, 15, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n} / hal
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="max-h-[540px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="min-w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[#047857] text-white">
              <tr>
                <th className="w-9 px-2 py-2.5 text-center font-bold" />
                {[
                  { key: 'date', label: 'Tanggal / Interval', align: 'left' },
                  { key: 'orders', label: 'Transaksi', align: 'right' },
                  { key: 'customers', label: 'Pelanggan', align: 'right' },
                  { key: 'productsSold', label: 'Produk', align: 'right' },
                  { key: 'gross', label: 'Pendapatan Kotor', align: 'right' },
                  { key: 'discount', label: 'Diskon', align: 'right' },
                  { key: 'net', label: 'Pendapatan Bersih', align: 'right' },
                  { key: 'aov', label: 'Rata-rata', align: 'right' },
                ].map((col) => (
                  <th
                    key={col.key}
                    onClick={() => tableControls.onSortChange(col.key)}
                    className={`cursor-pointer select-none whitespace-nowrap px-3 py-2.5 font-bold hover:bg-[#059669] ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.label}
                    {tableControls.sortBy === col.key && (tableControls.sortDir === 'asc' ? ' ↑' : ' ↓')}
                  </th>
                ))}
                {hasCompare && <th className="whitespace-nowrap px-3 py-2.5 text-right font-bold">Perubahan</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={hasCompare ? 10 : 9} className="px-3 py-3">
                      <div className="h-4 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                    </td>
                  </tr>
                ))
              ) : (tableData.rows || []).length === 0 ? (
                <tr>
                  <td colSpan={hasCompare ? 10 : 9} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada rincian penjualan pada periode &amp; filter yang dipilih.
                  </td>
                </tr>
              ) : (
                (tableData.rows || []).map((row) => {
                  const isOpen = expandedKeys.has(row.date);
                  const rowTxs = txByBucket.get(row.date) || [];
                  return (
                    <>
                      <tr
                        key={row.date}
                        onClick={() => toggleExpand(row.date)}
                        className="cursor-pointer bg-white dark:bg-slate-900 hover:bg-[#ECFDF5]/60 dark:hover:bg-emerald-950/30 transition-colors"
                      >
                        <td className="px-2 py-2.5 text-center text-slate-500">
                          {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                          {row.date}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700 dark:text-slate-200">{fmtNum(row.orders)}</td>
                        <td className="px-3 py-2.5 text-right text-slate-700 dark:text-slate-200">{fmtNum(row.customers)}</td>
                        <td className="px-3 py-2.5 text-right text-slate-700 dark:text-slate-200">{fmtNum(row.productsSold)}</td>
                        <td className="px-3 py-2.5 text-right font-medium text-slate-800 dark:text-slate-100">{money(row.gross)}</td>
                        <td className="px-3 py-2.5 text-right text-slate-500 dark:text-slate-400">{money(row.discount)}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-[#047857] dark:text-emerald-400">{money(row.net)}</td>
                        <td className="px-3 py-2.5 text-right text-slate-700 dark:text-slate-200">{money(row.aov)}</td>
                        {hasCompare && (
                          <td className="px-3 py-2.5 text-right">
                            <DeltaBadge deltaPct={row.deltaPct} />
                          </td>
                        )}
                      </tr>
                      {isOpen && (
                        <tr key={`${row.date}-detail`} className="bg-slate-50/90 dark:bg-slate-800/50">
                          <td colSpan={hasCompare ? 10 : 9} className="px-4 py-3">
                            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                              {rowTxs.length === 0 ? (
                                <p className="p-3 text-center text-[11px] text-slate-500">
                                  Tidak ada transaksi individual pada interval ini.
                                </p>
                              ) : (
                                <table className="min-w-full text-[11px]">
                                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    <tr>
                                      <th className="px-2.5 py-2 text-left">No. Transaksi</th>
                                      <th className="px-2.5 py-2 text-left">Waktu (WIB)</th>
                                      <th className="px-2.5 py-2 text-left">Jenis</th>
                                      <th className="px-2.5 py-2 text-left">Pembayaran</th>
                                      <th className="px-2.5 py-2 text-left">Kasir</th>
                                      <th className="px-2.5 py-2 text-right">Produk</th>
                                      <th className="px-2.5 py-2 text-right">Kotor</th>
                                      <th className="px-2.5 py-2 text-right">Diskon</th>
                                      <th className="px-2.5 py-2 text-right">Bersih</th>
                                      <th className="px-2.5 py-2 text-center">Status</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {rowTxs.map((tx) => (
                                      <tr key={tx.id}>
                                        <td className="px-2.5 py-1.5 font-semibold text-slate-800 dark:text-slate-100">{tx.orderNumber}</td>
                                        <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300">{tx.dateTime}</td>
                                        <td className="px-2.5 py-1.5">{tx.orderType}</td>
                                        <td className="px-2.5 py-1.5">{tx.paymentMethod}</td>
                                        <td className="px-2.5 py-1.5">{tx.cashier}</td>
                                        <td className="px-2.5 py-1.5 text-right">{fmtNum(tx.itemCount)}</td>
                                        <td className="px-2.5 py-1.5 text-right">{money(tx.gross)}</td>
                                        <td className="px-2.5 py-1.5 text-right">{money(tx.discount)}</td>
                                        <td className="px-2.5 py-1.5 text-right font-bold text-[#059669]">{money(tx.net)}</td>
                                        <td className="px-2.5 py-1.5 text-center">
                                          <span className="rounded-full bg-[#ECFDF5] dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-[#047857] dark:text-emerald-400">
                                            {tx.paymentStatus}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })
              )}
            </tbody>
            {(tableData.rows || []).length > 0 && (
              <tfoot className="bg-[#D1FAE5] dark:bg-emerald-950/70 font-bold text-[#047857] dark:text-emerald-300">
                <tr>
                  <td className="px-2 py-2.5" />
                  <td className="px-3 py-2.5">GRAND TOTAL (Seluruh Data)</td>
                  <td className="px-3 py-2.5 text-right">{fmtNum(tableData.grandTotal?.orders ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right">{fmtNum(tableData.grandTotal?.customers ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right">{fmtNum(tableData.grandTotal?.productsSold ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right">{money(tableData.grandTotal?.gross ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right">{money(tableData.grandTotal?.discount ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right">{money(tableData.grandTotal?.net ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right">{money(tableData.grandTotal?.aov ?? 0)}</td>
                  {hasCompare && (
                    <td className="px-3 py-2.5 text-right">
                      <DeltaBadge deltaPct={tableData.grandTotal?.deltaPct} />
                    </td>
                  )}
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>
            Halaman {tableData.pagination?.page ?? 1} dari {tableData.pagination?.totalPages ?? 1} (
            {fmtNum(tableData.pagination?.total ?? 0)} interval)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={(tableData.pagination?.page ?? 1) <= 1}
              onClick={() => tableControls.onPageChange((tableData.pagination?.page ?? 1) - 1)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 disabled:opacity-40"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              disabled={(tableData.pagination?.page ?? 1) >= (tableData.pagination?.totalPages ?? 1)}
              onClick={() => tableControls.onPageChange((tableData.pagination?.page ?? 1) + 1)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 disabled:opacity-40"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
