"use client";

import { useState } from 'react';
import { X } from 'lucide-react';
import { money } from '@/components/admin/admin-ui';

export function DetailModal({ modal, onClose }) {
  if (!modal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-detail-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
          <div>
            <h3 id="report-detail-modal-title" className="text-sm font-semibold text-slate-900 dark:text-white">
              {modal.title}
            </h3>
            {modal.subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{modal.subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {!modal.items?.length ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">Tidak ada data pada kategori ini.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {modal.items.map((item, idx) => (
                <li key={item.id || item.stockId || idx} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{item.primary}</p>
                    {item.secondary && <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{item.secondary}</p>}
                  </div>
                  {item.right && <span className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">{item.right}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function TargetModal({ open, currentDailyTarget, onClose, onSave, busy }) {
  const [input, setInput] = useState(currentDailyTarget ? String(currentDailyTarget) : '');

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const numeric = input.trim() === '' ? null : Math.max(0, parseInt(input.replace(/\D/g, ''), 10) || 0);
    onSave(numeric);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="target-modal-title" className="text-sm font-semibold text-slate-900 dark:text-white">
            Konfigurasi Target Penjualan Harian
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X size={16} />
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Target otomatis dikalikan jumlah hari pada filter periode mingguan/bulanan. Kosongkan untuk menghapus target.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Target Harian (IDR)
            <input
              type="number"
              min="0"
              step="50000"
              placeholder="Contoh: 3000000"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            {input && Number(input) > 0 && (
              <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">Pratinjau: {money(Number(input))} / hari</span>
            )}
          </label>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-slate-900 dark:bg-[#FFC903] px-3.5 py-2 text-xs font-medium text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-[#FFD53D] disabled:opacity-50"
            >
              {busy ? 'Menyimpan...' : 'Simpan Target'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
