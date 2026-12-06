"use client";
/* eslint-disable @next/next/no-img-element */

import { memo, useMemo, useState } from 'react';
import {
  AlarmClock,
  AlertTriangle,
  Award,
  Banknote,
  Clock,
  CreditCard,
  DollarSign,
  Flame,
  LayoutGrid,
  QrCode,
  Receipt,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  XCircle,
} from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import {
  useStandardMorph,
  useSynchronizedReveal,
} from '@/features/admin/reports/chart-animation';

const PANEL =
  'flex h-full flex-col justify-between rounded-[18px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-[20px] shadow-sm transition-colors duration-150';

function fmtPct(v) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return '0%';
  return `${n.toFixed(1).replace(/\.0$/, '').replace('.', ',')}%`;
}

function fmtNum(v) {
  const n = Math.round(Number(v ?? 0));
  return Number.isFinite(n) ? n.toLocaleString('id-ID') : '0';
}

/* ============================================================================
 * ROW 1 LEFT (65%): PERFORMA BISNIS UTAMA
 * ============================================================================ */
const METRICS_META = [
  { id: 'revenue', label: 'Pendapatan', key: 'revenue', compKey: 'compareRevenue', isCurrency: true, icon: DollarSign },
  { id: 'orders', label: 'Transaksi', key: 'orders', compKey: 'compareOrders', isCurrency: false, suffix: ' trx', icon: Receipt },
  { id: 'customers', label: 'Pelanggan', key: 'customers', compKey: 'compareCustomers', isCurrency: false, suffix: ' org', icon: Users },
  { id: 'productsSold', label: 'Produk Terjual', key: 'productsSold', compKey: 'compareProductsSold', isCurrency: false, suffix: ' pcs', icon: ShoppingBag },
];

const PrimaryBusinessPerformance = memo(function PrimaryBusinessPerformance({
  kpis = {},
  trend = [],
  hasCompare = false,
  loading = false,
}) {
  const [activeMetric, setActiveMetric] = useState('revenue');
  const [hoverIdx, setHoverIdx] = useState(null);
  const reveal = useSynchronizedReveal(2000, !loading && trend.length > 0);

  const meta = METRICS_META.find((m) => m.id === activeMetric) || METRICS_META[0];
  const activeKpi = kpis[activeMetric] || { value: 0, deltaPct: null };

  const numTargets = useMemo(
    () => [Number(activeKpi.value || 0)],
    [activeKpi.value]
  );
  const [animMain] = useStandardMorph(numTargets, { initialDuration: 200, updateDuration: 300, ready: !loading });

  const formatMetricVal = (v) =>
    meta.isCurrency ? money(Math.round(v)) : `${fmtNum(v)}${meta.suffix || ''}`;

  const maxVal = Math.max(
    1,
    ...trend.map((p) => Number(p[meta.key] || 0)),
    ...(hasCompare ? trend.map((p) => Number(p[meta.compKey] || 0)) : [0])
  );

  const w = 680;
  const h = 230;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const coords = trend.map((p, i) => {
    const x = trend.length <= 1 ? padL + plotW / 2 : padL + (i / (trend.length - 1)) * plotW;
    const y = padT + plotH - (Math.max(0, Number(p[meta.key] || 0)) / maxVal) * plotH;
    return { x, y, raw: p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${padT + plotH} L ${coords[0].x.toFixed(1)} ${padT + plotH} Z`
      : '';

  const compCoords = hasCompare
    ? trend.map((p, i) => {
        const x = trend.length <= 1 ? padL + plotW / 2 : padL + (i / (trend.length - 1)) * plotW;
        const y = padT + plotH - (Math.max(0, Number(p[meta.compKey] || 0)) / maxVal) * plotH;
        return { x, y };
      })
    : [];
  const compPath = compCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  const hovered = hoverIdx !== null ? coords[hoverIdx] : null;
  const labelStep = Math.max(1, Math.ceil(trend.length / 8));

  return (
    <div className={PANEL}>
      <div>
        {/* Header + 4 Metric Buttons */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Performa Bisnis Utama
            </h3>
            <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
              <span className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white sm:text-3xl">
                {formatMetricVal(animMain)}
              </span>
              {hasCompare && activeKpi.deltaPct !== null && activeKpi.deltaPct !== undefined && (
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    activeKpi.deltaPct === 0
                      ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      : activeKpi.deltaPct > 0
                      ? 'bg-[#ECFDF5] text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400'
                      : 'bg-rose-50 text-[#DC2626] dark:bg-rose-950/60 dark:text-rose-400'
                  }`}
                >
                  {activeKpi.deltaPct > 0 ? <TrendingUp size={11} /> : activeKpi.deltaPct < 0 ? <TrendingDown size={11} /> : null}
                  {activeKpi.deltaPct > 0 ? '+' : ''}
                  {fmtPct(activeKpi.deltaPct)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {METRICS_META.map((m) => {
              const Icon = m.icon;
              const isAct = activeMetric === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { setActiveMetric(m.id); setHoverIdx(null); }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-all duration-200 active:scale-[0.97] active:duration-100 ${
                    isAct
                      ? 'border-transparent bg-gradient-to-r from-[#059669] to-[#047857] text-white shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:-translate-y-[2px] hover:border-emerald-300 hover:bg-[#ECFDF5] hover:text-[#059669]'
                  }`}
                >
                  <Icon size={12} />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 Secondary Stats */}
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {METRICS_META.filter((m) => m.id !== activeMetric).map((m) => {
            const val = Number(kpis[m.id]?.value || 0);
            return (
              <div
                key={m.id}
                className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2"
              >
                <span className="block text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                  {m.label}
                </span>
                <span className="mt-0.5 block truncate text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                  {m.isCurrency ? money(val) : `${fmtNum(val)}${m.suffix || ''}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Area Chart */}
      <div className="relative mt-4">
        {hovered && (
          <div className="pointer-events-none absolute right-2 top-0 z-10 rounded-lg bg-slate-900 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white shadow-md transition-opacity duration-150">
            {hovered.raw.label}: {formatMetricVal(hovered.raw[meta.key] || 0)}
            {hasCompare && hovered.raw[meta.compKey] !== null && (
              <span className="ml-2 text-blue-300">
                (vs {formatMetricVal(hovered.raw[meta.compKey] || 0)})
              </span>
            )}
          </div>
        )}

        {!trend.length ? (
          <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
            Belum ada data tren pada periode ini.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="h-56 w-full"
            onMouseLeave={() => setHoverIdx(null)}
            role="img"
            aria-label={`Grafik ${meta.label}`}
          >
            <defs>
              <linearGradient id="summaryEmeraldArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#059669" stopOpacity="0.30" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0.01" />
              </linearGradient>
              <clipPath id="summaryAreaReveal">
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

            <g clipPath="url(#summaryAreaReveal)">
              {compPath && (
                <path d={compPath} fill="none" stroke="#2563EB" strokeWidth="2" strokeDasharray="5 4" />
              )}
              {areaPath && <path d={areaPath} fill="url(#summaryEmeraldArea)" />}
              {linePath && <path d={linePath} fill="none" stroke="#059669" strokeWidth="2.5" />}

              {coords.map((c, i) => (
                <circle
                  key={i}
                  cx={c.x}
                  cy={c.y}
                  r={hoverIdx === i ? 4.5 : 2.5}
                  fill="#059669"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              ))}
            </g>

            {coords.map((c, i) => (
              <g key={i} onMouseEnter={() => setHoverIdx(i)} className="cursor-pointer">
                <rect
                  x={c.x - Math.max(8, plotW / Math.max(1, trend.length) / 2)}
                  y={padT}
                  width={Math.max(16, plotW / Math.max(1, trend.length))}
                  height={plotH}
                  fill="transparent"
                />
                {i % labelStep === 0 && (
                  <text x={c.x} y={h - 6} textAnchor="middle" className="fill-slate-400 text-[10px] tabular-nums">
                    {c.raw.label}
                  </text>
                )}
              </g>
            ))}
          </svg>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * ROW 1 RIGHT (35%): RINGKASAN KEUANGAN (ONLY 2 INDICATORS)
 * ============================================================================ */
const FinancialSummaryPanel = memo(function FinancialSummaryPanel({ kpis = {}, loading = false }) {
  const rev = Number(kpis.revenue?.value || 0);
  const aov = Number(kpis.aov?.value || 0);
  const targets = useMemo(() => [rev, aov], [rev, aov]);
  const [animRev, animAov] = useStandardMorph(targets, { initialDuration: 200, updateDuration: 300, ready: !loading });

  return (
    <div className={PANEL}>
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Ringkasan Keuangan</h3>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          Indikator keuangan utama periode terpilih
        </p>
      </div>

      <div className="my-auto space-y-3.5 py-3">
        {/* A. Pendapatan */}
        <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-900/50 bg-[#ECFDF5]/70 dark:bg-emerald-950/30 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#047857] dark:text-emerald-300">
              Pendapatan
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#059669] text-white shadow-xs">
              <Wallet size={16} aria-hidden="true" />
            </span>
          </div>
          <p className="font-display mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {money(Math.round(animRev))}
          </p>
          <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
            Total pendapatan lunas aktual
          </p>
        </div>

        {/* B. Rata-rata Transaksi */}
        <div className="rounded-2xl border border-blue-200/70 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#2563EB] dark:text-blue-300">
              Rata-rata Transaksi
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-xs">
              <CreditCard size={16} aria-hidden="true" />
            </span>
          </div>
          <p className="font-display mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {money(Math.round(animAov))}
          </p>
          <p className="mt-1 text-[11px] text-blue-700/80 dark:text-blue-300/80">
            Pendapatan dibagi transaksi berhasil
          </p>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * ROW 2 LEFT (50%): DISTRIBUSI JENIS PESANAN
 * ============================================================================ */
const OrderTypePanel = memo(function OrderTypePanel({ orderTypes = [], totalOrders = 0, loading = false }) {
  const [hoverKey, setHoverKey] = useState(null);
  const reveal = useSynchronizedReveal(2000, !loading && totalOrders > 0);
  const dine = orderTypes[0] || { label: 'Dine In', count: 0, pct: 0 };
  const take = orderTypes[1] || { label: 'Takeaway', count: 0, pct: 0 };
  const clipRight = Math.max(0, Math.min(100, (1 - reveal) * 100));

  return (
    <div className={PANEL}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Distribusi Jenis Pesanan</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Pesanan berhasil (tidak termasuk dibatalkan)</p>
        </div>
        <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-bold tabular-nums text-slate-900 dark:text-white">
          {fmtNum(totalOrders)} Order
        </span>
      </div>

      {totalOrders <= 0 ? (
        <div className="my-auto flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
          Belum ada pesanan valid pada periode ini.
        </div>
      ) : (
        <div className="my-auto space-y-4 pt-3">
          <div className="relative">
            {hoverKey && (
              <div className="mb-1.5 text-right text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200 transition-opacity duration-150">
                {hoverKey === 'dine'
                  ? `Dine In: ${fmtNum(dine.count)} Order (${fmtPct(dine.pct)})`
                  : `Takeaway: ${fmtNum(take.count)} Order (${fmtPct(take.pct)})`}
              </div>
            )}
            <div className="flex h-10 w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <div
                className="flex h-full w-full gap-1.5"
                style={{ clipPath: `inset(0 ${clipRight.toFixed(2)}% 0 0)` }}
              >
                {dine.pct > 0 && (
                  <div
                    onMouseEnter={() => setHoverKey('dine')}
                    onMouseLeave={() => setHoverKey(null)}
                    style={{ width: `${dine.pct}%` }}
                    className="flex items-center justify-center rounded-lg bg-gradient-to-r from-[#059669] to-[#047857] text-xs font-bold tabular-nums text-white"
                  >
                    {dine.pct >= 15 ? fmtPct(dine.pct) : ''}
                  </div>
                )}
                {take.pct > 0 && (
                  <div
                    onMouseEnter={() => setHoverKey('take')}
                    onMouseLeave={() => setHoverKey(null)}
                    style={{ width: `${take.pct}%` }}
                    className="flex items-center justify-center rounded-lg bg-gradient-to-r from-[#3B82F6] to-[#2563EB] text-xs font-bold tabular-nums text-white"
                  >
                    {take.pct >= 15 ? fmtPct(take.pct) : ''}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-200/60 dark:border-emerald-900/50 bg-[#ECFDF5]/60 dark:bg-emerald-950/30 p-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">Dine In</span>
              </div>
              <p className="mt-1 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {fmtNum(dine.count)} Order ({fmtPct(dine.pct)})
              </p>
            </div>
            <div className="rounded-xl border border-blue-200/60 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/30 p-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">Takeaway</span>
              </div>
              <p className="mt-1 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {fmtNum(take.count)} Order ({fmtPct(take.pct)})
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * ROW 2 RIGHT (50%): DISTRIBUSI METODE PEMBAYARAN (Cash & QRIS only)
 * ============================================================================ */
const PaymentMethodPanel = memo(function PaymentMethodPanel({ payments = [], loading = false }) {
  const cash = payments[0] || { method: 'Cash', amount: 0, count: 0, pct: 0 };
  const qris = payments[1] || { method: 'QRIS', amount: 0, count: 0, pct: 0 };
  const totalAmount = Number(cash.amount || 0) + Number(qris.amount || 0);
  const reveal = useSynchronizedReveal(2000, !loading && totalAmount > 0);

  const r = 56;
  const c = 2 * Math.PI * r;
  const hasBoth = cash.pct > 0 && qris.pct > 0;
  const gap = hasBoth ? 4 : 0;
  const usable = c - (hasBoth ? gap * 2 : 0);
  const cashLen = (cash.pct / 100) * usable;
  const qrisLen = (qris.pct / 100) * usable;
  const revealed = c * reveal;

  return (
    <div className={PANEL}>
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Distribusi Metode Pembayaran</h3>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Cash &amp; QRIS (kontribusi nominal lunas)</p>
      </div>

      <div className="my-auto flex flex-col items-center gap-5 pt-3 sm:flex-row">
        <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
          <svg viewBox="0 0 160 160" className="h-40 w-40 -rotate-90">
            <circle cx="80" cy="80" r={r} fill="none" strokeWidth="16" className="stroke-slate-100 dark:stroke-slate-800" />
            {totalAmount > 0 && (
              <>
                <circle
                  cx="80"
                  cy="80"
                  r={r}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="16"
                  strokeDasharray={`${Math.min(cashLen, revealed)} ${c}`}
                  strokeDashoffset={0}
                />
                <circle
                  cx="80"
                  cy="80"
                  r={r}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="16"
                  strokeDasharray={`${Math.max(0, Math.min(qrisLen, revealed - (cashLen + gap)))} ${c}`}
                  strokeDashoffset={-(cashLen + gap)}
                />
              </>
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            <span className="text-[10px] text-slate-400">Total Bayar</span>
            <span className="max-w-[92px] break-words text-xs font-bold tabular-nums text-slate-900 dark:text-white">
              {money(totalAmount)}
            </span>
          </div>
        </div>

        <div className="w-full space-y-2.5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/60 dark:border-emerald-900/50 bg-[#ECFDF5]/60 dark:bg-emerald-950/30 p-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#059669] text-white">
                <Banknote size={15} />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Cash</p>
                <p className="text-[11px] tabular-nums text-slate-500">{fmtNum(cash.count)} transaksi</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">{money(cash.amount)}</p>
              <p className="text-[11px] font-semibold tabular-nums text-[#059669]">{fmtPct(cash.pct)}</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-200/60 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/30 p-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
                <QrCode size={15} />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">QRIS</p>
                <p className="text-[11px] tabular-nums text-slate-500">{fmtNum(qris.count)} transaksi</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">{money(qris.amount)}</p>
              <p className="text-[11px] font-semibold tabular-nums text-[#2563EB]">{fmtPct(qris.pct)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * ROW 3: TOP 5 MENU TERLARIS (50%) & 5 MENU KURANG DIMINATI (50%)
 * ============================================================================ */
const MenuRankListPanel = memo(function MenuRankListPanel({
  title,
  subtitle = '',
  items = [],
  variant = 'top',
  loading = false,
}) {
  const reveal = useSynchronizedReveal(2000, !loading && items.length > 0);
  const maxQty = Math.max(1, ...items.map((i) => Number(i.qty || 0)));
  const isTop = variant === 'top';

  return (
    <div className={PANEL}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        {isTop ? (
          <Award size={16} className="text-[#059669]" />
        ) : (
          <TrendingDown size={16} className="text-[#DC2626]" />
        )}
      </div>

      {!items.length ? (
        <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
          Belum ada data menu pada periode ini.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const pct = (Number(item.qty || 0) / maxQty) * 100 * reveal;
            return (
              <div key={item.name} className="flex items-center gap-3">
                <span
                  className={`w-5 shrink-0 text-xs font-bold tabular-nums ${
                    isTop ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {String(item.rank ?? idx + 1).padStart(2, '0')}
                </span>
                {item.image ? (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-1">
                    <img src={item.image} alt={item.name} className="h-full w-full object-contain" />
                  </div>
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-400">
                    <Utensils size={15} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-slate-800 dark:text-slate-100">{item.name}</span>
                    <span className="shrink-0 font-bold tabular-nums text-slate-700 dark:text-slate-200">
                      {fmtNum(item.qty)} pcs
                      {isTop && item.revenue > 0 ? ` · ${money(item.revenue)}` : ''}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(item.qty > 0 ? 4 : 0, pct)}%`,
                        background: isTop
                          ? 'linear-gradient(90deg, #059669 0%, #34D399 100%)'
                          : 'linear-gradient(90deg, #DC2626 0%, #FCA5A5 100%)',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * ROW 4 LEFT (65%): HEATMAP JAM KERAMAIAN
 * ============================================================================ */
const LEVEL_CLASSES = [
  'bg-slate-100 dark:bg-slate-800/70 text-slate-400',
  'bg-[#ECFDF5] dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300',
  'bg-emerald-200 dark:bg-emerald-800/60 text-emerald-900 dark:text-emerald-100',
  'bg-[#059669] text-white',
  'bg-[#047857] text-white',
];

const CrowdHeatmapPanel = memo(function CrowdHeatmapPanel({ heatmap = {}, loading = false }) {
  const rows = heatmap.rows || [];
  const summary = heatmap.summary || {};
  const [hoverCell, setHoverCell] = useState(null);
  const reveal = useSynchronizedReveal(2000, !loading && rows.length > 0);

  return (
    <div className={PANEL}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
            <Flame size={15} className="text-[#059669]" />
            Heatmap Jam Keramaian (WIB)
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Intensitas pesanan per jam operasional (dinormalisasi jumlah hari)
          </p>
        </div>

        {hoverCell && (
          <div className="rounded-lg bg-slate-900 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white shadow-md transition-opacity duration-150">
            {hoverCell.dayName} · {hoverCell.range}: {hoverCell.orders} order (avg {hoverCell.avgOrders}/hr · {money(hoverCell.revenue)})
          </div>
        )}
      </div>

      {/* Summary Pills */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: 'Hari Teramai', val: summary.busiestDay || '—' },
          { label: 'Jam Teramai', val: summary.busiestHour || '—' },
          { label: 'Hari Tersepi', val: summary.quietestDay || '—' },
          { label: 'Jam Tersepi', val: summary.quietestHour || '—' },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-2.5 py-1.5">
            <span className="block text-[10px] text-slate-500 dark:text-slate-400">{s.label}</span>
            <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">{s.val}</span>
          </div>
        ))}
      </div>

      {/* Matrix */}
      <div className="mt-3 overflow-x-auto">
        <div className="min-w-[540px] space-y-1">
          <div className="grid grid-cols-[64px_repeat(15,minmax(0,1fr))] gap-1 text-center text-[9.5px] tabular-nums text-slate-400">
            <span />
            {Array.from({ length: 15 }, (_, i) => i + 9).map((hr) => (
              <span key={hr}>{String(hr).padStart(2, '0')}</span>
            ))}
          </div>

          {rows.map((row, rIdx) => (
            <div key={row.dayIndex} className="grid grid-cols-[64px_repeat(15,minmax(0,1fr))] items-center gap-1">
              <span className="truncate text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {row.dayName}
              </span>
              {row.cells.map((cell, cIdx) => {
                const delayFrac = ((rIdx * 15 + cIdx) / Math.max(1, rows.length * 15));
                const cellOpacity = reveal > delayFrac * 0.6 ? 1 : 0;
                return (
                  <button
                    key={cell.hour}
                    type="button"
                    onMouseEnter={() => setHoverCell({ ...cell, dayName: row.dayName })}
                    onMouseLeave={() => setHoverCell(null)}
                    aria-label={`${row.dayName} ${cell.range}: ${cell.orders} pesanan`}
                    style={{ opacity: cellOpacity, transition: 'opacity 300ms ease, transform 150ms ease' }}
                    className={`h-6 rounded-md text-[9.5px] font-bold tabular-nums hover:scale-110 focus:outline-none ${LEVEL_CLASSES[cell.level] || LEVEL_CLASSES[0]}`}
                  >
                    {cell.orders > 0 ? cell.orders : ''}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
        <span>Sepi</span>
        {LEVEL_CLASSES.map((cls, i) => (
          <span key={i} className={`h-3 w-3 rounded-sm ${cls}`} />
        ))}
        <span>Sangat Ramai</span>
      </div>
    </div>
  );
});

/* ============================================================================
 * ROW 4 RIGHT (35%): RINGKASAN OPERASIONAL (2x2 GRID)
 * ============================================================================ */
const OperationalMiniPanel = memo(function OperationalMiniPanel({ operational = {} }) {
  const cards = [
    {
      key: 'cancelled',
      label: 'Pesanan Dibatalkan',
      value: `${fmtNum(operational.cancelledCount || 0)} Order`,
      sub: 'Status CANCELLED',
      icon: XCircle,
      boxClass: 'border-rose-200/70 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/30',
      iconClass: 'bg-rose-100 dark:bg-rose-900/60 text-[#DC2626] dark:text-rose-400',
    },
    {
      key: 'occupancy',
      label: 'Okupansi Meja',
      value:
        operational.historicalOccupancyPct !== null && operational.historicalOccupancyPct !== undefined
          ? fmtPct(operational.historicalOccupancyPct)
          : 'Data Belum Tersedia',
      sub: 'Berdasarkan log penggunaan meja',
      icon: LayoutGrid,
      boxClass: 'border-blue-200/70 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/30',
      iconClass: 'bg-blue-100 dark:bg-blue-900/60 text-[#2563EB] dark:text-blue-400',
    },
    {
      key: 'service',
      label: 'Rata-rata Pelayanan',
      value:
        operational.avgServiceMin !== null && operational.avgServiceMin !== undefined
          ? `${String(operational.avgServiceMin).replace('.', ',')} mnt`
          : 'Data Belum Tersedia',
      sub: 'Dibuat s/d selesai',
      icon: Clock,
      boxClass: 'border-emerald-200/70 dark:border-emerald-900/50 bg-[#ECFDF5]/60 dark:bg-emerald-950/30',
      iconClass: 'bg-emerald-100 dark:bg-emerald-900/60 text-[#059669] dark:text-emerald-400',
    },
    {
      key: 'late',
      label: 'Pesanan Terlambat',
      value:
        operational.lateOrdersCount !== null && operational.lateOrdersCount !== undefined
          ? `${fmtNum(operational.lateOrdersCount)} Order`
          : 'Data Belum Tersedia',
      sub: `Target ≤ ${operational.completionTargetMin || 15} menit`,
      icon: AlarmClock,
      boxClass: 'border-rose-200/70 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/30',
      iconClass: 'bg-rose-100 dark:bg-rose-900/60 text-[#DC2626] dark:text-rose-400',
    },
  ];

  return (
    <div className={PANEL}>
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Ringkasan Operasional</h3>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Indikator kualitas layanan &amp; kendala</p>
      </div>

      <div className="my-auto grid grid-cols-2 gap-2.5 pt-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.key} className={`flex flex-col justify-between rounded-2xl border p-3 ${c.boxClass}`}>
              <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${c.iconClass}`}>
                <Icon size={15} />
              </span>
              <div className="mt-2.5">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{c.label}</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{c.value}</p>
                <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400">{c.sub}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

export const AnalyticsSummaryView = memo(function AnalyticsSummaryView({
  data,
  hasCompare = false,
  loading = false,
  error = '',
}) {
  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[13fr_7fr]">
          <div className="h-80 animate-pulse rounded-[18px] bg-slate-100 dark:bg-slate-800" />
          <div className="h-80 animate-pulse rounded-[18px] bg-slate-100 dark:bg-slate-800" />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-56 animate-pulse rounded-[18px] bg-slate-100 dark:bg-slate-800" />
          <div className="h-56 animate-pulse rounded-[18px] bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className={`${PANEL} items-center justify-center py-12 text-center`}>
        <AlertTriangle size={22} className="text-[#DC2626]" />
        <p className="mt-2 text-xs font-medium text-[#DC2626]">{error}</p>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const totalOrders = Number(kpis.orders?.value || 0);

  return (
    <div className="space-y-4">
      {/* BARIS 1: Performa Bisnis Utama (65%) + Ringkasan Keuangan (35%) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[13fr_7fr]">
        <PrimaryBusinessPerformance
          kpis={kpis}
          trend={data?.trend || []}
          hasCompare={hasCompare}
          loading={loading}
        />
        <FinancialSummaryPanel kpis={kpis} loading={loading} />
      </div>

      {/* BARIS 2: Distribusi Jenis Pesanan (50%) + Distribusi Metode Pembayaran (50%) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <OrderTypePanel orderTypes={data?.orderTypes || []} totalOrders={totalOrders} loading={loading} />
        <PaymentMethodPanel payments={data?.payments || []} loading={loading} />
      </div>

      {/* BARIS 3: Top 5 Menu Terlaris (50%) + 5 Menu Kurang Diminati (50%) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MenuRankListPanel
          title="Top 5 Menu Terlaris"
          subtitle="Berdasarkan jumlah terjual & harga historis"
          items={data?.topMenus || []}
          variant="top"
          loading={loading}
        />
        <MenuRankListPanel
          title="5 Menu Kurang Diminati"
          subtitle="Menu aktif & tersedia dengan penjualan terendah"
          items={data?.lowMenus || []}
          variant="low"
          loading={loading}
        />
      </div>

      {/* BARIS 4: Heatmap Jam Keramaian (65%) + Ringkasan Operasional (35%) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[13fr_7fr]">
        <CrowdHeatmapPanel heatmap={data?.heatmap || {}} loading={loading} />
        <OperationalMiniPanel operational={data?.operational || {}} />
      </div>
    </div>
  );
});
