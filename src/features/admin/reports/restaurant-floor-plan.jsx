"use client";

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  LayoutGrid,
  QrCode,
  Receipt,
  Sparkles,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { money } from '@/components/admin/admin-ui';
import {
  usePrefersReducedMotion,
  useStandardMorph,
} from '@/features/admin/reports/chart-animation';

const STATUS_META = {
  available: {
    label: 'Tersedia',
    icon: CheckCircle2,
    cardClass:
      'border-emerald-500/55 bg-emerald-500/[0.08] dark:bg-emerald-500/[0.14] text-emerald-800 dark:text-emerald-200 hover:border-emerald-500 hover:bg-emerald-500/[0.14]',
    chairClass: 'bg-emerald-500/60 dark:bg-emerald-400/55',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
    dotClass: 'bg-emerald-600',
  },
  occupied: {
    label: 'Terisi',
    icon: Users,
    cardClass:
      'border-red-600/55 bg-red-600/[0.08] dark:bg-red-500/[0.15] text-red-800 dark:text-red-200 hover:border-red-600 hover:bg-red-600/[0.14]',
    chairClass: 'bg-red-500/60 dark:bg-red-400/55',
    badgeClass:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60',
    dotClass: 'bg-red-600',
  },
  cleaning: {
    label: 'Dibersihkan',
    icon: Sparkles,
    cardClass:
      'border-amber-600/55 bg-amber-500/[0.10] dark:bg-amber-500/[0.15] text-amber-800 dark:text-amber-200 hover:border-amber-600 hover:bg-amber-500/[0.16]',
    chairClass: 'bg-amber-500/60 dark:bg-amber-400/55',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    dotClass: 'bg-amber-600',
  },
};

const ORDER_STATUS_LABEL = {
  INCOMING: 'Order Masuk',
  ACCEPTED: 'Order Diterima',
  COOKING: 'Di Dapur',
  READY: 'Siap Disajikan',
  SERVED: 'Disajikan',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

function formatWibDateTime(isoString) {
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

function formatDurationFromIso(isoString, nowMs) {
  if (!isoString) return null;
  const startMs = new Date(isoString).getTime();
  if (!Number.isFinite(startMs)) return null;
  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}j ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}d`;
  }
  return `${mins} mnt ${String(secs).padStart(2, '0')} dtk`;
}

function formatPct(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0%';
  return `${num.toFixed(1).replace(/\.0$/, '').replace('.', ',')}%`;
}

const TableNode = memo(function TableNode({
  table,
  index,
  totalCount,
  isSelected,
  isHovered,
  revealed,
  onSelect,
  onHover,
}) {
  const meta = STATUS_META[table.status] || STATUS_META.available;
  const staggerMs = totalCount > 1 ? Math.round((index / (totalCount - 1)) * 1050) : 0;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{
        opacity: revealed ? 1 : 0,
        transform: revealed ? 'scale(1)' : 'scale(0.95)',
        transitionProperty: 'opacity, transform',
        transitionDuration: '950ms',
        transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
        transitionDelay: revealed ? `${staggerMs}ms` : '0ms',
      }}
    >
      {/* Hover Tooltip */}
      <div
        className={`pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-2 py-0.5 text-[10.5px] font-semibold text-white shadow-md transition-[opacity,transform] duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isHovered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'
        }`}
      >
        Meja {table.number} · {meta.label}
      </div>

      <button
        type="button"
        onClick={() => onSelect(table)}
        onMouseEnter={() => onHover(table.id)}
        onMouseLeave={() => onHover(null)}
        aria-label={`Meja ${table.number}, status ${meta.label}`}
        aria-pressed={isSelected}
        className={`group relative flex h-[50px] w-[50px] sm:h-[54px] sm:w-[54px] items-center justify-center rounded-xl p-1.5 transition-[box-shadow,background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-slate-100/80 dark:hover:bg-slate-800/70 active:scale-[0.97] active:duration-[120ms] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC903] motion-reduce:transition-none motion-reduce:active:scale-100 ${
          isSelected
            ? 'ring-2 ring-[#FFC903] ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
            : ''
        }`}
      >
        {/* Top Chair */}
        <span
          aria-hidden="true"
          className={`absolute top-0.5 left-1/2 h-1 w-5 -translate-x-1/2 rounded-full transition-colors duration-300 ${meta.chairClass}`}
        />
        {/* Bottom Chair */}
        <span
          aria-hidden="true"
          className={`absolute bottom-0.5 left-1/2 h-1 w-5 -translate-x-1/2 rounded-full transition-colors duration-300 ${meta.chairClass}`}
        />
        {/* Left Chair */}
        <span
          aria-hidden="true"
          className={`absolute left-0.5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full transition-colors duration-300 ${meta.chairClass}`}
        />
        {/* Right Chair */}
        <span
          aria-hidden="true"
          className={`absolute right-0.5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full transition-colors duration-300 ${meta.chairClass}`}
        />

        {/* Square Table Body */}
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-[10px] border-[1.5px] text-xs font-bold tabular-nums shadow-xs transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${meta.cardClass}`}
        >
          {table.number}
        </span>
      </button>
    </div>
  );
});

const TableDetailDrawer = memo(function TableDetailDrawer({
  table,
  orders,
  open,
  onClose,
}) {
  const closeBtnRef = useRef(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const meta = table ? STATUS_META[table.status] || STATUS_META.available : STATUS_META.available;
  const StatusIcon = meta.icon;

  // Earliest active order timestamp for real-time usage start & duration
  const earliestOrder = useMemo(() => {
    if (!orders.length) return null;
    return [...orders].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    )[0];
  }, [orders]);

  const liveDuration = earliestOrder?.createdAt
    ? formatDurationFromIso(earliestOrder.createdAt, nowMs)
    : table?.time || '-';

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!open}
    >
      {/* Backdrop Overlay */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]"
      />

      {/* Slide-in Drawer Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={table ? `Detail Meja ${table.number}` : 'Detail Meja'}
        className={`relative z-10 flex h-full w-full sm:w-[420px] flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 dark:bg-[#FFC903] font-display text-sm font-bold text-white dark:text-slate-950 tabular-nums">
              {table?.number || '--'}
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Meja {table?.number || '-'}
              </h3>
              <span
                className={`mt-0.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
              >
                <StatusIcon size={11} aria-hidden="true" />
                {meta.label}
              </span>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup detail meja"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors duration-150"
          >
            <X size={16} />
          </button>
        </div>

        {/* Drawer Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!table ? null : table.status === 'available' ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-200/70 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 px-5 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={26} />
              </span>
              <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                Meja Siap Digunakan
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tidak ada pesanan aktif pada Meja {table.number}.
              </p>
            </div>
          ) : table.status === 'cleaning' ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-amber-200/70 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 px-5 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400">
                <Sparkles size={26} />
              </span>
              <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                Meja Sedang Dibersihkan
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Meja {table.number} sedang dipersiapkan kembali sebelum dapat menerima pesanan baru.
              </p>
            </div>
          ) : (
            <>
              {/* A. Informasi Meja */}
              <section className="space-y-3">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  <UtensilsCrossed size={13} />
                  Informasi Meja
                </h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Nomor Meja</span>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      Meja {table.number}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Jumlah Pelanggan</span>
                    <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                      Tidak tercatat
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Waktu Mulai</span>
                    <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                      {earliestOrder?.createdAt ? formatWibDateTime(earliestOrder.createdAt) : '-'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Clock size={11} />
                      Durasi Real-Time
                    </span>
                    <p className="mt-0.5 text-xs font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {liveDuration}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">Jumlah Pesanan Aktif</span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                    {orders.length} Pesanan
                  </span>
                </div>
              </section>

              {/* B & C. Informasi Pesanan & Pembayaran */}
              <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  <Receipt size={13} />
                  Pesanan & Pembayaran Aktif
                </h4>

                {!orders.length ? (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    Meja berstatus terisi tanpa pesanan aktif yang tercatat di antrean saat ini.
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {orders.map((order) => {
                      const isPaid = String(order.paymentStatus).toUpperCase() === 'PAID';
                      const methodUpper = String(order.paymentMethod || '').toUpperCase();
                      const methodLabel = methodUpper === 'CASH' ? 'Cash' : methodUpper || '-';
                      const remainingAmount = isPaid ? 0 : Number(order.totalAmount || 0);

                      return (
                        <div
                          key={order.id}
                          className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3.5 space-y-3"
                        >
                          {/* Order Header */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {order.orderNumber}
                                {order.ticketNumber ? ` · ${order.ticketNumber}` : ''}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatWibDateTime(order.createdAt)} · {order.customerName}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                              {ORDER_STATUS_LABEL[order.status] || order.status}
                            </span>
                          </div>

                          {/* Order Items */}
                          <div className="divide-y divide-slate-200/60 dark:divide-slate-700/60 border-t border-b border-slate-200/70 dark:border-slate-800 py-1.5">
                            {(order.items || []).map((item) => {
                              const qty = Number(item.qty || 0);
                              const price = Number(item.price || 0);
                              return (
                                <div key={item.id} className="flex items-start justify-between gap-2 py-1.5 text-xs">
                                  <div className="min-w-0">
                                    <p className="font-medium text-slate-800 dark:text-slate-100">
                                      {item.name}
                                    </p>
                                    <p className="text-[10.5px] tabular-nums text-slate-400">
                                      {qty} × {money(price)}
                                    </p>
                                    {item.notes && (
                                      <p className="mt-0.5 text-[10.5px] italic text-amber-700 dark:text-amber-400">
                                        Catatan: {item.notes}
                                      </p>
                                    )}
                                  </div>
                                  <span className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">
                                    {money(qty * price)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          {order.notes && (
                            <p className="rounded-lg bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                              Catatan Pesanan: {order.notes}
                            </p>
                          )}

                          {/* Order Total & Payment */}
                          <div className="space-y-1.5 text-xs">
                            <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                              <span>Total Nominal</span>
                              <span className="tabular-nums">{money(order.totalAmount)}</span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                              <span className="inline-flex items-center gap-1">
                                {methodUpper === 'QRIS' ? <QrCode size={12} /> : <Banknote size={12} />}
                                Metode: <strong className="text-slate-900 dark:text-white">{methodLabel}</strong>
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  isPaid
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                }`}
                              >
                                {isPaid ? 'Lunas' : 'Belum Lunas'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                              <span>Sisa Pembayaran</span>
                              <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                                {money(remainingAmount)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
});

export const RestaurantFloorPlan = memo(function RestaurantFloorPlan({
  tables = [],
  activeOrders = [],
  loading = false,
  error = '',
  onRetry = null,
  visible = true,
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [selectedTableId, setSelectedTableId] = useState(null);
  const [hoveredTableId, setHoveredTableId] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const hasRevealedRef = useRef(false);

  const ready = !loading && tables.length > 0 && visible;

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

  const totalCount = tables.length;
  const availableCount = useMemo(
    () => tables.filter((t) => t.status === 'available').length,
    [tables]
  );
  const occupiedCount = useMemo(
    () => tables.filter((t) => t.status === 'occupied').length,
    [tables]
  );
  const cleaningCount = useMemo(
    () => tables.filter((t) => t.status === 'cleaning').length,
    [tables]
  );
  const statTargets = useMemo(
    () => [totalCount, availableCount, occupiedCount, cleaningCount],
    [totalCount, availableCount, occupiedCount, cleaningCount]
  );
  const [animTotal, animAvail, animOcc, animClean] = useStandardMorph(statTargets, {
    initialDuration: 200,
    updateDuration: 300,
    ready,
  });

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || null,
    [tables, selectedTableId]
  );

  const selectedTableOrders = useMemo(() => {
    if (!selectedTable) return [];
    return activeOrders.filter((o) => String(o.tableNumber) === String(selectedTable.number));
  }, [activeOrders, selectedTable]);

  const isLive = !error;

  return (
    <>
      <section
        aria-label="Denah Meja Restoran"
        className="flex h-full flex-col justify-between rounded-[18px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-[20px] shadow-sm transition-colors duration-150"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <LayoutGrid size={17} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
                Denah Meja Restoran
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Monitoring visual interaktif kondisi meja secara real-time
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

        {/* Summary Stats */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 px-3 py-2.5 text-center">
            <p className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {Math.round(animTotal)}
            </p>
            <p className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Total Meja
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/30 px-3 py-2.5 text-center">
            <p className="font-display text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {Math.round(animAvail)}
            </p>
            <p className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              Tersedia
            </p>
          </div>
          <div className="rounded-xl border border-red-200/70 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/30 px-3 py-2.5 text-center">
            <p className="font-display text-xl font-bold tabular-nums text-red-600 dark:text-red-400">
              {Math.round(animOcc)}
            </p>
            <p className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-red-700 dark:text-red-300">
              Terisi
            </p>
          </div>
          <div className="rounded-xl border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/30 px-3 py-2.5 text-center">
            <p className="font-display text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {Math.round(animClean)}
            </p>
            <p className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-amber-700 dark:text-amber-300">
              Dibersihkan
            </p>
          </div>
        </div>

        {/* Floor Plan Grid */}
        <div className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-4">
          {loading && !tables.length ? (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="mx-auto h-14 w-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : error && !tables.length ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 py-10 text-center">
              <AlertTriangle size={20} className="text-rose-500" />
              <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                Gagal memuat data denah meja: {error}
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
          ) : !tables.length ? (
            <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 py-10 text-xs text-slate-400">
              Belum ada meja aktif yang terdaftar di database.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-y-2.5 gap-x-1.5 sm:grid-cols-5 lg:grid-cols-6">
              {tables.map((table, idx) => (
                <TableNode
                  key={table.id}
                  table={table}
                  index={idx}
                  totalCount={tables.length}
                  isSelected={selectedTableId === table.id}
                  isHovered={hoveredTableId === table.id}
                  revealed={revealed}
                  onSelect={(t) => setSelectedTableId(t.id)}
                  onHover={setHoveredTableId}
                />
              ))}
            </div>
          )}

          {/* Legend */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-5 text-xs text-slate-600 dark:text-slate-300">
            {(['available', 'occupied', 'cleaning']).map((statusKey) => {
              const meta = STATUS_META[statusKey];
              const Icon = meta.icon;
              return (
                <span key={statusKey} className="inline-flex items-center gap-1.5 font-medium">
                  <span className={`h-2.5 w-2.5 rounded-full ${meta.dotClass}`} />
                  <Icon size={13} className="opacity-75" aria-hidden="true" />
                  {meta.label}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {/* Side Drawer Detail Meja */}
      <TableDetailDrawer
        table={selectedTable}
        orders={selectedTableOrders}
        open={Boolean(selectedTable)}
        onClose={() => setSelectedTableId(null)}
      />
    </>
  );
});
