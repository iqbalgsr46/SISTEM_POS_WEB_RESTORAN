"use client";

import AdminSelect from '@/components/admin/admin-select';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Eye, EyeOff, KeyRound, Plus, X } from 'lucide-react';
import { AdminShell, EmptyState, Feedback, useAdminResource } from '@/components/admin/admin-ui';
import {
  CompactTable,
  CompactField,
  cellClass,
  headClass,
  compactButton,
  compactPrimary,
  compactDanger,
  compactInput,
  compactBadge,
  pillEmerald,
  pillAmber,
  pillRose,
} from '@/components/admin/admin-compact';

const statusLabels = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak', disabled: 'Nonaktif' };
const accountPills = { pending: pillAmber, approved: pillEmerald, rejected: pillRose, disabled: compactBadge };

function getAccountIdentifier(account) {
  return account.username || account.email || `akun-${account.id}`;
}

function getProviderLabel(account) {
  return account.auth_provider === 'local' ? 'Username' : 'Google';
}

function CreateStaffModal({ open, onClose, onCreated }) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('cashier');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const cleanUsername = username.trim().toLowerCase();
    if (name.trim().length < 2) {
      setError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!/^[a-z0-9._-]{4,40}$/.test(cleanUsername)) {
      setError('Username 4-40 karakter (huruf kecil, angka, titik, _, -).');
      return;
    }
    if (password.length < 8) {
      setError('Password awal minimal 8 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          username: cleanUsername,
          email: email.trim() || null,
          password,
          role,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const firstFieldErr = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
        setError(firstFieldErr || data?.message || 'Gagal membuat akun staf.');
        return;
      }
      setName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('cashier');
      onCreated(`Akun staf @${cleanUsername} berhasil dibuat.`);
      onClose();
    } catch {
      setError('Tidak dapat terhubung ke server. Coba ulangi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-staff-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="create-staff-title" className="text-sm font-semibold text-slate-900">
              Tambah akun staf lokal
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Akun langsung aktif (Disetujui) dengan peran pilihan Admin.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 px-5 py-4" noValidate>
          <CompactField label="Nama lengkap">
            <input
              type="text"
              className={compactInput}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Andi Saputra"
              maxLength={120}
              disabled={submitting}
              required
            />
          </CompactField>

          <CompactField label="Username (huruf kecil, tanpa spasi)">
            <input
              type="text"
              className={compactInput}
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
              placeholder="contoh: kasir_andi"
              maxLength={40}
              disabled={submitting}
              required
            />
          </CompactField>

          <CompactField label="Email (opsional)">
            <input
              type="email"
              className={compactInput}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="andi@outlet.id"
              maxLength={255}
              disabled={submitting}
            />
          </CompactField>

          <CompactField label="Password awal (minimal 8 karakter)">
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                className={`${compactInput} pr-9`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                maxLength={128}
                disabled={submitting}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </CompactField>

          <CompactField label="Peran">
            <AdminSelect
              className={compactInput}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              disabled={submitting}
            >
              <option value="cashier">Kasir (/pos)</option>
              <option value="kitchen">Dapur (/kitchen)</option>
              <option value="admin">Admin (/admin)</option>
            </AdminSelect>
          </CompactField>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" className={compactButton} disabled={submitting} onClick={onClose}>
              Batal
            </button>
            <button type="submit" className={compactPrimary} disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Buat akun'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ResetPasswordModal({ account, onClose, onResetDone }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!account) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    if (password.length < 8) {
      setError('Password baru minimal 8 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/accounts/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: account.id, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const firstFieldErr = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
        setError(firstFieldErr || data?.message || 'Gagal mereset password.');
        return;
      }
      setPassword('');
      onResetDone(`Password akun @${account.username} berhasil diperbarui.`);
      onClose();
    } catch {
      setError('Tidak dapat terhubung ke server. Coba ulangi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-password-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="reset-password-title" className="text-sm font-semibold text-slate-900">
              Reset password staf
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {account.name} (@{account.username})
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 px-5 py-4" noValidate>
          <CompactField label="Password baru (minimal 8 karakter)">
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                className={`${compactInput} pr-9`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                maxLength={128}
                disabled={submitting}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </CompactField>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" className={compactButton} disabled={submitting} onClick={onClose}>
              Batal
            </button>
            <button type="submit" className={compactPrimary} disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Simpan password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AccountRow({ account, own, resource, index, onOpenResetPassword }) {
  const [role, setRole] = useState(account.role || 'cashier');
  const locked = resource.busy || resource.loading || !!resource.error || own;
  const identifier = getAccountIdentifier(account);
  const isLocal = account.auth_provider === 'local';

  const save = () => {
    if (locked) return;
    resource.mutate('accounts', 'PATCH', { id: account.id, status: 'approved', role }, 'Peran dan persetujuan akun berhasil disimpan.');
  };
  const reject = () => {
    if (!locked && window.confirm(`Tolak permintaan akses ${identifier}?`)) {
      resource.mutate('accounts', 'PATCH', { id: account.id, status: 'rejected', role: account.role || 'cashier' }, 'Permintaan akses ditolak.');
    }
  };
  const disable = () => {
    if (!locked && account.status !== 'disabled' && window.confirm(`Nonaktifkan akun ${identifier}? Akun tidak lagi dapat mengakses area staf; riwayat akun tetap tersimpan.`)) {
      resource.mutate('accounts', 'DELETE', { id: account.id }, 'Akun berhasil dinonaktifkan.');
    }
  };

  return (
    <tr className={`${index % 2 === 1 ? 'bg-[#F8F9FE]' : 'bg-white'} hover:bg-[#EEF1FA] transition-colors border-t border-[#F0F2F6]`}>
      <td className="w-12 px-4 py-3.5 font-medium text-slate-400 tabular-nums">{index + 1}</td>
      <th scope="row" className={`${cellClass} max-w-64 font-normal`}>
        <span className="block break-words font-medium text-slate-800">
          {account.name || identifier}
          {own && <span className="ml-2 text-[11px] font-normal text-slate-500">Anda</span>}
        </span>
        <span className="block break-all text-[11px] text-slate-500">
          {isLocal ? `@${account.username}` : account.email}
          {isLocal && account.email ? ` · ${account.email}` : ''}
        </span>
      </th>
      <td className={cellClass}>
        <span className={compactBadge}>{getProviderLabel(account)}</span>
      </td>
      <td className={cellClass}>
        <span className={accountPills[account.status] || compactBadge}>
          {statusLabels[account.status] || account.status}
        </span>
      </td>
      <td className={cellClass}>
        <AdminSelect
          aria-label={`Peran ${identifier}`}
          className={`${compactInput} w-28`}
          value={role}
          onChange={(event) => setRole(event.target.value)}
          disabled={locked}
        >
          <option value="cashier">Kasir</option>
          <option value="kitchen">Dapur</option>
          <option value="admin">Admin</option>
        </AdminSelect>
      </td>
      <td className={cellClass}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={account.status === 'pending' ? compactPrimary : compactButton}
            disabled={locked || (account.status === 'approved' && role === account.role)}
            onClick={save}
          >
            {account.status === 'approved' ? 'Simpan peran' : 'Setujui'}
          </button>
          {isLocal && (
            <button
              type="button"
              className={compactButton}
              disabled={resource.busy || resource.loading || !!resource.error}
              onClick={() => onOpenResetPassword(account)}
            >
              <KeyRound className="mr-1 inline h-3 w-3" />
              Reset PW
            </button>
          )}
          {account.status === 'pending' && (
            <button type="button" className={compactDanger} disabled={locked} onClick={reject}>
              Tolak
            </button>
          )}
          <button
            type="button"
            className={compactDanger}
            disabled={locked || account.status === 'disabled'}
            onClick={disable}
          >
            Nonaktifkan
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function AccountsPage() {
  const resource = useAdminResource('accounts');
  const { reload, busy } = resource;
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [localMessage, setLocalMessage] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      if (!busy) reload();
    }, 5000);
    const onFocus = () => {
      if (!busy) reload();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [reload, busy]);

  const { data: session } = useSession();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const filtered = resource.data.filter(
    (account) =>
      (!status || account.status === status) &&
      `${account.name || ''} ${account.email || ''} ${account.username || ''}`
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  const handleActionSuccess = (msg) => {
    setLocalMessage(msg);
    reload();
  };

  return (
    <AdminShell
      title="Akun staf"
      description="Tinjau permintaan akses Google, buat akun username/password staf, dan kelola peran dalam satu daftar."
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={compactPrimary}
            disabled={resource.loading || resource.busy}
            onClick={() => {
              setLocalMessage('');
              setIsCreateOpen(true);
            }}
          >
            <Plus className="mr-1 inline h-3.5 w-3.5" />
            Tambah akun staf
          </button>
          <button
            type="button"
            className={compactButton}
            disabled={resource.loading || resource.busy}
            onClick={resource.reload}
          >
            Muat ulang
          </button>
        </div>
      }
    >
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="min-w-0 w-full sm:w-64">
          <CompactField label="Cari akun">
            <input
              className={compactInput}
              type="search"
              placeholder="Nama, username, atau email"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </CompactField>
        </div>
        <div className="w-full sm:w-44">
          <CompactField label="Status">
            <AdminSelect className={compactInput} value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Semua status</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </AdminSelect>
          </CompactField>
        </div>
        {!resource.loading && !resource.error && (
          <span className="pb-2 text-[11px] text-slate-500">
            {filtered.length} dari {resource.data.length} akun
          </span>
        )}
      </div>

      {localMessage && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
          {localMessage}
        </p>
      )}
      {(resource.loading || resource.error || resource.message) && <Feedback {...resource} />}
      {!resource.loading && !resource.error && !filtered.length && <EmptyState>Tidak ada akun yang cocok.</EmptyState>}
      {!!filtered.length && (
        <CompactTable label="Daftar akses akun staf" className="min-w-[860px]">
          <thead className="border-b border-[#F0F2F6] bg-[#F8F9FE]">
            <tr>
              <th scope="col" className="w-12 px-4 py-3 text-left text-xs font-medium text-slate-500">No</th>
              {['Identitas', 'Tipe login', 'Status', 'Peran', 'Tindakan'].map((label) => (
                <th scope="col" key={label} className={headClass}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F6]">
            {filtered.map((account, index) => {
              const own =
                String(account.id) === String(session?.user?.account?.id) ||
                (!!session?.user?.email && !!account.email && account.email === session.user.email);
              return (
                <AccountRow
                  key={`${account.id}-${account.role}-${account.status}`}
                  account={account}
                  own={own}
                  resource={resource}
                  index={index}
                  onOpenResetPassword={(acc) => {
                    setLocalMessage('');
                    setResetTarget(acc);
                  }}
                />
              );
            })}
          </tbody>
        </CompactTable>
      )}
      <p className="text-[11px] leading-5 text-slate-500">
        Akun Google baru menunggu persetujuan admin. Akun username/password hanya dapat dibuat dan direset oleh admin dengan enkripsi bcrypt serta proteksi rate limit. Akses akun Anda sendiri tidak dapat diubah; admin terakhir dilindungi server. Penonaktifan tidak menghapus riwayat.
      </p>

      <CreateStaffModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={handleActionSuccess}
      />
      <ResetPasswordModal
        account={resetTarget}
        onClose={() => setResetTarget(null)}
        onResetDone={handleActionSuccess}
      />
    </AdminShell>
  );
}
