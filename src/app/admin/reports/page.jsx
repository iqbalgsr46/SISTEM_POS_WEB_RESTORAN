"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { BarChart3 } from 'lucide-react';
import { AdminShell, Feedback } from '@/components/admin/admin-ui';
import { requestRestaurant } from '@/lib/restaurant-api';
import { AnalyticsDetailDrawer } from '@/features/admin/reports/analytics-ui';
import {
  AnalyticsTabView,
  getTabColumns,
  getTabKpisForExport,
  REPORT_TABS,
} from '@/features/admin/reports/analytics-tabs';
import { AnalyticsFilterToolbar } from '@/features/admin/reports/analytics-filter-toolbar';
import {
  createDefaultContextualFilters,
  createDefaultGlobalFilters,
  TAB_CONTEXTUAL_KEYS,
} from '@/features/admin/reports/report-formatters';
import { exportSectionReport } from '@/features/admin/reports/analytics-export';

const GLOBAL_KEYS = ['preset', 'start', 'end', 'compare', 'compareStart', 'compareEnd'];
const REPORT_STORAGE_KEY = 'admin-reports-state-v1';
const VALID_TAB_IDS = new Set(REPORT_TABS.map((t) => t.id));

function readPersistedReportState() {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const urlTab = params.get('tab');
    const urlMode = params.get('mode');
    const raw = window.sessionStorage.getItem(REPORT_STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : {};
    const tab = VALID_TAB_IDS.has(urlTab) ? urlTab : VALID_TAB_IDS.has(saved?.activeTab) ? saved.activeTab : 'ringkasan';
    const mode = urlMode === 'simulation' || urlMode === 'production'
      ? urlMode
      : saved?.mode === 'simulation'
        ? 'simulation'
        : 'production';
    return {
      activeTab: tab,
      mode,
      appliedGlobal: saved?.appliedGlobal && typeof saved.appliedGlobal === 'object' ? saved.appliedGlobal : null,
      appliedCtxByTab: saved?.appliedCtxByTab && typeof saved.appliedCtxByTab === 'object' ? saved.appliedCtxByTab : null,
    };
  } catch {
    return null;
  }
}

function pickRelevantContextual(tab, ctxObj) {
  const keys = TAB_CONTEXTUAL_KEYS[tab] || [];
  const defaults = createDefaultContextualFilters();
  const out = {};
  keys.forEach((k) => {
    out[k] = ctxObj?.[k] ?? defaults[k];
  });
  return out;
}

export default function ReportsAdminPage() {
  const { data: session } = useSession();
  const [activeTab, setActiveTab] = useState('ringkasan');
  const [mode, setMode] = useState('production');
  const [hydratedStorage, setHydratedStorage] = useState(false);

  // Centralized Persistent Global Filter State (applied vs draft)
  const [appliedGlobal, setAppliedGlobal] = useState(() => createDefaultGlobalFilters());
  const [draftGlobal, setDraftGlobal] = useState(() => createDefaultGlobalFilters());

  // Per-Section Contextual Filter State (applied vs draft)
  const [appliedCtxByTab, setAppliedCtxByTab] = useState({});
  const [draftCtxByTab, setDraftCtxByTab] = useState({});

  useEffect(() => {
    const restored = readPersistedReportState();
    if (restored) {
      setActiveTab(restored.activeTab);
      setMode(restored.mode);
      if (restored.appliedGlobal) {
        const mergedGlobal = { ...createDefaultGlobalFilters(), ...restored.appliedGlobal };
        setAppliedGlobal(mergedGlobal);
        setDraftGlobal(mergedGlobal);
      }
      if (restored.appliedCtxByTab) {
        setAppliedCtxByTab(restored.appliedCtxByTab);
        setDraftCtxByTab(restored.appliedCtxByTab);
      }
    }
    setHydratedStorage(true);
  }, []);

  useEffect(() => {
    if (!hydratedStorage || typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(
        REPORT_STORAGE_KEY,
        JSON.stringify({ activeTab, mode, appliedGlobal, appliedCtxByTab })
      );
      const url = new URL(window.location.href);
      url.searchParams.set('tab', activeTab);
      url.searchParams.set('mode', mode);
      window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
    } catch {
      // Ignore storage/history quota errors
    }
  }, [hydratedStorage, activeTab, mode, appliedGlobal, appliedCtxByTab]);

  // Table state
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);

  // Data & UI state
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState(false);
  const [drawerState, setDrawerState] = useState({ open: false, row: null, columns: [] });

  const reqSeq = useRef(0);
  const abortRef = useRef(null);
  const contentRef = useRef(null);

  const appliedFiltersForTab = useMemo(() => {
    const ctx = { ...createDefaultContextualFilters(), ...(appliedCtxByTab[activeTab] || {}) };
    return { ...appliedGlobal, ...ctx };
  }, [appliedGlobal, appliedCtxByTab, activeTab]);

  const draftFiltersForTab = useMemo(() => {
    const ctx = { ...createDefaultContextualFilters(), ...(draftCtxByTab[activeTab] || appliedCtxByTab[activeTab] || {}) };
    return { ...draftGlobal, ...ctx };
  }, [draftGlobal, draftCtxByTab, appliedCtxByTab, activeTab]);

  const buildParams = useCallback(
    (globalObj, ctxObj, tabOverride = activeTab, modeOverride = mode, isExport = false, pageOverride = page) => {
      const relevantCtx = pickRelevantContextual(tabOverride, ctxObj);
      const effectiveSearch =
        tabOverride === 'menu' && relevantCtx.menuName
          ? relevantCtx.menuName
          : search.trim();

      const params = new URLSearchParams({
        view: 'analytics',
        tab: tabOverride,
        preset: globalObj.preset,
        compare: globalObj.compare,
        mode: modeOverride,
        sort_dir: sortDir,
        page: String(pageOverride),
        per_page: String(perPage),
      });

      if (globalObj.preset === 'custom') {
        params.set('start', globalObj.start);
        params.set('end', globalObj.end);
      }
      if (globalObj.compare === 'custom') {
        params.set('compare_start', globalObj.compareStart);
        params.set('compare_end', globalObj.compareEnd);
      }
      if (relevantCtx.orderType && relevantCtx.orderType !== 'ALL') params.set('order_type', relevantCtx.orderType);
      if (relevantCtx.paymentMethod && relevantCtx.paymentMethod !== 'ALL') params.set('payment_method', relevantCtx.paymentMethod);
      if (relevantCtx.status && relevantCtx.status !== 'ALL') params.set('status', relevantCtx.status);
      if (relevantCtx.paymentStatus && relevantCtx.paymentStatus !== 'ALL') params.set('payment_status', relevantCtx.paymentStatus);
      if (relevantCtx.category && relevantCtx.category !== 'ALL') params.set('category', relevantCtx.category);
      if (relevantCtx.tableNumber && relevantCtx.tableNumber !== 'ALL') params.set('table_number', relevantCtx.tableNumber);
      if (relevantCtx.slaStatus && relevantCtx.slaStatus !== 'ALL') params.set('sla_status', relevantCtx.slaStatus);
      if (relevantCtx.cashier) params.set('cashier', relevantCtx.cashier);
      if (effectiveSearch) params.set('search', effectiveSearch);
      if (sortBy) params.set('sort_by', sortBy);
      if (isExport) params.set('export', '1');
      return params;
    },
    [activeTab, mode, page, perPage, search, sortBy, sortDir]
  );

  const fetchWithFilters = useCallback(
    async (globalObj, ctxObj, tabToUse = activeTab, modeToUse = mode, pageToUse = page) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++reqSeq.current;
      setLoading(true);
      setError('');
      try {
        const params = buildParams(globalObj, ctxObj, tabToUse, modeToUse, false, pageToUse);
        const data = await requestRestaurant(`reports?${params.toString()}`, { signal: controller.signal });
        if (seq !== reqSeq.current) return false;
        setResponse(data);
        return true;
      } catch (err) {
        if (err?.name === 'AbortError') return false;
        if (seq === reqSeq.current) {
          setError(err.message || 'Gagal memuat data laporan.');
        }
        return false;
      } finally {
        if (seq === reqSeq.current) setLoading(false);
      }
    },
    [activeTab, mode, page, buildParams]
  );

  useEffect(() => {
    if (!hydratedStorage) return;
    fetchWithFilters(appliedGlobal, appliedFiltersForTab, activeTab, mode, page);
  }, [hydratedStorage, appliedGlobal, appliedFiltersForTab, activeTab, mode, page, perPage, sortBy, sortDir, search, fetchWithFilters]);

  const handleChangeFilter = useCallback(
    (patch) => {
      const globalPatch = {};
      const ctxPatch = {};
      Object.entries(patch).forEach(([k, v]) => {
        if (GLOBAL_KEYS.includes(k)) globalPatch[k] = v;
        else ctxPatch[k] = v;
      });
      if (Object.keys(globalPatch).length > 0) {
        const nextGlobal = { ...draftGlobal, ...globalPatch };
        setDraftGlobal(nextGlobal);
        if (nextGlobal.preset === 'custom' && nextGlobal.start && nextGlobal.end && nextGlobal.start > nextGlobal.end) {
          setError('Tanggal mulai tidak boleh melebihi tanggal akhir.');
        } else if (
          nextGlobal.compare === 'custom' &&
          nextGlobal.compareStart &&
          nextGlobal.compareEnd &&
          nextGlobal.compareStart > nextGlobal.compareEnd
        ) {
          setError('Tanggal pembanding mulai tidak boleh melebihi tanggal akhir.');
        } else {
          setError('');
          setPage(1);
          setAppliedGlobal(nextGlobal);
        }
      }
      if (Object.keys(ctxPatch).length > 0) {
        const nextCtx = { ...(draftCtxByTab[activeTab] || appliedCtxByTab[activeTab] || {}), ...ctxPatch };
        setDraftCtxByTab((prev) => ({ ...prev, [activeTab]: nextCtx }));
        setAppliedCtxByTab((prev) => ({ ...prev, [activeTab]: nextCtx }));
        setPage(1);
        setError('');
      }
    },
    [activeTab, draftGlobal, draftCtxByTab, appliedCtxByTab]
  );

  const handleResetFilters = useCallback(() => {
    const defGlobal = createDefaultGlobalFilters();
    const defCtx = createDefaultContextualFilters();
    setPage(1);
    setAppliedGlobal(defGlobal);
    setDraftGlobal(defGlobal);
    setAppliedCtxByTab((prev) => ({ ...prev, [activeTab]: defCtx }));
    setDraftCtxByTab((prev) => ({ ...prev, [activeTab]: defCtx }));
    setError('');
  }, [activeTab]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    // Keep appliedGlobal persistent across tabs; restore draftGlobal to appliedGlobal
    setDraftGlobal(appliedGlobal);
    setDraftCtxByTab((prev) => ({
      ...prev,
      [tabId]: { ...(appliedCtxByTab[tabId] || createDefaultContextualFilters()) },
    }));
    setPage(1);
    setSortBy('');
    setSearch('');
    setError('');
    setMessage('');
  };

  const handleRefresh = () => {
    fetchWithFilters(appliedGlobal, appliedFiltersForTab, activeTab, mode, page);
  };

  const handleExport = async (format) => {
    if (exporting) return;
    setExporting(true);
    setError('');
    setMessage('');

    try {
      // Export always uses APPLIED filters, never unapplied draft
      const params = buildParams(appliedGlobal, appliedFiltersForTab, activeTab, mode, true, 1);
      const fullRes = await requestRestaurant(`reports?${params.toString()}`);
      const tabObj = REPORT_TABS.find((t) => t.id === activeTab);
      const tabTitle = tabObj?.fullLabel || tabObj?.label || 'Laporan';
      const columns = getTabColumns(activeTab);
      const rows = fullRes?.data?.table?.rows || [];
      const kpis = getTabKpisForExport(activeTab, fullRes?.data);

      const filterParts = [
        `Mode=${mode === 'simulation' ? 'Simulasi' : 'Produksi'}`,
        appliedFiltersForTab.orderType !== 'ALL' ? `Jenis=${appliedFiltersForTab.orderType}` : null,
        appliedFiltersForTab.paymentMethod !== 'ALL' ? `Metode=${appliedFiltersForTab.paymentMethod}` : null,
        appliedFiltersForTab.status !== 'ALL' ? `Status=${appliedFiltersForTab.status}` : null,
        appliedFiltersForTab.category !== 'ALL' ? `Kategori=${appliedFiltersForTab.category}` : null,
        appliedFiltersForTab.tableNumber !== 'ALL' ? `Meja=${appliedFiltersForTab.tableNumber}` : null,
        search.trim() ? `Cari="${search.trim()}"` : null,
      ]
        .filter(Boolean)
        .join(', ');

      const exporterName =
        session?.user?.account?.name ||
        session?.user?.name ||
        session?.user?.email ||
        'Administrator POS';

      const successMsg = await exportSectionReport(activeTab, format, {
        fullRes,
        filters: appliedFiltersForTab,
        tabTitle,
        columns,
        rows,
        kpis,
        filterSummary: filterParts,
        exportedBy: exporterName,
      });
      setMessage(successMsg);
    } catch (err) {
      setError(err.message || `Gagal mengekspor laporan ${format.toUpperCase()}.`);
    } finally {
      setExporting(false);
    }
  };

  const meta = response?.meta || {};
  const periodInfo = response?.period || {};
  const hasCompare = appliedGlobal.compare !== 'none' && Boolean(periodInfo.compareStart);

  return (
    <AdminShell>
      <div className="min-w-0 max-w-full space-y-4">
        {/* 1. HEADER REPORT */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/50">
              <BarChart3 size={22} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Report &amp; Analytics
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pusat laporan dan analisis performa bisnis Mie Elon Musk
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-1 text-xs">
              <button
                type="button"
                onClick={() => { setMode('production'); setPage(1); }}
                className={`rounded-lg px-3.5 py-1.5 font-semibold transition-colors duration-150 ${
                  mode === 'production'
                    ? 'bg-gradient-to-r from-[#059669] to-[#047857] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Produksi
              </button>
              <button
                type="button"
                onClick={() => { setMode('simulation'); setPage(1); }}
                className={`rounded-lg px-3.5 py-1.5 font-semibold transition-colors duration-150 ${
                  mode === 'simulation'
                    ? 'bg-gradient-to-r from-[#059669] to-[#047857] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Simulasi
              </button>
            </div>
          </div>
        </header>

        {(error || message) && <Feedback error={error} message={message} loading={false} />}

        {/* 2 & 3. STICKY NAVIGATION + NORMAL-FLOW FILTER TOOLBAR */}
        <AnalyticsFilterToolbar
          activeTab={activeTab}
          onSelectTab={handleTabChange}
          filters={draftFiltersForTab}
          onChangeFilter={handleChangeFilter}
          onResetFilters={handleResetFilters}
          onRefresh={handleRefresh}
          onExport={handleExport}
          loading={loading}
          exporting={exporting}
          meta={meta}
        />

        {/* 4. ACTIVE TAB CONTENT */}
        <div
          key={activeTab}
          ref={contentRef}
          className="min-w-0 max-w-full animate-in fade-in duration-200 motion-reduce:animate-none"
        >
          <AnalyticsTabView
            tab={activeTab}
            data={response?.data}
            hasCompare={hasCompare}
            loading={loading}
            error={error}
            tableControls={{
              search,
              onSearchChange: (val) => { setSearch(val); setPage(1); },
              sortBy,
              sortDir,
              onSortChange: (col) => {
                if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                else { setSortBy(col); setSortDir('desc'); }
                setPage(1);
              },
              page,
              perPage,
              onPageChange: setPage,
              onPerPageChange: (n) => { setPerPage(n); setPage(1); },
            }}
            onOpenRow={(row, columns) => setDrawerState({ open: true, row, columns })}
          />
        </div>

        <AnalyticsDetailDrawer
          open={drawerState.open}
          row={drawerState.row}
          columns={drawerState.columns}
          onClose={() => setDrawerState((s) => ({ ...s, open: false }))}
        />
      </div>
    </AdminShell>
  );
}
