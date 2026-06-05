'use client';

import { FormEvent, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/lib/toast';

const roleLabel: Record<string, string> = {
  ADMIN: 'Администратор',
  TEACHER: 'Преподаватель',
  PARENT: 'Родитель',
};

export function Profile() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/auth/change-password', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      setForm({ currentPassword: '', newPassword: '' });
      toast(t('passwordChanged'));
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{t('profile')}</h2>

      <div className="card space-y-2">
        <p className="font-medium">{user.fullName}</p>
        <p className="text-sm text-slate-500">{user.email}</p>
        <span className="badge bg-brand-50 text-brand-700">
          {t('role')}: {roleLabel[user.role] ?? user.role}
        </span>
      </div>

      <form onSubmit={submit} className="card grid max-w-md gap-3">
        <p className="font-medium">{t('changePassword')}</p>
        <div>
          <label className="label">{t('currentPassword')}</label>
          <input className="input" type="password" autoComplete="current-password"
            value={form.currentPassword} required
            onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />
        </div>
        <div>
          <label className="label">{t('newPassword')}</label>
          <input className="input" type="password" autoComplete="new-password"
            minLength={6} value={form.newPassword} required
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />
        </div>
        <div>
          <button className="btn-primary" disabled={busy}>
            {busy ? '…' : t('changePassword')}
          </button>
        </div>
      </form>
    </div>
  );
}
