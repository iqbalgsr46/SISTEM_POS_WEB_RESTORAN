"use client";

import { memo, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  QrCode,
  Settings2,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import { useStandardMorph } from '@/features/admin/reports/chart-animation';

const CARD_SHELL =
  'flex h-full flex-col justify-between rounded-[18px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-[20px] shadow-sm transition-colors duration-150';

function formatPct(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0%';
  return `${num.toFixed(1).replace(/\.0$/, '').replace('.', ',')}%`;
}

function CardSkeleton({ title }) {
  return (
    <div className={CARD_SHELL} aria-busy="true" aria-label={`Memuat ${title}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="h-4 w-40 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
        <div className="h-5 w-16 animate-pulse rounded-full bg-slate-100 dark:bg-slate-800" />
      </div>
      <div className="my-6 space-y-4">
        <div className="h-10 w-28 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
      </div>
      <div className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-3">
        <div className="h-8 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        <div className="h-8 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
      </div>
    </div>
  );
}

/* ============================================================================
 * 1. DISTRIBUSI JENIS PESANAN (Segmented Horizontal Bar Chart)
 * ============================================================================ */
export const OrderTypeDistributionCard = memo(function OrderTypeDistributionCard({
  dineVsTake,
  loading = false,
  error = '',
  revealProgress = 1,
  ready = true,
}) {
  const [hoveredKey, setHoveredKey] = useState(null);

  const dineCount = Math.max(0, Number(dineVsTake?.dineIn?.count || 0));
  const takeCount = Math.max(0, Number(dineVsTake?.takeaway?.count || 0));
  const totalOrders = Math.max(0, Number(dineVsTake?.totalOrders ?? dineCount + takeCount));
  const dinePct = totalOrders > 0 ? (dineCount / totalOrders) * 100 : 0;
  const takePct = totalOrders > 0 ? (takeCount / totalOrders) * 100 : 0;

  const numTargets = useMemo(
    () => [totalOrders, dineCount, takeCount, dinePct, takePct],
    [totalOrders, dineCount, takeCount, dinePct, takePct]
  );
  const [animTotal, animDineCount, animTakeCount, animDinePct, animTakePct] = useStandardMorph(numTargets, {
    initialDuration: 200,
    updateDuration: 300,
    ready,
  });

  const barTargets = useMemo(() => [dinePct, takePct], [dinePct, takePct]);
  const [barDinePct, barTakePct] = useStandardMorph(barTargets, {
    initialDuration: 0,
    updateDuration: 300,
    ready,
  });

  if (loading && !ready) {
    return <CardSkeleton title="Distribusi Jenis Pesanan" />;
  }

  const hasBoth = barDinePct > 0.5 && barTakePct > 0.5;
  const clipRight = Math.max(0, Math.min(100, (1 - revealProgress) * 100));

  return (
    <div className={CARD_SHELL}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
            Distribusi Jenis Pesanan
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Komposisi pesanan aktual hari ini
          </p>
        </div>
        <span className="inline-flex items-center rounded-full border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
          {totalOrders > 0 ? `${Math.round(animTotal)} Order` : '0 Order'}
        </span>
      </div>

      {/* Main KPI & Segmented Bar */}
      <div className="my-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <span className="font-display text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {Math.round(animTotal)}
            </span>
            <span className="ml-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Pesanan
            </span>
          </div>
          {hoveredKey && totalOrders > 0 && (
            <span className="rounded-md bg-slate-900 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white transition-opacity duration-150">
              {hoveredKey === 'dine_in'
                ? `Dine In: ${Math.round(animDineCount)} (${formatPct(animDinePct)})`
                : `Takeaway: ${Math.round(animTakeCount)} (${formatPct(animTakePct)})`}
            </span>
          )}
        </div>

        {/* Segmented Horizontal Bar */}
        <div className="mt-3">
          {error && totalOrders === 0 ? (
            <div className="flex h-11 items-center justify-center rounded-xl border border-dashed border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 text-xs text-rose-600 dark:text-rose-400">
              Data jenis pesanan belum tersedia.
            </div>
          ) : totalOrders <= 0 ? (
            <div className="flex h-11 items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-400">
              Belum ada pesanan tercatat
            </div>
          ) : (
            <div
              className="relative flex h-11 w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1"
              role="img"
              aria-label={`Dine In ${formatPct(dinePct)}, Takeaway ${formatPct(takePct)}`}
            >
              <div
                className={`flex h-full w-full items-stretch ${hasBoth ? 'gap-1.5' : ''}`}
                style={{
                  clipPath: `inset(0 ${clipRight.toFixed(2)}% 0 0)`,
                  willChange: revealProgress < 1 ? 'clip-path' : 'auto',
                }}
              >
                {barDinePct > 0.2 && (
                  <div
                    onMouseEnter={() => setHoveredKey('dine_in')}
                    onMouseLeave={() => setHoveredKey(null)}
                    className="flex h-full items-center justify-center rounded-lg px-2 transition-[filter] duration-150 hover:brightness-105"
                    style={{
                      width: `${barDinePct}%`,
                      background: 'linear-gradient(90deg, #F59E0B 0%, #FFB000 55%, #FCD34D 100%)',
                    }}
                  >
                    {barDinePct >= 16 && (
                      <span className="truncate text-xs font-bold tabular-nums text-slate-950">
                        {formatPct(animDinePct)}
                      </span>
                    )}
                  </div>
                )}

                {barTakePct > 0.2 && (
                  <div
                    onMouseEnter={() => setHoveredKey('takeaway')}
                    onMouseLeave={() => setHoveredKey(null)}
                    className="flex h-full items-center justify-center rounded-lg px-2 transition-[filter] duration-150 hover:brightness-105"
                    style={{
                      width: `${barTakePct}%`,
                      background: 'linear-gradient(90deg, #0F766E 0%, #0D9488 55%, #14B8A6 100%)',
                    }}
                  >
                    {barTakePct >= 16 && (
                      <span className="truncate text-xs font-bold tabular-nums text-white">
                        {formatPct(animTakePct)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Category Details separated by thin divider */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-1">
        <div
          onMouseEnter={() => setHoveredKey('dine_in')}
          onMouseLeave={() => setHoveredKey(null)}
          className="flex items-center justify-between gap-3 py-2.5 transition-colors duration-150 rounded-lg px-1.5 -mx-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40">
              <Utensils size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Dine In</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Makan di Tempat</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
              {Math.round(animDineCount)} Order
            </p>
            <p className="text-[11px] font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              {formatPct(animDinePct)}
            </p>
          </div>
        </div>

        <div
          onMouseEnter={() => setHoveredKey('takeaway')}
          onMouseLeave={() => setHoveredKey(null)}
          className="flex items-center justify-between gap-3 py-2.5 transition-colors duration-150 rounded-lg px-1.5 -mx-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 border border-teal-200/60 dark:border-teal-800/40">
              <ShoppingBag size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Takeaway</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Bawa Pulang</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
              {Math.round(animTakeCount)} Order
            </p>
            <p className="text-[11px] font-semibold tabular-nums text-teal-600 dark:text-teal-400">
              {formatPct(animTakePct)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * 2. DISTRIBUSI METODE PEMBAYARAN (Financial Donut Chart + Breakdown)
 * ============================================================================ */
export const PaymentMethodDistributionCard = memo(function PaymentMethodDistributionCard({
  paymentMethods,
  loading = false,
  error = '',
  revealProgress = 1,
  ready = true,
}) {
  const [hoveredMethod, setHoveredMethod] = useState(null);

  const items = paymentMethods?.items || [];
  const cashItem = items.find((i) => String(i.method).toUpperCase() === 'CASH');
  const qrisItem = items.find((i) => String(i.method).toUpperCase() === 'QRIS');

  const cashAmount = Math.max(0, Number(cashItem?.amount || 0));
  const cashCount = Math.max(0, Number(cashItem?.count || 0));
  const qrisAmount = Math.max(0, Number(qrisItem?.amount || 0));
  const qrisCount = Math.max(0, Number(qrisItem?.count || 0));

  const totalAmount = cashAmount + qrisAmount;
  const totalCount = cashCount + qrisCount;
  const cashPct = totalAmount > 0 ? (cashAmount / totalAmount) * 100 : 0;
  const qrisPct = totalAmount > 0 ? (qrisAmount / totalAmount) * 100 : 0;

  const numTargets = useMemo(
    () => [totalAmount, totalCount, cashAmount, cashCount, cashPct, qrisAmount, qrisCount, qrisPct],
    [totalAmount, totalCount, cashAmount, cashCount, cashPct, qrisAmount, qrisCount, qrisPct]
  );
  const [
    animTotalAmount,
    animTotalCount,
    animCashAmount,
    animCashCount,
    animCashPct,
    animQrisAmount,
    animQrisCount,
    animQrisPct,
  ] = useStandardMorph(numTargets, {
    initialDuration: 200,
    updateDuration: 300,
    ready,
  });

  const arcTargets = useMemo(() => [cashPct, qrisPct], [cashPct, qrisPct]);
  const [arcCashPct, arcQrisPct] = useStandardMorph(arcTargets, {
    initialDuration: 0,
    updateDuration: 300,
    ready,
  });

  if (loading && !ready) {
    return <CardSkeleton title="Distribusi Metode Pembayaran" />;
  }

  const radius = 64;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;
  const hasBoth = arcCashPct > 0.5 && arcQrisPct > 0.5;
  const gap = hasBoth ? 4 : 0;
  const usableC = circumference - (hasBoth ? gap * 2 : 0);

  const cashLen = (arcCashPct / 100) * usableC;
  const qrisLen = (arcQrisPct / 100) * usableC;
  const revealedC = circumference * revealProgress;

  const cashDrawn = Math.min(cashLen, revealedC);
  const qrisStartOffset = cashLen + gap;
  const qrisDrawn = Math.max(0, Math.min(qrisLen, revealedC - qrisStartOffset));

  const polarPoint = (fractionFrom12) => {
    const angle = -Math.PI / 2 + fractionFrom12 * 2 * Math.PI;
    return {
      x: 90 + radius * Math.cos(angle),
      y: 90 + radius * Math.sin(angle),
    };
  };

  const cashMidFrac = (cashLen / 2) / circumference;
  const qrisMidFrac = (qrisStartOffset + qrisLen / 2) / circumference;
  const cashLabelPos = polarPoint(cashMidFrac);
  const qrisLabelPos = polarPoint(qrisMidFrac);

  const totalFormatted = money(Math.round(animTotalAmount));
  const centerFontClass =
    totalFormatted.length > 13
      ? 'text-xs'
      : totalFormatted.length > 10
      ? 'text-[13px]'
      : 'text-sm';

  const tooltipData =
    hoveredMethod === 'CASH'
      ? {
          label: 'Cash',
          amount: money(Math.round(animCashAmount)),
          count: Math.round(animCashCount),
          pct: formatPct(animCashPct),
          dot: '#10B981',
        }
      : hoveredMethod === 'QRIS'
      ? {
          label: 'QRIS',
          amount: money(Math.round(animQrisAmount)),
          count: Math.round(animQrisCount),
          pct: formatPct(animQrisPct),
          dot: '#2563EB',
        }
      : null;

  return (
    <div className={CARD_SHELL}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
            Distribusi Metode Pembayaran
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Berdasarkan nominal lunas (Cash & QRIS)
          </p>
        </div>
      </div>

      {/* Financial Donut Chart */}
      <div className="relative my-3 flex items-center justify-center">
        {error && totalAmount === 0 ? (
          <div className="flex h-44 w-full items-center justify-center rounded-xl border border-dashed border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 text-xs text-rose-600 dark:text-rose-400">
            Data pembayaran belum tersedia.
          </div>
        ) : (
          <div className="relative flex h-44 w-44 items-center justify-center">
            <svg viewBox="0 0 180 180" className="h-44 w-44" role="img" aria-label="Distribusi Metode Pembayaran">
              <defs>
                <linearGradient id="cashEmeraldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#34D399" />
                  <stop offset="100%" stopColor="#047857" />
                </linearGradient>
                <linearGradient id="qrisRoyalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#60A5FA" />
                  <stop offset="100%" stopColor="#1D4ED8" />
                </linearGradient>
              </defs>

              <circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                className="stroke-slate-100 dark:stroke-slate-800"
                strokeWidth={strokeWidth}
              />

              <g transform="rotate(-90 90 90)">
                {totalAmount > 0 && cashDrawn > 0 && (
                  <circle
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke="url(#cashEmeraldGrad)"
                    strokeWidth={hoveredMethod === 'CASH' ? strokeWidth + 2 : strokeWidth}
                    strokeLinecap="butt"
                    strokeDasharray={`${cashDrawn} ${Math.max(0, circumference - cashDrawn)}`}
                    strokeDashoffset={0}
                    className="cursor-pointer transition-[stroke-width,opacity] duration-150"
                    opacity={hoveredMethod === 'QRIS' ? 0.55 : 1}
                    onMouseEnter={() => setHoveredMethod('CASH')}
                    onMouseLeave={() => setHoveredMethod(null)}
                  />
                )}

                {totalAmount > 0 && qrisDrawn > 0 && (
                  <circle
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke="url(#qrisRoyalGrad)"
                    strokeWidth={hoveredMethod === 'QRIS' ? strokeWidth + 2 : strokeWidth}
                    strokeLinecap="butt"
                    strokeDasharray={`${qrisDrawn} ${Math.max(0, circumference - qrisDrawn)}`}
                    strokeDashoffset={-qrisStartOffset}
                    className="cursor-pointer transition-[stroke-width,opacity] duration-150"
                    opacity={hoveredMethod === 'CASH' ? 0.55 : 1}
                    onMouseEnter={() => setHoveredMethod('QRIS')}
                    onMouseLeave={() => setHoveredMethod(null)}
                  />
                )}
              </g>

              {/* Percentage labels on sectors when space permits */}
              {totalAmount > 0 && arcCashPct >= 14 && revealProgress > cashMidFrac + 0.08 && (
                <text
                  x={cashLabelPos.x}
                  y={cashLabelPos.y + 3.5}
                  textAnchor="middle"
                  className="pointer-events-none fill-white text-[9.5px] font-bold tabular-nums"
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.35)' }}
                >
                  {Math.round(animCashPct)}%
                </text>
              )}
              {totalAmount > 0 && arcQrisPct >= 14 && revealProgress > qrisMidFrac + 0.08 && (
                <text
                  x={qrisLabelPos.x}
                  y={qrisLabelPos.y + 3.5}
                  textAnchor="middle"
                  className="pointer-events-none fill-white text-[9.5px] font-bold tabular-nums"
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.35)' }}
                >
                  {Math.round(animQrisPct)}%
                </text>
              )}
            </svg>

            {/* Center Info */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <span className="text-[10px] font-medium text-slate-400 dark:text-slate-400">
                Total Pembayaran
              </span>
              <span
                className={`mt-0.5 max-w-[104px] break-words font-bold tabular-nums leading-tight text-slate-900 dark:text-white ${centerFontClass}`}
              >
                {totalFormatted}
              </span>
              <span className="mt-0.5 text-[10.5px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                {Math.round(animTotalCount)} Transaksi
              </span>
            </div>
          </div>
        )}

        {/* Tooltip (120ms fade) */}
        <div
          className={`pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3 py-1.5 shadow-md backdrop-blur-sm transition-[opacity,transform] duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            tooltipData ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'
          }`}
        >
          {tooltipData && (
            <div className="flex items-center gap-2 whitespace-nowrap text-[11px]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tooltipData.dot }} />
              <span className="font-semibold text-slate-900 dark:text-white">{tooltipData.label}</span>
              <span className="font-bold tabular-nums text-slate-900 dark:text-white">{tooltipData.amount}</span>
              <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                ({tooltipData.count} trx · {tooltipData.pct})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Payment Breakdown Cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {/* Cash Breakdown */}
        <div
          onMouseEnter={() => setHoveredMethod('CASH')}
          onMouseLeave={() => setHoveredMethod(null)}
          className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 transition-colors duration-150 hover:border-emerald-300 dark:hover:border-emerald-700/70"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100/80 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400">
                <Banknote size={14} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">Cash</p>
                <p className="truncate text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                  {Math.round(animCashCount)} transaksi
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatPct(animCashPct)}
            </span>
          </div>
          <p className="mt-2 truncate text-xs font-bold tabular-nums text-slate-900 dark:text-white">
            {money(Math.round(animCashAmount))}
          </p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, Math.max(0, arcCashPct * revealProgress))}%`,
                background: 'linear-gradient(90deg, #34D399 0%, #047857 100%)',
              }}
            />
          </div>
        </div>

        {/* QRIS Breakdown */}
        <div
          onMouseEnter={() => setHoveredMethod('QRIS')}
          onMouseLeave={() => setHoveredMethod(null)}
          className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 transition-colors duration-150 hover:border-blue-300 dark:hover:border-blue-700/70"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100/80 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400">
                <QrCode size={14} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">QRIS</p>
                <p className="truncate text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                  {Math.round(animQrisCount)} transaksi
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold tabular-nums text-blue-700 dark:text-blue-400">
              {formatPct(animQrisPct)}
            </span>
          </div>
          <p className="mt-2 truncate text-xs font-bold tabular-nums text-slate-900 dark:text-white">
            {money(Math.round(animQrisAmount))}
          </p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, Math.max(0, arcQrisPct * revealProgress))}%`,
                background: 'linear-gradient(90deg, #60A5FA 0%, #1D4ED8 100%)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * 3. PROGRES PENJUALAN (Premium Semicircular Radial Speedometer Gauge)
 * ============================================================================ */
export const SalesProgressGaugeCard = memo(function SalesProgressGaugeCard({
  salesTarget,
  compareDeltaPct = null,
  onConfigure,
  loading = false,
  revealProgress = 1,
  ready = true,
}) {
  const configured = Boolean(salesTarget?.configured);
  const periodTarget = Math.max(0, Number(salesTarget?.periodTarget || 0));
  const realization = Math.max(0, Number(salesTarget?.realization || 0));

  const rawPct = configured && periodTarget > 0 ? (realization / periodTarget) * 100 : 0;
  const safeRawPct = Number.isFinite(rawPct) ? rawPct : 0;
  const clampedTargetPct = Math.min(100, Math.max(0, safeRawPct));
  const remaining = Math.max(0, periodTarget - realization);
  const isAchieved = configured && periodTarget > 0 && realization >= periodTarget;

  const numTargets = useMemo(
    () => [safeRawPct, realization, periodTarget, remaining],
    [safeRawPct, realization, periodTarget, remaining]
  );
  const [animRawPct, animRealization, animTarget, animRemaining] = useStandardMorph(numTargets, {
    initialDuration: 200,
    updateDuration: 300,
    ready,
  });

  const gaugeTargets = useMemo(() => [clampedTargetPct], [clampedTargetPct]);
  const [morphedClampedPct] = useStandardMorph(gaugeTargets, {
    initialDuration: 0,
    updateDuration: 300,
    ready,
  });

  if (loading && !ready) {
    return <CardSkeleton title="Progres Penjualan" />;
  }

  const hasCompareDelta =
    compareDeltaPct !== null &&
    compareDeltaPct !== undefined &&
    Number.isFinite(Number(compareDeltaPct));
  const deltaNum = hasCompareDelta ? Number(compareDeltaPct) : 0;

  // Gauge geometry: center (110, 106), R = 80
  const cx = 110;
  const cy = 106;
  const R = 80;
  const arcLen = Math.PI * R;
  const currentGaugePct = Math.min(100, Math.max(0, morphedClampedPct * revealProgress));
  const filledLen = (currentGaugePct / 100) * arcLen;

  // Circular indicator tip coordinates
  const theta = Math.PI * (1 - currentGaugePct / 100);
  const tipX = cx + R * Math.cos(theta);
  const tipY = cy - R * Math.sin(theta);

  // Radial tick marks inside the arc (21 ticks: 0%, 5%, ..., 100%; every 25% is major)
  const ticks = Array.from({ length: 21 }, (_, idx) => {
    const isMajor = idx % 5 === 0;
    const tAngle = Math.PI * (1 - idx / 20);
    const outerR = R - 13;
    const innerR = isMajor ? R - 23 : R - 18;
    return {
      idx,
      isMajor,
      x1: cx + outerR * Math.cos(tAngle),
      y1: cy - outerR * Math.sin(tAngle),
      x2: cx + innerR * Math.cos(tAngle),
      y2: cy - innerR * Math.sin(tAngle),
    };
  });

  return (
    <div className={CARD_SHELL}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
            Progres Penjualan
          </h2>
          {hasCompareDelta && (
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                deltaNum >= 0
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
              }`}
            >
              {deltaNum >= 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
              {deltaNum > 0 ? '+' : ''}
              {formatPct(deltaNum)}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onConfigure}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors duration-150 hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <Settings2 size={12} aria-hidden="true" />
          Atur Target
        </button>
      </div>

      {!configured || periodTarget <= 0 ? (
        <div className="my-auto flex flex-col items-center justify-center py-6 text-center">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Target penjualan belum ditentukan.
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Penjualan Aktual:{' '}
            <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {money(realization)}
            </span>
          </p>
          <button
            type="button"
            onClick={onConfigure}
            className="mt-3 rounded-lg bg-slate-900 dark:bg-[#FFC903] px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 transition-colors duration-150 hover:bg-slate-800 dark:hover:bg-[#FFD53D]"
          >
            Konfigurasi Target
          </button>
        </div>
      ) : (
        <>
          {/* Semicircular Speedometer Gauge */}
          <div className="relative mx-auto my-2 flex w-full max-w-[240px] flex-col items-center">
            <svg
              viewBox="0 0 220 132"
              className="w-full"
              role="img"
              aria-label={`Pencapaian target ${formatPct(safeRawPct)}`}
            >
              <defs>
                <linearGradient id="salesGaugeGoldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#D97706" />
                  <stop offset="100%" stopColor="#FACC15" />
                </linearGradient>
              </defs>

              {/* Radial Tick Marks */}
              {ticks.map((t) => (
                <line
                  key={t.idx}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  strokeWidth={t.isMajor ? 1.8 : 1.1}
                  strokeLinecap="round"
                  className={
                    t.isMajor
                      ? 'stroke-slate-400/80 dark:stroke-slate-500'
                      : 'stroke-slate-300/70 dark:stroke-slate-700'
                  }
                />
              ))}

              {/* Background Track */}
              <path
                d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`}
                fill="none"
                className="stroke-slate-200/80 dark:stroke-slate-800"
                strokeWidth="15"
                strokeLinecap="round"
              />

              {/* Gold Gradient Progress Arc */}
              {filledLen > 0.5 && (
                <path
                  d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`}
                  fill="none"
                  stroke="url(#salesGaugeGoldGrad)"
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeDasharray={`${filledLen} ${arcLen}`}
                />
              )}

              {/* Circular Indicator at Arc Endpoint */}
              <circle
                cx={tipX}
                cy={tipY}
                r="7"
                fill="#FFFFFF"
                stroke="#D97706"
                strokeWidth="3.5"
              />

              {/* 0% and 100% Scale Labels */}
              <text
                x={cx - R}
                y={125}
                textAnchor="middle"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-semibold tabular-nums"
              >
                0%
              </text>
              <text
                x={cx + R}
                y={125}
                textAnchor="middle"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-semibold tabular-nums"
              >
                100%
              </text>
            </svg>

            {/* Center Percentage & Status Label */}
            <div className="-mt-[68px] flex flex-col items-center text-center">
              <p className="font-display text-[28px] font-bold leading-none tracking-tight tabular-nums text-slate-900 dark:text-white">
                {formatPct(animRawPct)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Target Tercapai
              </p>
              {isAchieved && (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 size={10} />
                  Target Terpenuhi
                </span>
              )}
            </div>
          </div>

          {/* Supporting Info: 2-Column Actual vs Target + Divider + Remaining */}
          <div className="mt-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50/80 dark:bg-slate-800/50 px-3 py-2">
                <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                  Penjualan Aktual
                </p>
                <p className="mt-0.5 truncate text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                  {money(Math.round(animRealization))}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50/80 dark:bg-slate-800/50 px-3 py-2">
                <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                  Target Harian
                </p>
                <p className="mt-0.5 truncate text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                  {money(Math.round(animTarget))}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-xs">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                Sisa Menuju Target
              </span>
              {isAchieved ? (
                <span className="inline-flex items-center gap-1 font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={13} />
                  Rp 0
                </span>
              ) : (
                <span className="font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {money(Math.round(animRemaining))}
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
});
