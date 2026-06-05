'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/lib/toast';
import { SkeletonCards } from '@/components/Skeleton';

interface Group { id: string; name: string }
interface Announcement {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  group?: { name: string };
}

export function AdminAnnouncements() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [groups, setGroups] = useState<Group[]>([]);
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ groupId: '', title: '', body: '' });
  const [busy, setBusy] = useState(false);

  async function load() {
    const [g, a] = await Promise.all([
      api<Group[]>('/groups'),
      api<Announcement[]>('/announcements'),
    ]);
    setGroups(g);
    setItems(a);
  }
  useEffect(() => {
    load()
      .catch((e) => toast((e as Error).message, 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api<{ groups: number; notified: number }>('/announcements', {
        method: 'POST',
        body: JSON.stringify({
          groupId: form.groupId || undefined,
          title: form.title,
          body: form.body,
        }),
      });
      setForm({ groupId: '', title: '', body: '' });
      await load();
      toast(`${t('sentToParents')}: ${res.notified}`);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{t('announcements')}</h2>

      <form onSubmit={submit} className="card grid gap-3">
        <div>
          <label className="label">{t('group')}</label>
          <select className="input" value={form.groupId}
            onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
            <option value="">{t('allGroups')}</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">{t('title')}</label>
          <input className="input" value={form.title} required
            onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </div>
        <div>
          <label className="label">{t('message')}</label>
          <textarea className="input min-h-[96px]" value={form.body} required
            onChange={(e) => setForm({ ...form, body: e.target.value })} />
        </div>
        <div>
          <button className="btn-primary" disabled={busy}>
            {busy ? '…' : t('sendAnnouncement')}
          </button>
        </div>
      </form>

      <h3 className="font-semibold">{t('recentAnnouncements')}</h3>
      {loading ? (
        <SkeletonCards count={3} />
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-400">{t('nothingFound')}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => (
            <li key={a.id} className="card">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium text-slate-800 dark:text-slate-100">{a.title}</p>
                <span className="text-xs text-slate-400">
                  {a.group?.name} · {new Date(a.createdAt).toLocaleDateString()}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{a.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
