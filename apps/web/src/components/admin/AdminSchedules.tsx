'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface Group { id: string; name: string }
interface Schedule {
  id: string;
  groupId: string;
  weekday: number;
  startTime: string;
  endTime: string;
  room?: string | null;
  group?: { name: string };
}

export function AdminSchedules() {
  const { t } = useI18n();
  const days = t('weekdays').split(',');
  const [groups, setGroups] = useState<Group[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [form, setForm] = useState({ groupId: '', weekday: 1, startTime: '', endTime: '', room: '' });

  async function load() {
    const [g, s] = await Promise.all([
      api<Group[]>('/groups'),
      api<Schedule[]>('/schedules'),
    ]);
    setGroups(g);
    setSchedules(s);
  }
  useEffect(() => { load().catch(() => {}); }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    await api('/schedules', {
      method: 'POST',
      body: JSON.stringify({
        groupId: form.groupId,
        weekday: Number(form.weekday),
        startTime: form.startTime,
        endTime: form.endTime,
        room: form.room || undefined,
      }),
    });
    setForm({ groupId: '', weekday: 1, startTime: '', endTime: '', room: '' });
    load();
  }

  async function remove(id: string) {
    await api(`/schedules/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{t('schedule')}</h2>

      <form onSubmit={create} className="card grid gap-3 sm:grid-cols-6">
        <select className="input sm:col-span-2" value={form.groupId} required
          onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
          <option value="">{t('group')}…</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <select className="input" value={form.weekday}
          onChange={(e) => setForm({ ...form, weekday: Number(e.target.value) })}>
          {days.map((d, i) => <option key={i} value={i}>{d}</option>)}
        </select>
        <input className="input" type="time" value={form.startTime} required
          onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
        <input className="input" type="time" value={form.endTime} required
          onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
        <input className="input" placeholder={t('room')} value={form.room}
          onChange={(e) => setForm({ ...form, room: e.target.value })} />
        <button className="btn-primary sm:col-span-6">+ {t('add')}</button>
      </form>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-700">
            <tr>
              <th className="px-4 py-3">{t('group')}</th>
              <th className="px-4 py-3">{t('weekday')}</th>
              <th className="px-4 py-3">{t('startTime')}</th>
              <th className="px-4 py-3">{t('endTime')}</th>
              <th className="px-4 py-3">{t('room')}</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((s) => (
              <tr key={s.id} className="border-b border-slate-100 dark:border-slate-800">
                <td className="px-4 py-3 font-medium">{s.group?.name ?? '—'}</td>
                <td className="px-4 py-3">{days[s.weekday]}</td>
                <td className="px-4 py-3">{s.startTime}</td>
                <td className="px-4 py-3">{s.endTime}</td>
                <td className="px-4 py-3">{s.room ?? '—'}</td>
                <td className="px-4 py-3 text-right">
                  <button className="btn-ghost text-red-600" onClick={() => remove(s.id)}>
                    {t('delete')}
                  </button>
                </td>
              </tr>
            ))}
            {schedules.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">—</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
