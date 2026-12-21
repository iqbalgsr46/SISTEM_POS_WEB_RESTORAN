"use client";
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { useEffect, useRef, useState } from 'react';
import { Archive, BarChart3, Bell, ChefHat, Grid, LayoutGrid, LogOut, Menu, Moon, Search, ShoppingBag, Store, Sun, Users, UtensilsCrossed, X } from 'lucide-react';
import { adminNavigation, isAdminRouteActive } from './admin-navigation.mjs';
import { AdminLanguageProvider, useAdminLanguage } from './admin-language';
import { AdminAutoTranslator } from './admin-auto-translate';

const icons = { dashboard: LayoutGrid, orders: ShoppingBag, menu: UtensilsCrossed, tables: Grid, accounts: Users, reports: BarChart3, archive: Archive };
const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC903] focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

function getJakartaGreetingKey() {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Jakarta',
      hour: 'numeric',
      hour12: false,
    }).format(new Date())
  );
  if (hour >= 4 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 15) return 'afternoon';
  if (hour >= 15 && hour < 18) return 'evening';
  return 'night';
}

function AdminLayoutShellInner({ children, account }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { lang, setLang, copy } = useAdminLanguage();
  const s = copy.shell;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [greetingKey, setGreetingKey] = useState('default');
  const [darkMode, setDarkMode] = useState(false);
  const toggleRef = useRef(null);

  const name = session?.user?.name || account?.name || 'Admin';
  const rawRole = String(session?.user?.role || session?.user?.account?.role || account?.role || 'admin').toLowerCase();
  const roleLabel = s.roles[rawRole] || rawRole;
  const greeting = s.greetings[greetingKey] || s.greetings.default;

  useEffect(() => {
    setGreetingKey(getJakartaGreetingKey());
    try {
      const saved = window.localStorage.getItem('admin-theme');
      if (saved === 'dark') setDarkMode(true);
      const savedNav = window.localStorage.getItem('admin-sidebar-open');
      if (savedNav === 'true') setOpen(true);
    } catch {}
  }, []);

  // Sync dark class onto <html> so createPortal modals (e.g. /admin/menu editor) match the active theme
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    return () => {
      root.classList.remove('dark');
    };
  }, [darkMode]);

  const toggleSidebar = () => {
    setOpen(prev => {
      const next = !prev;
      try { window.localStorage.setItem('admin-sidebar-open', next ? 'true' : 'false'); } catch {}
      return next;
    });
  };

  const toggleTheme = () => {
    setDarkMode(prev => {
      const next = !prev;
      try { window.localStorage.setItem('admin-theme', next ? 'dark' : 'light'); } catch {}
      return next;
    });
  };

  const email = session?.user?.email || account?.email || '';
  const image = session?.user?.image;
  const initials = name.split(' ').filter(Boolean).map(word => word[0]).join('').slice(0, 2).toUpperCase();
  const navItems = adminNavigation.map(item => ({
    ...item,
    displayLabel: s.nav[item.href] || item.label,
  }));
  const filtered = navItems.filter(item =>
    `${item.displayLabel} ${item.label}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  useEffect(() => { setQuery(''); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = event => {
      if (event.key === 'Escape') { setOpen(false); toggleRef.current?.focus(); }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  const avatar = className => image
    ? <img src={image} alt="" className={`${className} rounded-full object-cover`} />
    : <span aria-hidden="true" className={`${className} flex items-center justify-center rounded-full bg-slate-800 text-xs font-medium text-white`}>{initials}</span>;

  return <div className={`${darkMode ? 'dark ' : ''}admin-analytics-theme min-h-screen bg-[#070A11] text-slate-800 dark:text-slate-100 antialiased text-[13px] leading-relaxed`}>
    <a href="#admin-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[#FFC903] focus:px-4 focus:py-2 focus:text-slate-950">{s.skipNav}</a>
    {open && (
      <div
        aria-hidden="true"
        onClick={toggleSidebar}
        className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] transition-opacity lg:hidden"
      />
    )}
    <aside
      aria-hidden={!open}
      className={`fixed inset-y-0 left-0 z-50 flex w-64 max-w-[85vw] flex-col bg-[#070A11] text-slate-300 shadow-2xl transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:z-30 lg:shadow-none ${open ? 'translate-x-0' : '-translate-x-full'}`}
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800/40 px-4">
        <Link href="/admin" className={`flex min-w-0 items-center gap-3 rounded-lg ${focusClass}`} aria-label="Mie Elon Musk — Dashboard Admin">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-2 ring-[#FFC903]">
            <img
              src="/images/logo-mie-elon-musk-bw.jpg"
              alt="Logo Mie Elon Musk"
              className="h-full w-full object-cover scale-[1.18]"
            />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold leading-tight tracking-tight text-white">Mie Elon Musk</span>
            <span className="mt-0.5 block truncate text-[11px] font-medium text-slate-400">Omnichannel POS</span>
          </span>
        </Link>
        <button type="button" onClick={toggleSidebar} aria-label={s.closeNavMobile} className={`flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 lg:hidden ${focusClass}`}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div id="admin-sidebar-navigation" className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 pb-4 pt-3">
          <label className="mb-4 flex items-center gap-2 rounded-full border border-slate-800 bg-[#151922] px-3 py-2 focus-within:border-slate-500">
            <Search size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
            <span className="sr-only">{s.searchLabel}</span>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={s.searchPlaceholder} className="min-w-0 w-full bg-transparent text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none" />
          </label>
          <p className="mb-1.5 px-3 text-xs font-medium uppercase tracking-wider text-slate-500">{s.mainMenu}</p>
          <nav aria-label="Navigasi admin" className="space-y-1">
            {filtered.map(({ href, displayLabel, icon }) => {
              const active = isAdminRouteActive(pathname, href);
              const Icon = icons[icon];
              return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex min-h-9 items-center gap-2.5 rounded-full px-3 py-2 text-xs font-medium transition-colors ${focusClass} ${active ? 'bg-[#FFC903] text-slate-950' : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'}`}>
                <Icon size={15} aria-hidden="true" className={active ? 'text-slate-950' : 'text-slate-400'} /><span>{displayLabel}</span>
              </Link>;
            })}
            {!filtered.length && <p role="status" className="px-3 py-2 text-xs text-slate-400">{s.noPageFound}</p>}
          </nav>
          <p className="mb-1.5 mt-6 px-3 text-xs font-medium uppercase tracking-wider text-slate-500">{s.operations}</p>
          <div className="space-y-1">
            <Link href="/pos" className={`flex min-h-9 items-center gap-2.5 rounded-full px-3 py-2 text-xs hover:bg-slate-800/50 hover:text-white ${focusClass}`}><Store size={15} aria-hidden="true" />{s.posScreen}</Link>
            <Link href="/kitchen" className={`flex min-h-9 items-center gap-2.5 rounded-full px-3 py-2 text-xs hover:bg-slate-800/50 hover:text-white ${focusClass}`}><ChefHat size={15} aria-hidden="true" />{s.kitchenScreen}</Link>
          </div>
        </div>
        <div className="mx-3 mb-3 flex shrink-0 items-center justify-between gap-2 rounded-xl border border-slate-800/70 bg-slate-900/80 p-2">
          <div className="flex min-w-0 items-center gap-2">{avatar('h-8 w-8 shrink-0')}<div className="min-w-0"><p className="truncate text-xs font-medium text-white">{name}</p><p className="truncate text-xs text-slate-400">{email || s.roles.admin}</p></div></div>
          <button type="button" onClick={() => signOut({ callbackUrl: '/staff/login' })} title={s.logoutTitle} aria-label={s.logoutTitle} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-red-400 ${focusClass}`}><LogOut size={15} aria-hidden="true" /></button>
        </div>
      </div>
    </aside>
    <div className={`min-w-0 p-2 transition-[margin] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:p-2.5 lg:p-3 ${open ? 'lg:ml-64' : 'lg:ml-0'}`}>
      <div className="flex min-h-[calc(100dvh-16px)] min-w-0 flex-col rounded-[18px] bg-white dark:bg-[#0F172A] shadow-sm transition-colors duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:rounded-[20px] lg:min-h-[calc(100dvh-24px)] lg:rounded-[22px]">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 rounded-t-[18px] border-b border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 px-4 py-4 backdrop-blur-md transition-colors duration-[250ms] sm:rounded-t-[20px] sm:px-6 lg:rounded-t-[22px]">
          <div className="flex min-w-0 items-center gap-3">
            <button
              ref={toggleRef}
              type="button"
              onClick={toggleSidebar}
              aria-controls="admin-sidebar-navigation"
              aria-expanded={open}
              aria-label={open ? s.closeNav : s.openNav}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.97] active:duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC903] motion-reduce:transition-none"
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{greeting}</p>
              <p className="truncate text-base font-semibold tracking-tight text-slate-900 dark:text-white sm:text-lg">{name}</p>
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">{roleLabel}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Language Switcher ID / EN */}
            <div
              role="group"
              aria-label={s.langSwitchLabel}
              className="inline-flex h-8 items-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-[11px] font-semibold"
            >
              {['id', 'en'].map(code => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLang(code)}
                    className={`h-full rounded-full px-2.5 uppercase transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC903] ${
                      active
                        ? 'bg-[#FFC903] text-slate-950'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? s.switchToLight : s.switchToDark}
              title={darkMode ? s.lightMode : s.darkMode}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-amber-300 transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.97] active:duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC903] motion-reduce:transition-none"
            >
              {darkMode ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
            </button>
            <Link href="/admin/accounts" title={s.accountApprovalTitle} aria-label={s.accountApprovalTitle} className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC903]"><Bell size={14} aria-hidden="true" /></Link>
            {avatar('h-8 w-8 shrink-0')}
          </div>
        </header>
        <main id="admin-content" tabIndex={-1} className="min-w-0 flex-1 p-4 outline-none sm:p-5 lg:p-6">{children}</main>
        <AdminAutoTranslator enabled={lang === 'en' && !isAdminRouteActive(pathname, '/admin/accounts')} />
      </div>
    </div>
  </div>;
}

export default function AdminLayoutShell({ children, account }) {
  return (
    <AdminLanguageProvider>
      <AdminLayoutShellInner account={account}>{children}</AdminLayoutShellInner>
    </AdminLanguageProvider>
  );
}
