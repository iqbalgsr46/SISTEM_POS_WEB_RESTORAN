"use client";

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  AlertTriangle,
  ChefHat,
  CircleCheck,
  MonitorCheck,
  Timer,
} from 'lucide-react';
import {
  usePrefersReducedMotion,
  useStandardMorph,
  useSynchronizedReveal,
} from '@/features/admin/reports/chart-animation';

const CARD_SHELL =
  'flex h-full flex-col justify-between rounded-[18px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-[20px] shadow-sm transition-colors duration-150';

function parseValidMs(ts) {
  if (!ts) return null;
  const ms = new Date(ts).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function diffMinutes(startTs, endTs) {
  const start = parseValidMs(startTs);
  const end = parseValidMs(endTs);
  if (start === null || end === null || end < start) return null;
  return (end - start) / 60000;
}

function formatDecimal(val) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
  return Number(val).toFixed(1).replace(/\.0$/, '').replace('.', ',');
}

/**
 * Computes service performance metrics strictly from valid per-stage timestamps.
 * Never uses LastUpdatedDate as a substitute; returns null ("—") when stage timestamps are absent.
 */
export function computeServicePerformance(orders = [], targets = null) {
  const seen = new Set();
  const cashierDurations = [];
  const kitchenDurations = [];
  const completionDurations = [];

  for (const order of orders) {
    if (!order) continue;
    const key = order.id ?? order.orderNumber;
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);

    const statusUpper = String(order.status || '').toUpperCase();
    if (statusUpper === 'CANCELLED') continue;

    // 1. Respons Kasir: acceptedAt - createdAt
    const cashierMin = diffMinutes(order.createdAt, order.acceptedAt);
    if (cashierMin !== null) cashierDurations.push(cashierMin);

    // 2. Proses Dapur: readyAt - cookingAt
    const kitchenMin = diffMinutes(order.cookingAt, order.readyAt);
    if (kitchenMin !== null) kitchenDurations.push(kitchenMin);

    // 3. Penyelesaian Pesanan: completedAt - createdAt (only completed orders)
    if (statusUpper === 'COMPLETED') {
      const compMin = diffMinutes(order.createdAt, order.completedAt);
      if (compMin !== null) completionDurations.push(compMin);
    }
  }

  const avg = (arr) => (arr.length > 0 ? arr.reduce((s, v) => s + v, 0) / arr.length : null);

  const cashierAvgMin = avg(cashierDurations);
  const kitchenAvgMin = avg(kitchenDurations);
  const completionAvgMin = avg(completionDurations);

  const completionTarget =
    targets && Number(targets.completionMaxMinutes) > 0
      ? Number(targets.completionMaxMinutes)
      : null;

  let lateCount = null;
  let latePct = null;
  if (completionDurations.length > 0 && completionTarget !== null) {
    lateCount = completionDurations.filter((m) => m > completionTarget).length;
    latePct = (lateCount / completionDurations.length) * 100;
  }

  return {
    cashierAvgMin,
    kitchenAvgMin,
    completionAvgMin,
    lateCount,
    latePct,
    validCompletedCount: completionDurations.length,
  };
}

export const ServicePerformanceCard = memo(function ServicePerformanceCard({
  servicePerformance = null,
  orders = [],
  targets = null,
  loading = false,
  error = '',
  onRetry = null,
  visible = true,
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const hasRevealedRef = useRef(false);

  const ready = !loading && visible;
  const barReveal = useSynchronizedReveal(600, ready);

  useEffect(() => {
    if (!ready || hasRevealedRef.current) return;
    hasRevealedRef.current = true;
    if (reducedMotion) {
      setRevealed(true);
      return;
    }
    const raf = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(raf);
  }, [ready, reducedMotion]);

  const effectiveTargets = servicePerformance?.targets || targets;

  const metrics = useMemo(
    () => servicePerformance || computeServicePerformance(orders, effectiveTargets),
    [servicePerformance, orders, effectiveTargets]
  );

  const numericTargets = useMemo(
    () => [
      metrics.cashierAvgMin ?? 0,
      metrics.kitchenAvgMin ?? 0,
      metrics.completionAvgMin ?? 0,
      metrics.lateCount ?? 0,
      metrics.latePct ?? 0,
    ],
    [metrics]
  );

  const [animCashier, animKitchen, animCompletion, animLateCount, animLatePct] =
    useStandardMorph(numericTargets, {
      initialDuration: 200,
      updateDuration: 300,
      ready,
    });

  const isLive = !error;

  const boxes = [
    {
      key: 'cashier',
      title: 'Respons Kasir',
      icon: MonitorCheck,
      color: '#2563EB',
      cardStyle:
        'border-blue-100 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/30 hover:bg-blue-50/80 dark:hover:bg-blue-950/50',
      iconBg: 'bg-[#DBEAFE] dark:bg-blue-950/60',
      iconText: 'text-[#2563EB] dark:text-blue-400',
      value: metrics.cashierAvgMin !== null ? formatDecimal(animCashier) : '—',
      unit: 'menit',
      targetMin: effectiveTargets?.cashierMaxMinutes ?? null,
      actualVal: metrics.cashierAvgMin,
      subText:
        effectiveTargets?.cashierMaxMinutes > 0
          ? `Target ≤ ${effectiveTargets.cashierMaxMinutes} menit`
          : 'Usulan target ≤ 2 menit',
    },
    {
      key: 'kitchen',
      title: 'Proses Dapur',
      icon: ChefHat,
      color: '#D97706',
      cardStyle:
        'border-amber-100 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/30 hover:bg-amber-50/80 dark:hover:bg-amber-950/50',
      iconBg: 'bg-[#FEF3C7] dark:bg-amber-950/60',
      iconText: 'text-[#D97706] dark:text-amber-400',
      value: metrics.kitchenAvgMin !== null ? formatDecimal(animKitchen) : '—',
      unit: 'menit',
      targetMin: effectiveTargets?.kitchenMaxMinutes ?? null,
      actualVal: metrics.kitchenAvgMin,
      subText:
        effectiveTargets?.kitchenMaxMinutes > 0
          ? `Target ≤ ${effectiveTargets.kitchenMaxMinutes} menit`
          : 'Usulan target ≤ 10 menit',
    },
    {
      key: 'completion',
      title: 'Penyelesaian Pesanan',
      icon: CircleCheck,
      color: '#059669',
      cardStyle:
        'border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/30 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/50',
      iconBg: 'bg-[#D1FAE5] dark:bg-emerald-950/60',
      iconText: 'text-[#059669] dark:text-emerald-400',
      value: metrics.completionAvgMin !== null ? formatDecimal(animCompletion) : '—',
      unit: 'menit',
      targetMin: effectiveTargets?.completionMaxMinutes ?? null,
      actualVal: metrics.completionAvgMin,
      subText:
        effectiveTargets?.completionMaxMinutes > 0
          ? `Target ≤ ${effectiveTargets.completionMaxMinutes} menit`
          : 'Usulan target ≤ 15 menit',
    },
    {
      key: 'late',
      title: 'Pesanan Terlambat',
      icon: AlarmClock,
      color: '#DC2626',
      cardStyle:
        'border-rose-100 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/30 hover:bg-rose-50/80 dark:hover:bg-rose-950/50',
      iconBg: 'bg-[#FEE2E2] dark:bg-red-950/60',
      iconText: 'text-[#DC2626] dark:text-red-400',
      value: metrics.lateCount !== null ? String(Math.round(animLateCount)) : '—',
      unit: 'order',
      isLateBox: true,
      latePct: metrics.latePct,
      subText:
        metrics.latePct !== null
          ? `${formatDecimal(animLatePct)}% dari ${metrics.validCompletedCount} selesai`
          : 'Menunggu timestamp tahapan',
    },
  ];

  return (
    <section
      aria-label="Performa Pelayanan"
      className={CARD_SHELL}
      style={{
        opacity: revealed ? 1 : 0,
        transform: revealed ? 'translateY(0)' : 'translateY(8px)',
        transitionProperty: 'opacity, transform',
        transitionDuration: '2000ms',
        transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
            <Timer size={17} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
              Performa Pelayanan
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Kecepatan layanan operasional hari ini (WIB)
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            isLive
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isLive ? 'animate-live-pulse bg-emerald-500' : 'bg-rose-500'
            }`}
          />
          {isLive ? 'Live' : 'Terputus'}
        </span>
      </div>

      {/* 2x2 Stat Boxes */}
      {loading && !servicePerformance && !orders.length ? (
        <div className="mt-4 grid flex-1 grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40"
            />
          ))}
        </div>
      ) : error && !servicePerformance && !orders.length ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-6 text-center">
          <AlertTriangle size={20} className="text-rose-500" />
          <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
            Gagal memuat data performa pelayanan.
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300 transition-colors duration-150 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              Coba Lagi
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 grid flex-1 grid-cols-2 gap-3">
          {boxes.map((box) => {
            const Icon = box.icon;
            let barPct = 0;
            let isOverTarget = false;

            if (box.isLateBox) {
              barPct = box.latePct !== null ? Math.min(100, Math.max(0, box.latePct)) : 0;
            } else if (box.actualVal !== null && box.targetMin && box.targetMin > 0) {
              barPct = Math.min(100, Math.max(0, (box.actualVal / box.targetMin) * 100));
              isOverTarget = box.actualVal > box.targetMin;
            }

            const barColor = isOverTarget ? '#DC2626' : box.color;

            return (
              <div
                key={box.key}
                className={`flex flex-col justify-between rounded-2xl border p-3.5 transition-colors duration-150 ${box.cardStyle}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${box.iconBg} ${box.iconText}`}
                  >
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span className="text-right text-[10.5px] font-medium text-slate-400 dark:text-slate-500">
                    {box.unit}
                  </span>
                </div>

                <div className="mt-2.5">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {box.title}
                  </p>
                  <p className="font-display mt-0.5 text-2xl font-bold leading-tight tabular-nums text-slate-900 dark:text-white">
                    {box.value}
                  </p>
                </div>

                <div className="mt-2.5 space-y-1.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/80">
                    <div
                      className="h-full rounded-full transition-colors duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, barPct * barReveal))}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                  <p className="truncate text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {box.subText}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
});
