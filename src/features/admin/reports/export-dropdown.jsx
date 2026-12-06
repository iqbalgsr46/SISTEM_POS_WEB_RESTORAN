"use client";

import { memo, useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';

export const ExportReportDropdown = memo(function ExportReportDropdown({
  onExport,
  exporting = false,
  disabled = false,
  label = 'Export Laporan',
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [open]);

  const heightCls = compact ? 'h-[34px] px-2.5' : 'h-[38px] px-3';

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        disabled={exporting || disabled}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex ${heightCls} items-center gap-1.5 rounded-[10px] bg-gradient-to-r from-[#059669] to-[#047857] text-xs font-semibold text-white shadow-xs transition-[opacity,box-shadow,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:shadow-sm active:scale-[0.97] active:duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100`}
      >
        <Download size={13} />
        <span>{exporting ? 'Mengekspor...' : label}</span>
        <ChevronDown size={13} />
      </button>

      <div
        role="menu"
        aria-hidden={!open}
        className={`absolute right-0 z-50 mt-1.5 w-52 max-w-[calc(100vw-2rem)] origin-top-right rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl transition-[opacity,transform] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          open ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none -translate-y-1.5 opacity-0'
        }`}
      >
          <button
            type="button"
            role="menuitem"
            onClick={() => { setOpen(false); onExport('xlsx'); }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors duration-150 hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/40"
          >
            <FileSpreadsheet size={15} className="text-[#059669]" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => { setOpen(false); onExport('pdf'); }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors duration-150 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <Printer size={15} className="text-[#DC2626]" />
            Export PDF (.pdf)
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => { setOpen(false); onExport('csv'); }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors duration-150 hover:bg-blue-50 dark:hover:bg-blue-950/40"
          >
            <FileText size={15} className="text-[#2563EB]" />
            Export CSV (.csv)
          </button>
        </div>
    </div>
  );
});
