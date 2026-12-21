"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  PackageX,
  RefreshCw,
  Users,
  Wallet,
} from 'lucide-react';
import { requestRestaurant } from '@/lib/restaurant-api';
import { useAdminLanguage } from './admin-language';
import { buildAdminNotifications, countUnreadNotifications } from './admin-notifications.mjs';

const STORAGE_PREFIX = 'admin-notif-read:';

const KIND_ICONS = {
  account: Users,
  payment: Wallet,
  order_ready: CheckCircle2,
  order_cooking: Clock,
  stock: PackageX,
};

const TONE_CLASSES = {
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

function readStoredIds(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeStoredIds(storageKey, ids) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(ids));
  } catch {}
}

export default function AdminNotificationsMenu({ accountKey = 'default' }) {
  const router = useRouter();
  const pathname = usePathname();
  const { copy } = useAdminLanguage();
  const n = copy.shell.notifications;

  const storageKey = `${STORAGE_PREFIX}${String(accountKey || 'default').toLowerCase()}`;
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const lastFetchRef = useRef(0);
  const mountedRef = useRef(true);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [rawData, setRawData] = useState({ accounts: [], orders: [], stocks: [] });
  const [readIds, setReadIds] = useState([]);

  useEffect(() => {
    setReadIds(readStoredIds(storageKey));
  }, [storageKey]);

  const fetchNotifications = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setRefreshing(true);
    lastFetchRef.current = Date.now();
    try {
      const [accRes, ordRes, stockRes] = await Promise.allSettled([
        requestRestaurant('accounts'),
        requestRestaurant('orders?status=active'),
        requestRestaurant('stock'),
      ]);

      if (!mountedRef.current) return;

      const anySucceeded =
        accRes.status === 'fulfilled' ||
        ordRes.status === 'fulfilled' ||
        stockRes.status === 'fulfilled';

      if (!anySucceeded) {
        setLoadError(true);
        return;
      }

      setLoadError(false);
      setRawData((prev) => ({
        accounts:
          accRes.status === 'fulfilled' && Array.isArray(accRes.value)
            ? accRes.value
            : prev.accounts,
        orders:
          ordRes.status === 'fulfilled' && Array.isArray(ordRes.value)
            ? ordRes.value
            : prev.orders,
        stocks:
          stockRes.status === 'fulfilled' && Array.isArray(stockRes.value)
            ? stockRes.value
            : prev.stocks,
      }));
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    fetchNotifications({ silent: true });

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications({ silent: true });
      }
    }, 30000);

    const onFocus = () => {
      if (Date.now() - lastFetchRef.current >= 10000) {
        fetchNotifications({ silent: true });
      }
    };

    window.addEventListener('focus', onFocus);
    return () => {
      mountedRef.current = false;
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchNotifications]);

  // Refresh quietly on route transitions inside /admin
  useEffect(() => {
    if (Date.now() - lastFetchRef.current >= 5000) {
      fetchNotifications({ silent: true });
    }
  }, [pathname, fetchNotifications]);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const items = useMemo(
    () =>
      buildAdminNotifications({
        accounts: rawData.accounts,
        orders: rawData.orders,
        stocks: rawData.stocks,
        copy: n,
      }),
    [rawData, n]
  );

  // Prune stale read IDs once active items change so localStorage stays compact
  useEffect(() => {
    if (loading) return;
    const activeIdSet = new Set(items.map((item) => item.id));
    setReadIds((prev) => {
      const next = prev.filter((id) => activeIdSet.has(id));
      if (next.length !== prev.length) {
        writeStoredIds(storageKey, next);
        return next;
      }
      return prev;
    });
  }, [items, loading, storageKey]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = useMemo(() => countUnreadNotifications(items, readSet), [items, readSet]);

  const markRead = useCallback(
    (id) => {
      setReadIds((prev) => {
        if (prev.includes(id)) return prev;
        const activeIds = new Set(items.map((item) => item.id));
        const next = [...prev.filter((item) => activeIds.has(item)), id];
        writeStoredIds(storageKey, next);
        return next;
      });
    },
    [items, storageKey]
  );

  const markAllRead = () => {
    const next = items.map((item) => item.id);
    setReadIds(next);
    writeStoredIds(storageKey, next);
  };

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        fetchNotifications({ silent: false });
      }
      return next;
    });
  };

  const handleItemClick = (item) => {
    markRead(item.id);
    setOpen(false);
    if (item.href && item.href !== pathname) {
      router.push(item.href);
    } else if (item.href === pathname) {
      router.refresh();
    }
  };

  const handleFooterNavigate = (href) => {
    setOpen(false);
    if (href !== pathname) {
      router.push(href);
    }
  };

  const buttonAriaLabel =
    unreadCount > 0
      ? n.buttonLabelWithCount.replace('{count}', String(unreadCount))
      : n.buttonLabel;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={buttonAriaLabel}
        title={n.panelTitle}
        className={`relative flex h-8 w-8 items-center justify-center rounded-full border transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC903] cursor-pointer ${
          open
            ? 'border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
        }`}
      >
        <Bell size={14} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white dark:ring-[#0F172A] tabular-nums"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={n.panelTitle}
          className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:w-96"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {n.panelTitle}
              </h2>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                  unreadCount > 0
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {unreadCount > 0
                  ? n.unreadBadge.replace('{count}', String(unreadCount))
                  : n.allReadBadge}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
                >
                  <Check size={12} aria-hidden="true" />
                  <span>{n.markAllRead}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => fetchNotifications({ silent: false })}
                disabled={refreshing}
                aria-label={n.refreshLabel}
                title={n.refreshLabel}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
              >
                <RefreshCw
                  size={13}
                  aria-hidden="true"
                  className={refreshing ? 'animate-spin' : ''}
                />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="max-h-[min(60vh,380px)] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <p role="status" className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {n.loading}
              </p>
            ) : loadError && items.length === 0 ? (
              <div className="space-y-2 px-4 py-6 text-center">
                <p className="text-xs text-rose-600 dark:text-rose-300">{n.loadError}</p>
                <button
                  type="button"
                  onClick={() => fetchNotifications({ silent: false })}
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {n.retry}
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <div className="mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <Bell size={16} aria-hidden="true" />
                </div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {n.emptyTitle}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {n.emptyDesc}
                </p>
              </div>
            ) : (
              items.map((item) => {
                const Icon = KIND_ICONS[item.kind] || Bell;
                const isUnread = !readSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer ${
                      isUnread ? 'bg-amber-50/40 dark:bg-amber-500/5' : ''
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        TONE_CLASSES[item.tone] || TONE_CLASSES.slate
                      }`}
                    >
                      <Icon size={15} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </p>
                        {isUnread && (
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                        {item.description}
                      </p>
                      {item.meta && (
                        <p className="mt-1 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                          {item.meta}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer Quick Links */}
          <div className="flex items-center justify-between gap-1 border-t border-slate-100 bg-slate-50/80 px-3 py-2 text-[11px] font-medium dark:border-slate-800 dark:bg-slate-800/40">
            <button
              type="button"
              onClick={() => handleFooterNavigate('/admin/accounts')}
              className="rounded-lg px-2 py-1 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              {n.footerAccounts}
            </button>
            <button
              type="button"
              onClick={() => handleFooterNavigate('/admin/orders')}
              className="rounded-lg px-2 py-1 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              {n.footerOrders}
            </button>
            <button
              type="button"
              onClick={() => handleFooterNavigate('/admin/menu')}
              className="rounded-lg px-2 py-1 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              {n.footerMenu}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
