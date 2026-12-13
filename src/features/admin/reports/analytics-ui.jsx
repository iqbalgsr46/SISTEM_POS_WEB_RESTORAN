"use client";
/* eslint-disable @next/next/no-img-element */

import { memo, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  Inbox,
  Search,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import {
  useStandardMorph,
  useSynchronizedReveal,
} from '@/features/admin/reports/chart-animation';

export const ANALYTICS_CARD =
  'rounded-[18px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-[20px] shadow-sm transition-colors duration-150';

/* ============================================================================
 * 1. KPI GRID (Fixed 200ms number animation, tabular-nums)
 * ============================================================================ */
export const AnalyticsKpiCard = memo(function AnalyticsKpiCard({
  label,
  rawValue = null,
  displayValue = '—',
  isCurrency = false,
  suffix = '',
  deltaPct = null,
  invertDelta = false,
  sub = '',
  icon: Icon = null,
  mediaUrl = null,
  accent = 'amber',
}) {
  const numericTarget = typeof rawValue === 'number' && Number.isFinite(rawValue) ? rawValue : 0;
  const targets = useMemo(() => [numericTarget], [numericTarget]);
  const [animVal] = useStandardMorph(targets, { initialDuration: 200, updateDuration: 300, ready: true });

  const accentMap = {
    amber: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
    emerald: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
    blue: 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400',
    rose: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400',
    purple: 'bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400',
  };

  let rendered = displayValue;
  if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
    if (isCurrency) {
      rendered = money(Math.round(animVal));
    } else if (Number.isInteger(rawValue)) {
      rendered = `${Math.round(animVal).toLocaleString('id-ID')}${suffix}`;
    } else {
      rendered = `${animVal.toFixed(1).replace(/\.0$/, '').replace('.', ',')}${suffix}`;
    }
  }

  return (
    <div className={`${ANALYTICS_CARD} flex flex-col justify-between gap-2.5`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
        {Icon && (
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${accentMap[accent] || accentMap.amber}`}>
            <Icon size={15} aria-hidden="true" />
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        {mediaUrl && (
          <img
            src={mediaUrl}
            alt={typeof rendered === 'string' ? rendered : label}
            className="h-11 w-11 shrink-0 rounded-xl border border-slate-200/80 dark:border-slate-700 object-cover bg-slate-50 dark:bg-slate-800"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-display truncate text-xl font-bold tabular-nums text-slate-900 dark:text-white sm:text-2xl">
            {rendered}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
          {deltaPct !== null && deltaPct !== undefined && Number.isFinite(Number(deltaPct)) && (() => {
            const d = Number(deltaPct);
            const isNeutral = d === 0;
            const isGood = invertDelta ? d < 0 : d > 0;
            return (
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                  isNeutral
                    ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    : isGood
                    ? 'bg-[#ECFDF5] text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400'
                    : 'bg-rose-50 text-[#DC2626] dark:bg-rose-950/60 dark:text-rose-400'
                }`}
              >
                {!isNeutral && (d > 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />)}
                {d > 0 ? '+' : ''}
                {String(deltaPct).replace('.', ',')}%
              </span>
            );
          })()}
          {sub && <span className="text-[11px] text-slate-500 dark:text-slate-400">{sub}</span>}
        </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * 2. REUSABLE CHARTS (Line/Area, Bar, Stacked Bar, Donut, Horizontal Ranking)
 * ============================================================================ */
export const AnalyticsTrendChart = memo(function AnalyticsTrendChart({
  title,
  subtitle = '',
  points = [],
  valueKey = 'revenue',
  compareKey = null,
  isCurrency = true,
  color = '#CA8A04',
  unitLabel = '',
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const reveal = useSynchronizedReveal(2000, points.length > 0);

  const maxVal = Math.max(
    1,
    ...points.map((p) => Number(p[valueKey] || 0)),
    ...(compareKey ? points.map((p) => Number(p[compareKey] || 0)) : [0])
  );

  const w = 640;
  const h = 210;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const coords = points.map((p, i) => {
    const x = points.length <= 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
    const y = padT + plotH - (Math.max(0, Number(p[valueKey] || 0)) / maxVal) * plotH;
    return { x, y, raw: p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${padT + plotH} L ${coords[0].x.toFixed(1)} ${padT + plotH} Z`
      : '';

  const compCoords = compareKey
    ? points.map((p, i) => {
        const x = points.length <= 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
        const y = padT + plotH - (Math.max(0, Number(p[compareKey] || 0)) / maxVal) * plotH;
        return { x, y };
      })
    : [];
  const compPath = compCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  const hovered = hoverIdx !== null ? coords[hoverIdx] : null;
  const labelStep = Math.max(1, Math.ceil(points.length / 8));

  return (
    <div className={ANALYTICS_CARD}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        {hovered && (
          <span className="rounded-lg bg-slate-900 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white transition-opacity duration-150">
            {hovered.raw.label}:{' '}
            {isCurrency
              ? money(hovered.raw[valueKey] || 0)
              : `${hovered.raw[valueKey] || 0}${unitLabel}`}
          </span>
        )}
      </div>

      {!points.length ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
          Belum ada data tren pada periode ini.
        </div>
      ) : (
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="h-52 w-full"
            onMouseLeave={() => setHoverIdx(null)}
            role="img"
            aria-label={title}
          >
            <defs>
              <linearGradient id={`trendGrad-${valueKey}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.28" />
                <stop offset="100%" stopColor={color} stopOpacity="0.02" />
              </linearGradient>
              <clipPath id={`trendReveal-${valueKey}`}>
                <rect x="0" y="0" width={w * reveal} height={h} />
              </clipPath>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const gy = padT + plotH * frac;
              return (
                <line
                  key={frac}
                  x1={padL}
                  y1={gy}
                  x2={w - padR}
                  y2={gy}
                  className="stroke-slate-100 dark:stroke-slate-800"
                  strokeWidth="1"
                />
              );
            })}

            <g clipPath={`url(#trendReveal-${valueKey})`}>
              {compPath && (
                <path
                  d={compPath}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="1.9"
                  strokeDasharray="5 4"
                />
              )}
              {areaPath && <path d={areaPath} fill={`url(#trendGrad-${valueKey})`} />}
              {linePath && <path d={linePath} fill="none" stroke={color} strokeWidth="2.4" />}
            </g>

            {coords.map((c, i) => (
              <g key={i} onMouseEnter={() => setHoverIdx(i)} className="cursor-pointer">
                <rect
                  x={c.x - Math.max(8, plotW / Math.max(1, points.length) / 2)}
                  y={padT}
                  width={Math.max(16, plotW / Math.max(1, points.length))}
                  height={plotH}
                  fill="transparent"
                />
                {hoverIdx === i && (
                  <circle cx={c.x} cy={c.y} r="4.5" fill={color} stroke="#FFFFFF" strokeWidth="2" />
                )}
                {i % labelStep === 0 && (
                  <text
                    x={c.x}
                    y={h - 6}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] tabular-nums"
                  >
                    {c.raw.label}
                  </text>
                )}
              </g>
            ))}
          </svg>
        </div>
      )}
    </div>
  );
});

export const AnalyticsBarChart = memo(function AnalyticsBarChart({
  title,
  items = [],
  labelKey = 'label',
  valueKey = 'value',
  secondaryKey = null,
  color = '#CA8A04',
  secondaryColor = '#2563EB',
  isCurrency = false,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const reveal = useSynchronizedReveal(2000, items.length > 0);
  const maxVal = Math.max(
    1,
    ...items.map((it) => Number(it[valueKey] || 0) + (secondaryKey ? Number(it[secondaryKey] || 0) : 0))
  );

  return (
    <div className={ANALYTICS_CARD}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
        {hoverIdx !== null && items[hoverIdx] && (
          <span className="rounded-md bg-slate-900 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white transition-opacity duration-150">
            {items[hoverIdx][labelKey]}:{' '}
            {isCurrency ? money(items[hoverIdx][valueKey]) : items[hoverIdx][valueKey]}
          </span>
        )}
      </div>

      {!items.length ? (
        <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
          Belum ada data grafik.
        </div>
      ) : (
        <div className="flex h-44 items-end gap-1.5 pt-4">
          {items.map((it, idx) => {
            const v1 = Math.max(0, Number(it[valueKey] || 0));
            const v2 = secondaryKey ? Math.max(0, Number(it[secondaryKey] || 0)) : 0;
            const totalH = Math.max(4, ((v1 + v2) / maxVal) * 100) * reveal;
            const p1 = v1 + v2 > 0 ? (v1 / (v1 + v2)) * 100 : 100;
            return (
              <div
                key={idx}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className="flex flex-1 flex-col items-center gap-1.5 min-w-0 h-full justify-end"
              >
                <div
                  className="flex w-full max-w-[28px] flex-col overflow-hidden rounded-t-md transition-opacity duration-150 hover:opacity-90"
                  style={{ height: `${totalH}%` }}
                >
                  {secondaryKey && v2 > 0 && (
                    <div style={{ height: `${100 - p1}%`, backgroundColor: secondaryColor }} />
                  )}
                  <div style={{ height: `${p1}%`, backgroundColor: color }} className="w-full" />
                </div>
                <span className="w-full truncate text-center text-[9.5px] tabular-nums text-slate-400">
                  {it[labelKey]}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

export const AnalyticsRankingCard = memo(function AnalyticsRankingCard({
  title,
  items = [],
  labelKey = 'name',
  valueKey = 'qty',
  subKey = 'revenue',
  isSubCurrency = true,
  unit = 'pcs',
}) {
  const reveal = useSynchronizedReveal(2000, items.length > 0);
  const maxVal = Math.max(1, ...items.map((i) => Number(i[valueKey] || 0)));

  return (
    <div className={ANALYTICS_CARD}>
      <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      {!items.length ? (
        <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
          Belum ada data peringkat.
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item, idx) => {
            const pct = Math.min(100, (Number(item[valueKey] || 0) / maxVal) * 100) * reveal;
            return (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item[labelKey] || ''}
                        className="h-7 w-7 shrink-0 rounded-lg border border-slate-200/80 dark:border-slate-700 object-cover bg-slate-50 dark:bg-slate-800"
                      />
                    )}
                    <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                      {idx + 1}. {item[labelKey]}
                    </span>
                  </div>
                  <span className="shrink-0 tabular-nums text-[11px] font-bold text-slate-900 dark:text-white">
                    {item[valueKey]} {unit}
                    {subKey && item[subKey] !== undefined
                      ? ` · ${isSubCurrency ? money(item[subKey]) : item[subKey]}`
                      : ''}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#D97706] to-[#FACC15]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

export const AnalyticsDonutCard = memo(function AnalyticsDonutCard({
  title,
  segments = [],
  centerLabel = 'Total',
  centerValue = '0',
}) {
  const reveal = useSynchronizedReveal(2000, segments.length > 0);
  const total = segments.reduce((s, seg) => s + Math.max(0, Number(seg.value || 0)), 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className={ANALYTICS_CARD}>
      <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
          <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
            <circle cx="70" cy="70" r={r} fill="none" strokeWidth="16" className="stroke-slate-100 dark:stroke-slate-800" />
            {total > 0 &&
              segments.map((seg, i) => {
                const len = (Math.max(0, Number(seg.value || 0)) / total) * c * reveal;
                const dashOffset = -offset * reveal;
                offset += (Math.max(0, Number(seg.value || 0)) / total) * c;
                return (
                  <circle
                    key={i}
                    cx="70"
                    cy="70"
                    r={r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="16"
                    strokeDasharray={`${len} ${Math.max(0, c - len)}`}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
            <span className="text-[10px] text-slate-400">{centerLabel}</span>
            <span className="max-w-[84px] break-words text-xs font-bold tabular-nums text-slate-900 dark:text-white">
              {centerValue}
            </span>
          </div>
        </div>

        <div className="w-full space-y-2">
          {segments.map((seg, i) => (
            <div key={i} className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                {seg.label}
              </span>
              <span className="font-bold tabular-nums text-slate-900 dark:text-white">{seg.display}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * 3. REUSABLE REPORT DATA TABLE (Search, Sort, Pagination, PerPage, Drawer)
 * ============================================================================ */
export const AnalyticsDataTable = memo(function AnalyticsDataTable({
  title,
  columns = [],
  rows = [],
  pagination = { page: 1, perPage: 15, total: 0, totalPages: 1 },
  search = '',
  onSearchChange,
  sortBy = '',
  sortDir = 'desc',
  onSortChange,
  onPageChange,
  onPerPageChange,
  onRowClick = null,
  loading = false,
  error = '',
  searchable = true,
}) {
  return (
    <div className={ANALYTICS_CARD}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
          <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            Total {Number(pagination.total || 0).toLocaleString('id-ID')} data ditemukan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {searchable && (
            <label className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5">
              <Search size={13} className="text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Cari data..."
                className="w-40 bg-transparent text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
            </label>
          )}
          <select
            value={pagination.perPage}
            onChange={(e) => onPerPageChange?.(Number(e.target.value))}
            aria-label="Baris per halaman"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            {[10, 15, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n} / hal
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2 py-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 py-10 text-center">
          <AlertTriangle size={20} className="text-rose-500" />
          <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
        </div>
      ) : !rows.length ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 py-12 text-center">
          <Inbox size={24} className="text-slate-300 dark:text-slate-600" />
          <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Tidak ada data pada filter & periode ini.
          </p>
        </div>
      ) : (
        <div className="max-h-[460px] overflow-auto rounded-xl border border-slate-200/70 dark:border-slate-800">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800/95 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} scope="col" className="border-b border-slate-200 dark:border-slate-700 px-3 py-2.5 whitespace-nowrap">
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSortChange?.(
                            col.key,
                            sortBy === col.key && sortDir === 'desc' ? 'asc' : 'desc'
                          )
                        }
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        {col.label}
                        <ArrowDownUp size={11} className={sortBy === col.key ? 'text-amber-600' : 'opacity-40'} />
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                ))}
                {onRowClick && (
                  <th scope="col" className="border-b border-slate-200 dark:border-slate-700 px-3 py-2.5 text-right">
                    Aksi
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row, idx) => (
                <tr
                  key={row.id ?? idx}
                  onClick={() => onRowClick?.(row)}
                  className={`transition-colors duration-150 ${
                    onRowClick
                      ? 'cursor-pointer hover:bg-amber-50/40 dark:hover:bg-slate-800/60'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  {columns.map((col) => {
                    const val = row[col.key];
                    let display = val ?? '-';
                    if (col.render) {
                      display = col.render(val, row);
                    } else if (col.type === 'currency') {
                      display = val === null || val === undefined ? '—' : money(val);
                    } else if (col.type === 'number') {
                      display = val === null || val === undefined ? '—' : Number(val).toLocaleString('id-ID');
                    }
                    return (
                      <td
                        key={col.key}
                        className={`px-3 py-2.5 whitespace-nowrap ${
                          col.type === 'currency' || col.type === 'number'
                            ? 'font-semibold tabular-nums text-slate-900 dark:text-white'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {display}
                      </td>
                    );
                  })}
                  {onRowClick && (
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRowClick(row);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        <Eye size={12} />
                        Detail
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="tabular-nums">
            Halaman {pagination.page} dari {pagination.totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange?.(pagination.page - 1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange?.(pagination.page + 1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * 4. REUSABLE SIDE DRAWER (300ms slide-in from right)
 * ============================================================================ */
export const AnalyticsDetailDrawer = memo(function AnalyticsDetailDrawer({
  open,
  title,
  subtitle = '',
  row = null,
  columns = [],
  onClose,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!open}
    >
      <div onClick={onClose} className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Detail Data'}
        className={`relative z-10 flex h-full w-full sm:w-[420px] flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">{title}</h3>
            {subtitle && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {row &&
            columns.map((col) => {
              const raw = row[col.key];
              const display =
                col.type === 'currency'
                  ? raw === null || raw === undefined
                    ? '—'
                    : money(raw)
                  : raw ?? '—';
              return (
                <div
                  key={col.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs"
                >
                  <span className="text-slate-500 dark:text-slate-400">{col.label}</span>
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-white text-right">
                    {display}
                  </span>
                </div>
              );
            })}
          {row?.notes && (
            <div className="rounded-xl border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
              <span className="font-semibold">Catatan:</span> {row.notes}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
});
