"use client";

import AdminSelect from '@/components/admin/admin-select';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AdminShell, EmptyState, Feedback, useAdminResource } from '@/components/admin/admin-ui';
import { useAdminLanguage } from '@/components/admin/admin-language';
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

const accountPills = {
  pending: pillAmber,
  approved: pillEmerald,
  rejected: pillRose,
  disabled: compactBadge,
};

const modalBackdropClass =
  'fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]';
const modalCardClass =
  'w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900';
const modalHeaderClass =
  'flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4';
const modalTitleClass = 'text-sm font-semibold text-slate-900 dark:text-slate-100';
const modalSubtitleClass = 'mt-0.5 text-[11px] text-slate-500 dark:text-slate-400';
const modalCloseBtnClass =
  'rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer disabled:opacity-50';
const modalErrorClass =
  'rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-200';
const modalLabelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300';
const modalFooterClass =
  'flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800 pt-3';

function getAccountIdentifier(account) {
  return account.username || account.email || `akun-${account.id}`;
}

function getProviderLabel(account, t) {
  return account.auth_provider === 'local' ? t.providers.local : t.providers.google;
}

function CreateStaffModal({ open, onClose, onCreated, t }) {
  const m = t.createModal;
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('cashier');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const cleanUsername = username.trim().toLowerCase();
    if (name.trim().length < 2) {
      setError(m.errName);
      return;
    }
    if (!/^[a-z0-9._-]{4,40}$/.test(cleanUsername)) {
      setError(m.errUsername);
      return;
    }
    if (password.length < 8) {
      setError(m.errPassword);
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
        setError(firstFieldErr || data?.message || m.errGeneric);
        return;
      }
      setName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('cashier');
      onCreated(`${m.successPrefix} @${cleanUsername} ${m.successSuffix}`);
      onClose();
    } catch {
      setError(m.errNetwork);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-staff-title"
      className={modalBackdropClass}
      onClick={() => !submitting && onClose()}
    >
      <div className={modalCardClass} onClick={(e) => e.stopPropagation()}>
        <div className={modalHeaderClass}>
          <h2 id="create-staff-title" className={modalTitleClass}>
            {m.title}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={m.closeLabel}
            className={modalCloseBtnClass}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3.5 px-5 py-4">
          {error && (
            <p role="alert" className={modalErrorClass}>
              {error}
            </p>
          )}

          <label className={modalLabelClass}>
            {m.nameLabel}
            <input
              type="text"
              name="staff_full_name"
              autoComplete="off"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={m.namePlaceholder}
              className={`${compactInput} mt-1 w-full`}
            />
          </label>

          <label className={modalLabelClass}>
            {m.usernameLabel}
            <input
              type="text"
              name="staff_new_username"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
              placeholder={m.usernamePlaceholder}
              className={`${compactInput} mt-1 w-full`}
            />
          </label>

          <label className={modalLabelClass}>
            {m.emailLabel}
            <input
              type="email"
              name="staff_new_email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={m.emailPlaceholder}
              className={`${compactInput} mt-1 w-full`}
            />
          </label>

          <div className={modalLabelClass}>
            <span className="mb-1 block">{m.roleLabel}</span>
            <AdminSelect
              className={`${compactInput} w-full`}
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="cashier">{t.roles.cashier}</option>
              <option value="kitchen">{t.roles.kitchen}</option>
              <option value="admin">{t.roles.admin}</option>
            </AdminSelect>
          </div>

          <label className={modalLabelClass}>
            {m.passwordLabel}
            <div className="relative mt-1">
              <input
                type={showPassword ? 'text' : 'password'}
                name="staff_new_password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={m.passwordPlaceholder}
                className={`${compactInput} w-full pr-9`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? m.hidePassword : m.showPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </label>

          <div className={modalFooterClass}>
            <button type="button" disabled={submitting} onClick={onClose} className={compactButton}>
              {m.cancel}
            </button>
            <button type="submit" disabled={submitting} className={compactPrimary}>
              {submitting ? m.submitting : m.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditStaffModal({ account, own, onClose, onSaved, t }) {
  const m = t.editModal;
  const isLocal = account?.auth_provider === 'local';
  const [name, setName] = useState(account?.name || '');
  const [username, setUsername] = useState(account?.username || '');
  const [email, setEmail] = useState(account?.email || '');
  const [role, setRole] = useState(account?.role || 'cashier');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!account) return;
    setName(account.name || '');
    setUsername(account.username || '');
    setEmail(account.email || '');
    setRole(account.role || 'cashier');
    setError('');
  }, [account]);

  useEffect(() => {
    if (!account) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [account, submitting, onClose]);

  if (!account) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (name.trim().length < 2) {
      setError(m.errName);
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (isLocal && !/^[a-z0-9._-]{4,40}$/.test(cleanUsername)) {
      setError(m.errUsername);
      return;
    }

    const nextStatus = account.status === 'pending' ? 'approved' : account.status;
    const body = {
      id: account.id,
      name: name.trim(),
      status: own ? 'approved' : nextStatus,
      role: own ? 'admin' : role,
      ...(isLocal ? { username: cleanUsername, email: email.trim() || null } : {}),
    };

    setSubmitting(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const firstFieldErr = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
        setError(firstFieldErr || data?.message || m.errGeneric);
        return;
      }
      onSaved(`${m.successPrefix} ${name.trim()} ${m.successSuffix}`);
      onClose();
    } catch {
      setError(m.errNetwork);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-staff-title"
      className={modalBackdropClass}
      onClick={() => !submitting && onClose()}
    >
      <div className={modalCardClass} onClick={(e) => e.stopPropagation()}>
        <div className={modalHeaderClass}>
          <h2 id="edit-staff-title" className={modalTitleClass}>
            {m.title}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={m.closeLabel}
            className={modalCloseBtnClass}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3.5 px-5 py-4">
          {error && (
            <p role="alert" className={modalErrorClass}>
              {error}
            </p>
          )}

          <label className={modalLabelClass}>
            {m.nameLabel}
            <input
              type="text"
              name="edit_staff_name"
              autoComplete="off"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${compactInput} mt-1 w-full`}
            />
          </label>

          {isLocal ? (
            <>
              <label className={modalLabelClass}>
                {m.usernameLabel}
                <input
                  type="text"
                  name="edit_staff_username"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  className={`${compactInput} mt-1 w-full`}
                />
              </label>

              <label className={modalLabelClass}>
                {m.emailLabel}
                <input
                  type="email"
                  name="edit_staff_email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${compactInput} mt-1 w-full`}
                />
              </label>
            </>
          ) : (
            <label className={modalLabelClass}>
              {m.emailLabelRequired}
              <input
                type="email"
                disabled
                value={email}
                className={`${compactInput} mt-1 w-full opacity-70`}
              />
            </label>
          )}

          <div className={modalLabelClass}>
            <span className="mb-1 block">{m.roleLabel}</span>
            <AdminSelect
              disabled={own}
              className={`${compactInput} w-full`}
              value={own ? 'admin' : role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="admin">{t.roles.admin}</option>
              <option value="cashier">{t.roles.cashier}</option>
              <option value="kitchen">{t.roles.kitchen}</option>
            </AdminSelect>
          </div>

          <div className={modalFooterClass}>
            <button type="button" disabled={submitting} onClick={onClose} className={compactButton}>
              {m.cancel}
            </button>
            <button type="submit" disabled={submitting} className={compactPrimary}>
              {submitting ? m.submitting : m.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ResetPasswordModal({ account, onClose, onResetDone, t }) {
  const m = t.resetModal;
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!account) return;
    setPassword('');
    setShowPassword(false);
    setError('');
  }, [account]);

  useEffect(() => {
    if (!account) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [account, submitting, onClose]);

  if (!account) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    if (password.length < 8) {
      setError(m.errPassword);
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
        setError(firstFieldErr || data?.message || m.errGeneric);
        return;
      }
      setPassword('');
      onResetDone(`${m.successPrefix} ${account.name} ${m.successSuffix}`);
      onClose();
    } catch {
      setError(m.errNetwork);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-pw-title"
      className={modalBackdropClass}
      onClick={() => !submitting && onClose()}
    >
      <div className={`${modalCardClass} max-w-sm`} onClick={(e) => e.stopPropagation()}>
        <div className={modalHeaderClass}>
          <div>
            <h2 id="reset-pw-title" className={modalTitleClass}>
              {m.title}
            </h2>
            <p className={modalSubtitleClass}>
              {account.name} (@{account.username})
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={m.closeLabel}
            className={modalCloseBtnClass}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3.5 px-5 py-4">
          {error && (
            <p role="alert" className={modalErrorClass}>
              {error}
            </p>
          )}

          <label className={modalLabelClass}>
            {m.newPasswordLabel}
            <div className="relative mt-1">
              <input
                type={showPassword ? 'text' : 'password'}
                name="reset_staff_password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={m.newPasswordPlaceholder}
                className={`${compactInput} w-full pr-9`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? m.hidePassword : m.showPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </label>

          <div className={modalFooterClass}>
            <button type="button" disabled={submitting} onClick={onClose} className={compactButton}>
              {m.cancel}
            </button>
            <button type="submit" disabled={submitting} className={compactPrimary}>
              {submitting ? m.submitting : m.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ConfirmActionModal({ action, busy, onCancel, onConfirm, t }) {
  const m = t.confirmModal;

  useEffect(() => {
    if (!action) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [action, busy, onCancel]);

  if (!action) return null;

  const isReject = action.kind === 'reject';
  const isDelete = action.kind === 'archive';
  const modalTitle = isDelete ? m.deleteTitle : isReject ? m.rejectTitle : m.disableTitle;
  const modalDesc = isDelete ? m.deleteDesc : isReject ? m.rejectDesc : m.disableDesc;
  const confirmLabel = isDelete ? m.deleteBtn : isReject ? m.rejectBtn : m.disableBtn;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-account-title"
      className={modalBackdropClass}
      onClick={() => !busy && onCancel()}
    >
      <div className={`${modalCardClass} max-w-sm p-5 space-y-4`} onClick={(e) => e.stopPropagation()}>
        <div>
          <h2 id="confirm-account-title" className={modalTitleClass}>
            {modalTitle}
          </h2>
          <p className="mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
            {action.account.name}{' '}
            <span className="font-normal text-slate-500 dark:text-slate-400">
              ({getAccountIdentifier(action.account)})
            </span>
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {modalDesc}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button type="button" disabled={busy} onClick={onCancel} className={compactButton}>
            {m.cancel}
          </button>
          <button type="button" disabled={busy} onClick={onConfirm} className={compactDanger}>
            {busy ? m.processing : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function AccountRow({
  account,
  own,
  resource,
  index,
  onOpenEdit,
  onOpenResetPassword,
  onRequestConfirm,
  t,
}) {
  const locked = resource.loading || resource.busy || !!resource.error || own;
  const isLocal = account.auth_provider === 'local';
  const roleLabel = t.roles[account.role] || t.roles.cashier;

  const activate = () => {
    if (locked) return;
    resource.mutate(
      'accounts',
      'PATCH',
      { id: account.id, status: 'approved', role: account.role || 'cashier' },
      `${t.messages.approvedPrefix} ${account.name} ${t.messages.approvedSuffix}`
    );
  };

  return (
    <tr className="bg-white dark:bg-slate-900/60 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
      <td className="w-12 px-4 py-3.5 align-middle text-xs font-medium text-slate-400 dark:text-slate-500 tabular-nums">
        {index + 1}
      </td>
      <td className={cellClass}>
        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
          {account.name}
          {own && (
            <span className="ml-2 inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
              {t.table.youBadge}
            </span>
          )}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          {isLocal ? `@${account.username}` : account.email}
          {isLocal && account.email ? ` · ${account.email}` : ''}
        </p>
      </td>
      <td className={cellClass}>
        <span className={compactBadge}>{getProviderLabel(account, t)}</span>
      </td>
      <td className={cellClass}>
        <span className={accountPills[account.status] || compactBadge}>
          {t.statuses[account.status] || account.status}
        </span>
      </td>
      <td className={cellClass}>
        <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
          {account.role ? roleLabel : '-'}
        </span>
      </td>
      <td className={cellClass}>
        <div className="flex flex-wrap items-center gap-1.5">
          {account.status === 'pending' && (
            <>
              <button type="button" disabled={locked} onClick={activate} className={compactPrimary}>
                {t.actions.approve}
              </button>
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  if (locked) return;
                  onRequestConfirm({ kind: 'reject', account });
                }}
                className={compactDanger}
              >
                {t.actions.reject}
              </button>
            </>
          )}
          <button
            type="button"
            disabled={resource.loading || resource.busy || !!resource.error}
            onClick={() => onOpenEdit(account, own)}
            className={compactButton}
          >
            <Pencil className="mr-1 inline h-3 w-3" />
            {t.actions.edit}
          </button>
          {isLocal && (
            <button
              type="button"
              disabled={resource.loading || resource.busy || !!resource.error}
              onClick={() => onOpenResetPassword(account)}
              className={compactButton}
            >
              <KeyRound className="mr-1 inline h-3 w-3" />
              {t.actions.resetPw}
            </button>
          )}
          {account.status === 'rejected' || account.status === 'disabled' ? (
            <button type="button" disabled={locked} onClick={activate} className={compactPrimary}>
              {t.actions.activate}
            </button>
          ) : account.status === 'approved' ? (
            <button
              type="button"
              disabled={locked}
              onClick={() => {
                if (locked) return;
                onRequestConfirm({ kind: 'disable', account });
              }}
              className={compactDanger}
            >
              {t.actions.disable}
            </button>
          ) : null}
          <button
            type="button"
            disabled={locked}
            title={t.actions.delete}
            aria-label={`${t.actions.delete} ${account.name}`}
            onClick={() => {
              if (locked) return;
              onRequestConfirm({ kind: 'archive', account });
            }}
            className={`${compactDanger} px-2`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function AccountsPage() {
  const { copy } = useAdminLanguage();
  const t = copy.accounts;
  const resource = useAdminResource('accounts');
  const { reload, busy } = resource;

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null); // { account, own }
  const [resetTarget, setResetTarget] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { kind: 'disable' | 'reject' | 'archive', account }
  const [localMessage, setLocalMessage] = useState('');

  useEffect(() => {
    if (!localMessage) return;
    const timer = setTimeout(() => setLocalMessage(''), 3500);
    return () => clearTimeout(timer);
  }, [localMessage]);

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
  const [roleFilter, setRoleFilter] = useState('');
  const [providerFilter, setProviderFilter] = useState('');

  const accounts = Array.isArray(resource.data) ? resource.data : [];
  const totalCount = accounts.length;

  const filtered = accounts.filter((account) => {
    if (status && account.status !== status) return false;
    if (roleFilter && account.role !== roleFilter) return false;
    if (providerFilter && account.auth_provider !== providerFilter) return false;
    const hay = `${account.name || ''} ${account.email || ''} ${account.username || ''}`.toLowerCase();
    return hay.includes(search.toLowerCase());
  });

  const handleActionSuccess = (msg) => {
    setLocalMessage(msg);
    reload();
  };

  const handleExecuteConfirm = async () => {
    if (!confirmAction) return;
    const { kind, account } = confirmAction;
    const isReject = kind === 'reject';
    const isDelete = kind === 'archive';
    const ok = isDelete
      ? await resource.mutate(
          'accounts',
          'DELETE',
          { id: account.id },
          `${t.messages.deletedPrefix} ${account.name} ${t.messages.deletedSuffix}`
        )
      : await resource.mutate(
          'accounts',
          'PATCH',
          { id: account.id, status: isReject ? 'rejected' : 'disabled', role: null },
          isReject
            ? `${t.messages.rejectedPrefix} ${account.name} ${t.messages.rejectedSuffix}`
            : `${t.messages.disabledPrefix} ${account.name} ${t.messages.disabledSuffix}`
        );
    if (ok) {
      setLocalMessage('');
      setConfirmAction(null);
    }
  };

  return (
    <AdminShell
      title={t.title}
      description={t.description}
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
            {t.addStaff}
          </button>
          <button
            type="button"
            className={compactButton}
            disabled={resource.loading || resource.busy}
            onClick={() => reload({ force: true })}
          >
            {t.reload}
          </button>
        </div>
      }
    >
      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="min-w-0 w-full sm:w-64">
          <CompactField label={t.filters.searchLabel}>
            <input
              className={compactInput}
              type="search"
              placeholder={t.filters.searchPlaceholder}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </CompactField>
        </div>
        <div className="w-full sm:w-40">
          <CompactField label={t.filters.statusLabel}>
            <AdminSelect
              className={compactInput}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">{t.filters.allStatus}</option>
              {Object.entries(t.statuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </AdminSelect>
          </CompactField>
        </div>
        <div className="w-full sm:w-36">
          <CompactField label={t.filters.roleLabel}>
            <AdminSelect
              className={compactInput}
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="">{t.filters.allRole}</option>
              {Object.entries(t.roles).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </AdminSelect>
          </CompactField>
        </div>
        <div className="w-full sm:w-36">
          <CompactField label={t.filters.providerLabel}>
            <AdminSelect
              className={compactInput}
              value={providerFilter}
              onChange={(event) => setProviderFilter(event.target.value)}
            >
              <option value="">{t.filters.allProvider}</option>
              <option value="google">{t.providers.google}</option>
              <option value="local">{t.providers.local}</option>
            </AdminSelect>
          </CompactField>
        </div>
        {!resource.loading && !resource.error && (
          <span className="pb-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} {t.filters.countSuffix} {totalCount} {t.filters.accountWord}
          </span>
        )}
      </div>

      {(resource.loading || resource.error) && <Feedback error={resource.error} loading={resource.loading} />}
      {(localMessage || resource.message) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{localMessage || resource.message}</span>
          {localMessage && (
            <button
              type="button"
              onClick={() => setLocalMessage('')}
              aria-label="Tutup notifikasi"
              className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
      {!resource.loading && !resource.error && !filtered.length && (
        <EmptyState>{t.table.empty}</EmptyState>
      )}
      {!!filtered.length && (
        <CompactTable label={t.table.caption} className="min-w-[860px]">
          <thead className="border-b border-[#F0F2F6] dark:border-slate-800 bg-[#F8F9FE] dark:bg-slate-800/70">
            <tr>
              <th scope="col" className="w-12 px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.table.no}
              </th>
              {[
                t.table.identity,
                t.table.provider,
                t.table.status,
                t.table.role,
                t.table.actions,
              ].map((label) => (
                <th scope="col" key={label} className={headClass}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F6] dark:divide-slate-800">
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
                  t={t}
                  onOpenEdit={(acc, isOwn) => {
                    setLocalMessage('');
                    setEditTarget({ account: acc, own: isOwn });
                  }}
                  onOpenResetPassword={(acc) => {
                    setLocalMessage('');
                    setResetTarget(acc);
                  }}
                  onRequestConfirm={(payload) => {
                    setLocalMessage('');
                    setConfirmAction(payload);
                  }}
                />
              );
            })}
          </tbody>
        </CompactTable>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        {t.footnote}
      </p>

      <CreateStaffModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={handleActionSuccess}
        t={t}
      />
      <EditStaffModal
        account={editTarget?.account || null}
        own={Boolean(editTarget?.own)}
        onClose={() => setEditTarget(null)}
        onSaved={handleActionSuccess}
        t={t}
      />
      <ResetPasswordModal
        account={resetTarget}
        onClose={() => setResetTarget(null)}
        onResetDone={handleActionSuccess}
        t={t}
      />
      <ConfirmActionModal
        action={confirmAction}
        busy={resource.busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleExecuteConfirm}
        t={t}
      />
    </AdminShell>
  );
}
