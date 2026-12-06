"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  PartyPopper,
  Pencil,
  Plus,
  Store,
  Tag,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { jakartaDate } from '@/features/admin/admin-data.mjs';
import { requestRestaurant } from '@/lib/restaurant-api';
import {
  usePrefersReducedMotion,
  useStandardMorph,
} from '@/features/admin/reports/chart-animation';

const CARD_SHELL =
  'flex h-full flex-col justify-between rounded-[18px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-[20px] shadow-sm transition-colors duration-150';

const EASE_CALENDAR = 'cubic-bezier(0.4, 0.2, 0.2, 1)';

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const CATEGORIES = {
  promosi: {
    key: 'promosi',
    label: 'Promosi',
    color: '#D97706',
    dotClass: 'bg-[#D97706]',
    iconBg: 'bg-amber-50 dark:bg-amber-950/60 text-[#D97706] dark:text-amber-400',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    icon: Tag,
  },
  event: {
    key: 'event',
    label: 'Event Restoran',
    color: '#9333EA',
    dotClass: 'bg-[#9333EA]',
    iconBg: 'bg-purple-50 dark:bg-purple-950/60 text-[#9333EA] dark:text-purple-400',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/60',
    icon: PartyPopper,
  },
  operasional: {
    key: 'operasional',
    label: 'Operasional',
    color: '#059669',
    dotClass: 'bg-[#059669]',
    iconBg: 'bg-emerald-50 dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-400',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
    icon: Store,
  },
  internal: {
    key: 'internal',
    label: 'Internal',
    color: '#2563EB',
    dotClass: 'bg-[#2563EB]',
    iconBg: 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/60',
    icon: Users,
  },
};

function getWibNowParts() {
  const now = new Date();
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const timeStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return { dateStr, timeStr };
}

function getAgendaStatus(agenda, wibNow) {
  if (!agenda) return { key: 'upcoming', label: 'Mendatang', badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' };
  const { dateStr, timeStr } = wibNow;

  if (agenda.agendaDate > dateStr) {
    return { key: 'upcoming', label: 'Mendatang', badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' };
  }
  if (agenda.agendaDate < dateStr) {
    return { key: 'done', label: 'Selesai', badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
  }
  if (agenda.isAllDay) {
    return { key: 'ongoing', label: 'Berlangsung', badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' };
  }
  const start = agenda.startTime || '00:00';
  const end = agenda.endTime || '23:59';
  if (timeStr < start) {
    return { key: 'upcoming', label: 'Mendatang', badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' };
  }
  if (timeStr <= end) {
    return { key: 'ongoing', label: 'Berlangsung', badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' };
  }
  return { key: 'done', label: 'Selesai', badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
}

function formatFullDateId(ymd) {
  if (!ymd) return '-';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toYmd(year, monthIndex, day) {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function buildMonthGrid(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();

  const totalCells = startOffset + daysInMonth <= 35 ? 35 : 42;
  const cells = [];

  for (let i = 0; i < totalCells; i++) {
    if (i < startOffset) {
      const dayNum = prevMonthDays - startOffset + i + 1;
      const prevDate = new Date(year, monthIndex - 1, dayNum);
      cells.push({
        ymd: toYmd(prevDate.getFullYear(), prevDate.getMonth(), prevDate.getDate()),
        day: dayNum,
        inCurrentMonth: false,
      });
    } else if (i < startOffset + daysInMonth) {
      const dayNum = i - startOffset + 1;
      cells.push({
        ymd: toYmd(year, monthIndex, dayNum),
        day: dayNum,
        inCurrentMonth: true,
      });
    } else {
      const dayNum = i - (startOffset + daysInMonth) + 1;
      const nextDate = new Date(year, monthIndex + 1, dayNum);
      cells.push({
        ymd: toYmd(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate()),
        day: dayNum,
        inCurrentMonth: false,
      });
    }
  }
  return cells;
}

const AgendaFormModal = memo(function AgendaFormModal({
  open,
  initialDate,
  editingAgenda,
  onClose,
  onSaved,
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('promosi');
  const [agendaDate, setAgendaDate] = useState(initialDate);
  const [isAllDay, setIsAllDay] = useState(false);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFormError('');
    if (editingAgenda) {
      setTitle(editingAgenda.title || '');
      setCategory(editingAgenda.category || 'promosi');
      setAgendaDate(editingAgenda.agendaDate || initialDate);
      setIsAllDay(Boolean(editingAgenda.isAllDay));
      setStartTime(editingAgenda.startTime || '10:00');
      setEndTime(editingAgenda.endTime || '12:00');
      setDescription(editingAgenda.description || '');
    } else {
      setTitle('');
      setCategory('promosi');
      setAgendaDate(initialDate);
      setIsAllDay(false);
      setStartTime('10:00');
      setEndTime('12:00');
      setDescription('');
    }
  }, [open, editingAgenda, initialDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Nama agenda wajib diisi.');
      return;
    }
    if (!category || !CATEGORIES[category]) {
      setFormError('Kategori agenda wajib dipilih.');
      return;
    }
    if (!agendaDate) {
      setFormError('Tanggal agenda wajib diisi.');
      return;
    }
    if (!isAllDay) {
      if (!startTime || !endTime) {
        setFormError('Waktu mulai dan waktu selesai wajib diisi.');
        return;
      }
      if (endTime <= startTime) {
        setFormError('Waktu selesai harus setelah waktu mulai.');
        return;
      }
    }

    setSaving(true);
    setFormError('');
    try {
      const payload = {
        title: cleanTitle,
        category,
        agendaDate,
        isAllDay,
        startTime: isAllDay ? null : startTime,
        endTime: isAllDay ? null : endTime,
        description: description.trim() || null,
      };

      const saved = editingAgenda
        ? await requestRestaurant(`agendas/${editingAgenda.id}`, { method: 'PATCH', body: payload })
        : await requestRestaurant('agendas', { method: 'POST', body: payload });

      onSaved(saved, Boolean(editingAgenda));
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan agenda ke database.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-200 motion-reduce:transition-none ${
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!open}
    >
      <div
        onClick={() => !saving && onClose()}
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingAgenda ? 'Edit Agenda Restoran' : 'Tambah Agenda Restoran'}
        className={`relative z-10 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl transition-[opacity,transform] duration-[220ms] motion-reduce:transition-none ${
          open ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0'
        }`}
        style={{ transitionTimingFunction: EASE_CALENDAR }}
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {editingAgenda ? 'Edit Agenda Restoran' : 'Tambah Agenda Baru'}
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {formError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Nama Agenda <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Peluncuran Menu Baru"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Kategori <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
              >
                {Object.values(CATEGORIES).map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Tanggal Agenda <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={agendaDate}
                onChange={(e) => setAgendaDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={isAllDay}
              onChange={(e) => setIsAllDay(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            Sepanjang Hari
          </label>

          {!isAllDay && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Waktu Mulai <span className="text-rose-500">*</span>
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white tabular-nums focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Waktu Selesai <span className="text-rose-500">*</span>
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white tabular-nums focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Deskripsi / Catatan
            </label>
            <textarea
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Catatan tambahan (opsional)..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#B45309] disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Agenda'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});

const AgendaDetailDrawer = memo(function AgendaDetailDrawer({
  agenda,
  open,
  wibNow,
  onClose,
  onEdit,
  onDelete,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setConfirmDelete(false);
    setDeleteError('');
  }, [agenda?.id, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, deleting, onClose]);

  const cat = agenda ? CATEGORIES[agenda.category] || CATEGORIES.promosi : CATEGORIES.promosi;
  const CatIcon = cat.icon;
  const status = getAgendaStatus(agenda, wibNow);

  const handleConfirmDelete = async () => {
    if (!agenda || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await requestRestaurant(`agendas/${agenda.id}`, { method: 'DELETE' });
      onDelete(agenda.id);
    } catch (err) {
      setDeleteError(err.message || 'Gagal menghapus agenda.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-300 motion-reduce:transition-none ${
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      style={{ transitionTimingFunction: EASE_CALENDAR }}
      aria-hidden={!open}
    >
      <div
        onClick={() => !deleting && onClose()}
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={agenda ? `Detail Agenda ${agenda.title}` : 'Detail Agenda'}
        className={`relative z-10 flex h-full w-full sm:w-[420px] flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl transition-transform duration-300 motion-reduce:transition-none ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{ transitionTimingFunction: EASE_CALENDAR }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${cat.iconBg}`}>
              <CatIcon size={18} />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                {agenda?.title || '-'}
              </h3>
              <span className={`mt-0.5 inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${cat.badgeClass}`}>
                {cat.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            aria-label="Tutup detail agenda"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {agenda && (
            <>
              <div className="grid grid-cols-1 gap-2.5">
                <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Tanggal</span>
                  <p className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                    {formatFullDateId(agenda.agendaDate)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Waktu</span>
                    <p className="mt-0.5 text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                      {agenda.isAllDay
                        ? 'Sepanjang Hari'
                        : `${agenda.startTime} – ${agenda.endTime} WIB`}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Status</span>
                    <p className="mt-1">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${status.badgeClass}`}>
                        {status.label}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Deskripsi</span>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700 dark:text-slate-200">
                    {agenda.description || 'Tidak ada catatan tambahan.'}
                  </p>
                </div>

                {agenda.createdBy && (
                  <div className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <User size={13} />
                      Dibuat oleh
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {agenda.createdBy}
                    </span>
                  </div>
                )}
              </div>

              {deleteError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {deleteError}
                </div>
              )}

              {confirmDelete ? (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                    Hapus agenda &ldquo;{agenda.title}&rdquo;?
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleConfirmDelete}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <button
                    type="button"
                    onClick={() => onEdit(agenda)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    <Pencil size={13} />
                    Edit Agenda
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60"
                  >
                    <Trash2 size={13} />
                    Hapus Agenda
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
});

export const OperationalCalendarSection = memo(function OperationalCalendarSection() {
  const reducedMotion = usePrefersReducedMotion();
  const todayWib = useMemo(() => jakartaDate(), []);
  const [todayYear, todayMonth] = useMemo(() => {
    const [y, m] = todayWib.split('-').map(Number);
    return [y, m - 1];
  }, [todayWib]);

  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth, setViewMonth] = useState(todayMonth);
  const [selectedDate, setSelectedDate] = useState(todayWib);
  const [agendaViewTab, setAgendaViewTab] = useState('selected'); // 'selected' | 'upcoming'

  const [agendas, setAgendas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAgenda, setEditingAgenda] = useState(null);
  const [drawerAgendaId, setDrawerAgendaId] = useState(null);

  const [revealed, setRevealed] = useState(false);
  const [monthTransitioning, setMonthTransitioning] = useState(false);
  const hasRevealedRef = useRef(false);

  const [wibNow, setWibNow] = useState(() => getWibNowParts());

  useEffect(() => {
    const timer = setInterval(() => setWibNow(getWibNowParts()), 30000);
    return () => clearInterval(timer);
  }, []);

  const loadAgendas = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const data = await requestRestaurant('agendas');
      setAgendas(Array.isArray(data) ? data : []);
    } catch (err) {
      if (!silent) setError(err.message || 'Gagal memuat agenda restoran.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAgendas();
  }, [loadAgendas]);

  useEffect(() => {
    if (loading || hasRevealedRef.current) return;
    hasRevealedRef.current = true;
    if (reducedMotion) {
      setRevealed(true);
      return;
    }
    const raf = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(raf);
  }, [loading, reducedMotion]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const triggerMonthAnim = useCallback(() => {
    if (reducedMotion) return;
    setMonthTransitioning(true);
    setTimeout(() => setMonthTransitioning(false), 300);
  }, [reducedMotion]);

  const handlePrevMonth = () => {
    triggerMonthAnim();
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    triggerMonthAnim();
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    if (viewYear !== todayYear || viewMonth !== todayMonth) {
      triggerMonthAnim();
    }
    setViewYear(todayYear);
    setViewMonth(todayMonth);
    setSelectedDate(todayWib);
    setAgendaViewTab('selected');
  };

  const monthCells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const agendasByDate = useMemo(() => {
    const map = new Map();
    for (const item of agendas) {
      const arr = map.get(item.agendaDate) || [];
      arr.push(item);
      map.set(item.agendaDate, arr);
    }
    return map;
  }, [agendas]);

  const displayedAgendas = useMemo(() => {
    if (agendaViewTab === 'upcoming') {
      return agendas.filter((a) => a.agendaDate >= wibNow.dateStr);
    }
    return agendasByDate.get(selectedDate) || [];
  }, [agendaViewTab, agendas, agendasByDate, selectedDate, wibNow.dateStr]);

  const countTargets = useMemo(() => [displayedAgendas.length], [displayedAgendas.length]);
  const [animAgendaCount] = useStandardMorph(countTargets, {
    initialDuration: 200,
    updateDuration: 200,
    ready: !loading,
  });

  const drawerAgenda = useMemo(
    () => agendas.find((a) => a.id === drawerAgendaId) || null,
    [agendas, drawerAgendaId]
  );

  const handleSavedAgenda = (saved, isEdit) => {
    setModalOpen(false);
    setEditingAgenda(null);
    setToast(isEdit ? 'Agenda berhasil diperbarui.' : 'Agenda baru berhasil disimpan.');
    if (saved?.agendaDate) {
      setSelectedDate(saved.agendaDate);
      const [y, m] = saved.agendaDate.split('-').map(Number);
      if (y && m) {
        setViewYear(y);
        setViewMonth(m - 1);
      }
    }
    loadAgendas({ silent: true });
  };

  const handleDeletedAgenda = (deletedId) => {
    setDrawerAgendaId(null);
    setAgendas((prev) => prev.filter((a) => a.id !== deletedId));
    setToast('Agenda berhasil dihapus.');
  };

  return (
    <>
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* LEFT 50%: KALENDER OPERASIONAL */}
        <section aria-label="Kalender Operasional" className={CARD_SHELL}>
          <div>
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <CalendarDays size={17} aria-hidden="true" />
                </span>
                <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
                  Kalender Operasional
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Bulan sebelumnya"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors duration-150"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="min-w-[118px] text-center text-xs font-bold text-slate-900 dark:text-white">
                  {MONTHS_ID[viewMonth]} {viewYear}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Bulan berikutnya"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors duration-150"
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={handleGoToday}
                  className="ml-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors duration-150"
                >
                  Hari Ini
                </button>
              </div>
            </div>

            {/* Weekday Headers (Monday-first) */}
            <div
              className="mt-4 grid gap-1 text-center"
              style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}
            >
              {WEEKDAYS_ID.map((dayName) => (
                <div
                  key={dayName}
                  className="py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div
              className={`mt-1 grid gap-1.5 transition-[opacity,transform] duration-200 motion-reduce:transition-none ${
                monthTransitioning ? 'opacity-60 translate-x-1' : 'opacity-100 translate-x-0'
              }`}
              style={{
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                transitionTimingFunction: EASE_CALENDAR,
              }}
            >
              {monthCells.map((cell, idx) => {
                const isToday = cell.ymd === todayWib;
                const isSelected = cell.ymd === selectedDate;
                const dayAgendas = agendasByDate.get(cell.ymd) || [];
                const uniqueCats = [...new Set(dayAgendas.map((a) => a.category))].slice(0, 3);
                const staggerMs = Math.round((idx / Math.max(1, monthCells.length - 1)) * 1100);

                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    onClick={() => {
                      setSelectedDate(cell.ymd);
                      setAgendaViewTab('selected');
                    }}
                    aria-label={`${formatFullDateId(cell.ymd)}${dayAgendas.length ? `, ${dayAgendas.length} agenda` : ''}`}
                    aria-pressed={isSelected}
                    style={{
                      opacity: revealed ? 1 : 0,
                      transitionProperty: 'opacity, background-color, color, border-color',
                      transitionDuration: revealed ? '900ms, 150ms, 150ms, 150ms' : '150ms',
                      transitionTimingFunction: EASE_CALENDAR,
                      transitionDelay: revealed ? `${staggerMs}ms, 0ms, 0ms, 0ms` : '0ms',
                    }}
                    className={`relative flex min-h-[46px] flex-col items-center justify-center rounded-xl border text-xs font-semibold tabular-nums whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC903] ${
                      isSelected
                        ? 'border-[#B45309] bg-[#CA8A04] text-white shadow-sm'
                        : isToday
                        ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                        : cell.inCurrentMonth
                        ? 'border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900/50 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        : 'border-transparent bg-transparent text-slate-300 dark:text-slate-600 hover:bg-slate-50/50 dark:hover:bg-slate-800/30'
                    }`}
                  >
                    <span className="whitespace-nowrap leading-none">{cell.day}</span>
                    {uniqueCats.length > 0 && (
                      <span className="mt-1 flex items-center gap-0.5">
                        {uniqueCats.map((catKey) => {
                          const cat = CATEGORIES[catKey] || CATEGORIES.promosi;
                          return (
                            <span
                              key={catKey}
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor: isSelected ? '#FFFFFF' : cat.color,
                              }}
                            />
                          );
                        })}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category Legend */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-4 border-t border-slate-100 dark:border-slate-800 pt-3 text-[11px] text-slate-600 dark:text-slate-300">
            {Object.values(CATEGORIES).map((cat) => (
              <span key={cat.key} className="inline-flex items-center gap-1.5 font-medium">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                {cat.label}
              </span>
            ))}
          </div>
        </section>

        {/* RIGHT 50%: RINCIAN AGENDA RESTORAN */}
        <section aria-label="Agenda Restoran" className={CARD_SHELL}>
          <div className="flex flex-1 flex-col min-h-0">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <CalendarClock size={17} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
                    Agenda Restoran
                  </h2>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {agendaViewTab === 'upcoming' ? 'Semua Agenda Mendatang' : formatFullDateId(selectedDate)}
                    </span>
                    <span className="rounded-full bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-amber-800 dark:text-amber-300">
                      {Math.round(animAgendaCount)} Agenda
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingAgenda(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#CA8A04] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-[#B45309]"
              >
                <Plus size={14} />
                Tambah Agenda
              </button>
            </div>

            {/* View Toggle Tabs */}
            <div className="mt-3.5 grid grid-cols-2 gap-1 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-1">
              <button
                type="button"
                onClick={() => setAgendaViewTab('selected')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition-colors duration-150 ${
                  agendaViewTab === 'selected'
                    ? 'bg-amber-50 dark:bg-slate-900 text-amber-800 dark:text-amber-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Tanggal Dipilih
              </button>
              <button
                type="button"
                onClick={() => setAgendaViewTab('upcoming')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition-colors duration-150 ${
                  agendaViewTab === 'upcoming'
                    ? 'bg-amber-50 dark:bg-slate-900 text-amber-800 dark:text-amber-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Agenda Mendatang
              </button>
            </div>

            {/* Agenda List / Empty / Loading / Error */}
            <div className="mt-3.5 flex-1 overflow-y-auto max-h-[340px] pr-1">
              {loading ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                  ))}
                </div>
              ) : error ? (
                <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-5 text-center">
                  <AlertTriangle size={20} className="text-rose-500" />
                  <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
                </div>
              ) : !displayedAgendas.length ? (
                <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 p-5 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
                    <CalendarPlus size={20} />
                  </span>
                  <p className="mt-2.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    Belum Ada Agenda
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {agendaViewTab === 'upcoming'
                      ? 'Belum ada agenda mendatang yang dijadwalkan.'
                      : `Belum ada agenda pada ${formatFullDateId(selectedDate)}.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAgenda(null);
                      setModalOpen(true);
                    }}
                    className="mt-3 rounded-xl bg-slate-900 dark:bg-[#FFC903] px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-[#FFD53D]"
                  >
                    Buat Agenda
                  </button>
                </div>
              ) : (
                <div className="relative space-y-2.5 pl-4 before:absolute before:left-[5px] before:top-3 before:bottom-3 before:w-[1.5px] before:bg-slate-200 dark:before:bg-slate-700">
                  {displayedAgendas.map((agenda, idx) => {
                    const cat = CATEGORIES[agenda.category] || CATEGORIES.promosi;
                    const CatIcon = cat.icon;
                    const status = getAgendaStatus(agenda, wibNow);
                    const staggerMs = Math.min(900, idx * 90);

                    return (
                      <div
                        key={agenda.id}
                        style={{
                          opacity: revealed ? 1 : 0,
                          transform: revealed ? 'translateY(0)' : 'translateY(6px)',
                          transitionProperty: 'opacity, transform',
                          transitionDuration: '800ms',
                          transitionTimingFunction: EASE_CALENDAR,
                          transitionDelay: revealed ? `${staggerMs}ms` : '0ms',
                        }}
                        className="relative"
                      >
                        {/* Timeline Node Dot */}
                        <span
                          aria-hidden="true"
                          className="absolute -left-4 top-5 h-2.5 w-2.5 -translate-x-[0.5px] rounded-full ring-2 ring-white dark:ring-slate-900"
                          style={{ backgroundColor: cat.color }}
                        />

                        <button
                          type="button"
                          onClick={() => setDrawerAgendaId(agenda.id)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/40 p-3 text-left transition-colors duration-150 hover:border-amber-300 dark:hover:border-amber-700/70 hover:bg-slate-50/70 dark:hover:bg-slate-800/70"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cat.iconBg}`}>
                              <CatIcon size={16} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                                {agenda.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {cat.label}
                                {agendaViewTab === 'upcoming' ? ` · ${agenda.agendaDate}` : ''}
                              </p>
                              <p className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400">
                                <Clock size={10} />
                                {agenda.isAllDay
                                  ? 'Sepanjang Hari'
                                  : `${agenda.startTime} – ${agenda.endTime} WIB`}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${status.badgeClass}`}>
                              {status.label}
                            </span>
                            <ChevronRight size={15} className="text-slate-400" />
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      <AgendaFormModal
        open={modalOpen}
        initialDate={selectedDate}
        editingAgenda={editingAgenda}
        onClose={() => {
          setModalOpen(false);
          setEditingAgenda(null);
        }}
        onSaved={handleSavedAgenda}
      />

      <AgendaDetailDrawer
        agenda={drawerAgenda}
        open={Boolean(drawerAgenda)}
        wibNow={wibNow}
        onClose={() => setDrawerAgendaId(null)}
        onEdit={(ag) => {
          setDrawerAgendaId(null);
          setEditingAgenda(ag);
          setModalOpen(true);
        }}
        onDelete={handleDeletedAgenda}
      />
    </>
  );
});
