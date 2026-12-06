"use client";

import { memo, useMemo, useState } from 'react';
import { Clock, Settings2, TrendingUp } from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import { useMorphArray, useMountReveal } from './chart-animation';

/**
 * Builds sharp linear SVG path segments (no bezier/smoothing), skipping null intervals.
 */
function buildLinearSegments(coords) {
  const segments = [];
  let current = [];
  for (const pt of coords) {
    if (pt.isNull) {
      if (current.length) {
        segments.push(current);
        current = [];
      }
    } else {
      current.push(pt);
    }
  }
  if (current.length) segments.push(current);

  return segments.map((seg) => ({
    line: seg.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
    first: seg[0],
    last: seg[seg.length - 1],
  }));
}

const METRIC_META = {
  revenue: { label: 'Pendapatan', color: '#F59E0B', fill: '#FFC903' },
  orders: { label: 'Order', color: '#059669', fill: '#10B981' },
  items: { label: 'Produk', color: '#475569', fill: '#64748B' },
};

const GRANULARITY_LABELS = {
  hourly: 'Per Jam · 09:00–23:00 WIB',
  daily: 'Per Hari',
  monthly: 'Per Bulan',
  yearly: 'Per Tahun',
};

export const SalesLineChart = memo(function SalesLineChart({
  salesChart = { granularity: 'hourly', offHours: null, points: [] },
  primaryLabel = 'Periode aktif',
  compareLabel = 'Pembanding',
  hasCompare = true,
}) {
  const [metric, setMetric] = useState('revenue');
  const [hoverIdx, setHoverIdx] = useState(null);

  const activeMeta = METRIC_META[metric] || METRIC_META.revenue;
  const points = useMemo(() => salesChart?.points || [], [salesChart?.points]);
  const primaryKey = metric === 'revenue' ? 'revenue' : metric === 'orders' ? 'orders' : 'items';
  const compareKey = metric === 'revenue' ? 'compareRevenue' : metric === 'orders' ? 'compareOrders' : 'compareItems';

  const rawPrimary = useMemo(
    () => points.map((p) => (p[primaryKey] === null || p[primaryKey] === undefined ? 0 : Number(p[primaryKey]))),
    [points, primaryKey]
  );
  const rawCompare = useMemo(
    () => points.map((p) => (!hasCompare || p[compareKey] === null || p[compareKey] === undefined ? 0 : Number(p[compareKey]))),
    [points, compareKey, hasCompare]
  );

  const hasAnyData =
    points.some((p) => p[primaryKey] !== null && p[primaryKey] !== undefined && Number(p[primaryKey]) > 0) ||
    (hasCompare && points.some((p) => p[compareKey] !== null && p[compareKey] !== undefined && Number(p[compareKey]) > 0));

  const revealKey = `${metric}-${salesChart.granularity}-${points.length}-${points[0]?.label || ''}`;
  const morphedPrimary = useMorphArray(rawPrimary, { initialDuration: 720, updateDuration: 400 });
  const morphedCompare = useMorphArray(rawCompare, { initialDuration: 720, updateDuration: 400 });
  const reveal = useMountReveal(1250, hasAnyData, revealKey);

  const maxVal = Math.max(...rawPrimary, ...rawCompare, ...morphedPrimary, ...morphedCompare, 1);

  const width = 860;
  const height = 220;
  const padLeft = 44;
  const padRight = 14;
  const padTop = 30;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
    value: Math.round(maxVal * r),
    y: padTop + plotH - plotH * r,
  }));

  const formatY = (val) => {
    if (metric === 'revenue') {
      if (val >= 1000000) return `${(val / 1000000).toFixed(1).replace(/\.0$/, '')} jt`;
      if (val >= 1000) return `${Math.round(val / 1000)} rb`;
      return String(val);
    }
    return String(val);
  };

  const formatMetricVal = (val) => {
    if (val === null || val === undefined) return 'Belum berlangsung';
    if (metric === 'revenue') return money(val);
    if (metric === 'orders') return `${val} order`;
    return `${val} pcs`;
  };

  const primaryCoords = points.map((p, idx) => {
    const x = points.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / Math.max(points.length - 1, 1)) * plotW;
    const isNull = p[primaryKey] === null || p[primaryKey] === undefined;
    const y = padTop + plotH - ((morphedPrimary[idx] ?? 0) / maxVal) * plotH;
    return { x, y, isNull };
  });

  const compareCoords = points.map((p, idx) => {
    const x = points.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / Math.max(points.length - 1, 1)) * plotW;
    const isNull = !hasCompare || p[compareKey] === null || p[compareKey] === undefined;
    const y = padTop + plotH - ((morphedCompare[idx] ?? 0) / maxVal) * plotH;
    return { x, y, isNull };
  });

  const primarySegments = buildLinearSegments(primaryCoords);
  const compareSegments = hasCompare ? buildLinearSegments(compareCoords) : [];

  const labelStep = points.length > 16 ? Math.ceil(points.length / 8) : points.length > 10 ? 2 : 1;

  const handleSvgMouseMove = (e) => {
    if (!points.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.min(Math.max(relX - padLeft, 0), plotW);
    const idx = points.length === 1 ? 0 : Math.round((clamped / plotW) * (points.length - 1));
    setHoverIdx(idx);
  };

  const displayPt = hoverIdx !== null ? points[hoverIdx] : null;
  const displayCoord = hoverIdx !== null ? primaryCoords[hoverIdx] : null;
  const offHours = salesChart?.offHours;

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
            Grafik Penjualan ({GRANULARITY_LABELS[salesChart.granularity] || 'Harian'})
          </h2>
          <div className="relative mt-2.5 inline-flex flex-wrap items-center gap-1 rounded-full bg-slate-100/80 dark:bg-slate-800/70 p-1">
            {Object.entries(METRIC_META).map(([key, meta]) => {
              const active = metric === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMetric(key)}
                  className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs transition-[color,background-color,box-shadow,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] active:duration-[120ms] motion-reduce:transition-none ${
                    active
                      ? 'bg-white dark:bg-slate-950 font-semibold text-slate-900 dark:text-white shadow-xs'
                      : 'font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full transition-opacity duration-200" style={{ backgroundColor: meta.color, opacity: active ? 1 : 0.45 }} />
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <Clock size={12} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
            Jam Operasional: 09:00 – 23:00 WIB
          </span>
          {offHours && offHours.count > 0 && (
            <span className="rounded-full border border-amber-200 dark:border-amber-800/70 bg-[#FFFDF0] dark:bg-amber-950/40 px-2.5 py-1 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              +{offHours.count} order di luar jam ({money(offHours.revenue)})
            </span>
          )}
        </div>
      </div>

      {!hasAnyData ? (
        <div className="my-4 flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 px-4 text-center">
          <TrendingUp size={20} className="mb-1.5 text-slate-300 dark:text-slate-600" aria-hidden="true" />
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Belum ada data penjualan pada periode ini.</p>
        </div>
      ) : (
        <div className="mt-2 w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMinYMid meet"
            className="h-auto w-full min-w-[440px] max-h-64"
            role="img"
            aria-label="Linear area chart penjualan"
            onMouseMove={handleSvgMouseMove}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id={`linearGrad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeMeta.fill || activeMeta.color} stopOpacity="0.34" />
                <stop offset="100%" stopColor={activeMeta.fill || activeMeta.color} stopOpacity="0.02" />
              </linearGradient>
              <filter id="tooltipShadow" x="-20%" y="-20%" width="140%" height="150%">
                <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0F172A" floodOpacity="0.14" />
              </filter>
              <clipPath id="salesLineRevealClip">
                <rect x={padLeft - 6} y={0} width={(plotW + 12) * reveal} height={height} />
              </clipPath>
            </defs>

            {yTicks.map((tick) => (
              <g key={tick.value}>
                <line x1={padLeft} y1={tick.y} x2={width - padRight} y2={tick.y} className="stroke-slate-100 dark:stroke-slate-800" strokeWidth="1" />
                <text x={padLeft - 8} y={tick.y + 3} textAnchor="end" className="fill-slate-400 text-[10px] tabular-nums">
                  {formatY(tick.value)}
                </text>
              </g>
            ))}

            <g clipPath="url(#salesLineRevealClip)">
              {/* Transparent gradient area fill fading in smoothly */}
              {primarySegments.map((seg, i) => (
                <path
                  key={`area-${i}`}
                  d={`${seg.line} L ${seg.last.x.toFixed(1)} ${padTop + plotH} L ${seg.first.x.toFixed(1)} ${padTop + plotH} Z`}
                  fill={`url(#linearGrad-${metric})`}
                  style={{ opacity: reveal }}
                />
              ))}

              {/* Dashed Gray comparison linear segments (#94A3B8) */}
              {hasCompare &&
                compareSegments.map((seg, i) => (
                  <path
                    key={`comp-${i}`}
                    d={seg.line}
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                    strokeLinejoin="miter"
                  />
                ))}

              {/* Sharp linear primary segments (2.5px) */}
              {primarySegments.map((seg, i) => (
                <path
                  key={`prim-${i}`}
                  d={seg.line}
                  fill="none"
                  stroke={activeMeta.color}
                  strokeWidth="2.5"
                  strokeLinejoin="miter"
                />
              ))}

              {points.map((pt, idx) => {
                const coord = primaryCoords[idx];
                const isSelected = hoverIdx === idx;
                return (
                  <g key={pt.label}>
                    {!coord.isNull && (
                      <circle
                        cx={coord.x}
                        cy={coord.y}
                        r={isSelected ? 4.5 : 2.5}
                        fill={activeMeta.color}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                        className="transition-[r,fill-opacity] duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                    )}
                    {isSelected && !coord.isNull && (
                      <circle cx={coord.x} cy={coord.y} r="8" fill={activeMeta.color} fillOpacity="0.16" />
                    )}
                  </g>
                );
              })}
            </g>

            {points.map((pt, idx) => {
              const coord = primaryCoords[idx];
              return idx % labelStep === 0 ? (
                <text key={`lbl-${pt.label}`} x={coord.x} y={height - 8} textAnchor="middle" className="fill-slate-400 text-[10px] tabular-nums">
                  {pt.label}
                </text>
              ) : null;
            })}

            {displayPt && displayCoord && !displayCoord.isNull && (
              <g
                className="pointer-events-none motion-reduce:transition-none"
                style={{
                  transition: 'opacity 120ms cubic-bezier(0.22, 1, 0.36, 1), transform 120ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <line x1={displayCoord.x} y1={padTop} x2={displayCoord.x} y2={padTop + plotH} stroke="#CBD5E1" strokeDasharray="3 3" strokeWidth="1" />
                {(() => {
                  const timeOrDate = displayPt.primaryDate || displayPt.label;
                  const valText = formatMetricVal(displayPt[primaryKey]);
                  const boxW = Math.max(122, Math.max(timeOrDate.length, valText.length) * 6.5 + 22);
                  const boxH = 38;
                  const boxX = Math.min(Math.max(displayCoord.x - boxW / 2, padLeft), width - padRight - boxW);
                  const boxY = Math.max(2, displayCoord.y - boxH - 10);
                  return (
                    <g filter="url(#tooltipShadow)">
                      <rect x={boxX} y={boxY} width={boxW} height={boxH} rx="9" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
                      <text x={boxX + boxW / 2} y={boxY + 14} textAnchor="middle" className="fill-slate-500 text-[9.5px] font-medium tabular-nums">
                        {timeOrDate}
                      </text>
                      <text x={boxX + boxW / 2} y={boxY + 29} textAnchor="middle" className="fill-slate-900 text-[12px] font-bold tabular-nums">
                        {valText}
                      </text>
                    </g>
                  );
                })()}
              </g>
            )}
          </svg>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-center gap-6 pt-1 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
          <span className="h-1 w-5 rounded-full transition-colors duration-300" style={{ backgroundColor: activeMeta.color }} />
          {primaryLabel}
        </span>
        {hasCompare && (
          <span className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-[#94A3B8]" />
            {compareLabel}
          </span>
        )}
      </div>
    </div>
  );
});

export const DonutBreakdownCard = memo(function DonutBreakdownCard({
  title,
  centerValue,
  centerSub,
  segments = [],
  headerAction = null,
}) {
  const rawValues = useMemo(() => segments.map((s) => Number(s.value || 0)), [segments]);
  const morphedValues = useMorphArray(rawValues, { initialDuration: 740, updateDuration: 420 });
  const total = morphedValues.reduce((sum, v) => sum + Math.max(0, v), 0);

  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h2>
        {headerAction}
      </div>

      <div className="my-auto flex flex-col items-center gap-5 pt-4 sm:flex-row">
        <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
          <svg viewBox="0 0 130 130" className="h-32 w-32 -rotate-90" role="img" aria-label={title}>
            <circle cx="65" cy="65" r={radius} fill="none" className="stroke-slate-100 dark:stroke-slate-800" strokeWidth="18" />
            {total > 0 &&
              segments.map((seg, idx) => {
                const len = (Math.max(0, morphedValues[idx] ?? 0) / total) * circumference;
                const dash = `${len} ${Math.max(0, circumference - len)}`;
                const dashOffset = -offset;
                offset += len;
                return <circle key={seg.key} cx="65" cy="65" r={radius} fill="none" stroke={seg.color} strokeWidth="18" strokeLinecap="butt" strokeDasharray={dash} strokeDashoffset={dashOffset} />;
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
            <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">{centerValue}</span>
            <span className="text-[10px] text-slate-400">{centerSub}</span>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5">
          {segments.map((seg) => (
            <div key={seg.key} className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: seg.color }} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{seg.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{seg.sub}</p>
                  {seg.extra && <p className="text-[10px] text-slate-400">{seg.extra}</p>}
                </div>
              </div>
              {seg.right && <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">{seg.right}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

export const SalesTargetGauge = memo(function SalesTargetGauge({ salesTarget, onConfigure }) {
  const configured = Boolean(salesTarget?.configured);
  const rawPct = configured ? Number(salesTarget.percentage || 0) : 0;
  const clampedPct = Math.min(100, Math.max(0, rawPct));
  const clampedArr = useMemo(() => [clampedPct], [clampedPct]);
  const rawArr = useMemo(() => [rawPct], [rawPct]);
  const [morphedPct] = useMorphArray(clampedArr, { initialDuration: 760, updateDuration: 420 });
  const [morphedRaw] = useMorphArray(rawArr, { initialDuration: 760, updateDuration: 420 });

  const diff = Number(salesTarget?.difference || 0);
  const radius = 58;
  const arcLen = Math.PI * radius;
  const filledLen = ((morphedPct ?? 0) / 100) * arcLen;

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">Progres Penjualan</h2>
        <button
          type="button"
          onClick={onConfigure}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <Settings2 size={12} aria-hidden="true" />
          Atur Target
        </button>
      </div>

      {!configured ? (
        <div className="my-auto flex flex-col items-center justify-center py-6 text-center">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Target penjualan belum ditentukan.</p>
          <p className="mt-1 text-[11px] text-slate-400">
            Realisasi: <span className="font-semibold text-slate-700 dark:text-slate-200">{money(salesTarget?.realization || 0)}</span>
          </p>
          <button
            type="button"
            onClick={onConfigure}
            className="mt-3 rounded-lg bg-slate-900 dark:bg-[#FFC903] px-3 py-1.5 text-xs font-medium text-white dark:text-slate-950 transition hover:bg-slate-800 dark:hover:bg-[#FFD53D]"
          >
            Konfigurasi Target
          </button>
        </div>
      ) : (
        <div className="my-auto flex flex-col items-center gap-3 pt-2 sm:flex-row">
          <div className="relative flex w-40 shrink-0 flex-col items-center">
            <svg viewBox="0 0 150 92" className="w-40" role="img" aria-label={`Pencapaian target ${rawPct}%`}>
              <path d="M 17 78 A 58 58 0 0 1 133 78" fill="none" className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="14" strokeLinecap="round" />
              <path
                d="M 17 78 A 58 58 0 0 1 133 78"
                fill="none"
                stroke={rawPct >= 100 ? '#059669' : rawPct >= 70 ? '#CA8A04' : '#E11D48'}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={`${filledLen} ${arcLen}`}
              />
            </svg>
            <div className="-mt-9 text-center">
              <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">{(morphedRaw ?? 0).toFixed(1).replace(/\.0$/, '')}%</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">{rawPct >= 100 ? 'Target Terlampaui' : 'Target Tercapai'}</p>
            </div>
          </div>

          <div className="w-full min-w-0 flex-1 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Target</span>
              <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{money(salesTarget.periodTarget)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Realisasi</span>
              <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{money(salesTarget.realization)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-1.5">
              <span className="text-slate-500 dark:text-slate-400">{diff >= 0 ? 'Kelebihan' : 'Kekurangan'}</span>
              <span className={`font-semibold tabular-nums ${diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {diff >= 0 ? `+${money(diff)}` : money(Math.abs(diff))}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
