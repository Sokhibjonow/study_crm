'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { PaymentStatus } from '@edutrack/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/lib/toast';
import { SkeletonTable } from '@/components/Skeleton';

interface Payment {
  id: string;
  amount: string;
  status: PaymentStatus;
  dueDate: string;
  period: string;
  student?: { fullName: string };
}
interface Student { id: string; fullName: string }

const statusBadge: Record<PaymentStatus, string> = {
  PAID: 'bg-green-100 text-green-700',
  PENDING: 'bg-amber-100 text-amber-700',
  OVERDUE: 'bg-red-100 text-red-700',
};

const PAGE_SIZE = 10;

export function AdminPayments() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ studentId: '', amount: 0, dueDate: '', period: '' });

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(1);

  async function load() {
    const [p, s] = await Promise.all([api<Payment[]>('/payments'), api<Student[]>('/students')]);
    setPayments(p);
    setStudents(s);
  }
  useEffect(() => {
    load()
      .catch((e) => toast((e as Error).message, 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter(
      (p) =>
        (!q || (p.student?.fullName ?? '').toLowerCase().includes(q)) &&
        (!filterStatus || p.status === filterStatus),
    );
  }, [payments, search, filterStatus]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  async function create(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/payments', {
        method: 'POST',
        body: JSON.stringify({
          studentId: form.studentId,
          amount: Number(form.amount),
          dueDate: new Date(form.dueDate).toISOString(),
          period: form.period,
        }),
      });
      setForm({ studentId: '', amount: 0, dueDate: '', period: '' });
      await load();
      toast(t('saved'));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function runReminders() {
    try {
      const r = await api<{ reminders: number; overdue: number }>('/payments/run-reminders', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      await load();
      toast(`${t('reminders')}: ${r.reminders} · ${t('overdue')}: ${r.overdue}`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function markPaid(id: string) {
    try {
      await api(`/payments/${id}/pay`, { method: 'PATCH', body: JSON.stringify({}) });
      await load();
      toast(t('saved'));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function payOnline(id: string, provider: 'payme' | 'click') {
    try {
      const { url } = await api<{ url: string }>(`/payments/${id}/checkout`, {
        method: 'POST',
        body: JSON.stringify({ provider }),
      });
      window.open(url, '_blank');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  const statusLabel = (s: PaymentStatus) =>
    s === 'PAID' ? t('paid') : s === 'PENDING' ? t('pending') : t('overdue');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{t('payments')}</h2>
        <button className="btn-ghost" onClick={runReminders}>{t('runReminders')}</button>
      </div>

      <form onSubmit={create} className="card grid gap-3 sm:grid-cols-5">
        <select className="input" value={form.studentId} required
          onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
          <option value="">{t('students')}…</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
        </select>
        <input className="input" type="number" placeholder="Сумма" value={form.amount || ''} required
          onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
        <input className="input" type="date" value={form.dueDate} required
          onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        <input className="input" placeholder="2026-06" value={form.period} required
          onChange={(e) => setForm({ ...form, period: e.target.value })} />
        <button className="btn-primary">+ {t('add')}</button>
      </form>

      <div className="flex flex-wrap gap-2">
        <input
          className="input sm:max-w-xs"
          placeholder={`${t('search')}…`}
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        <select
          className="input sm:max-w-[12rem]"
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
        >
          <option value="">{t('status')}: {t('all')}</option>
          <option value="PAID">{t('paid')}</option>
          <option value="PENDING">{t('pending')}</option>
          <option value="OVERDUE">{t('overdue')}</option>
        </select>
      </div>

      {loading ? (
        <SkeletonTable rows={8} cols={5} />
      ) : (
        <>
          {/* Десктоп: таблица */}
          <div className="card hidden overflow-x-auto p-0 sm:block">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-3">{t('students')}</th>
                  <th className="px-4 py-3">Сумма</th>
                  <th className="px-4 py-3">Срок</th>
                  <th className="px-4 py-3">{t('status')}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="px-4 py-3 font-medium">{p.student?.fullName ?? '—'}</td>
                    <td className="px-4 py-3">{Number(p.amount).toLocaleString()}</td>
                    <td className="px-4 py-3">{new Date(p.dueDate).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${statusBadge[p.status]}`}>{statusLabel(p.status)}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.status !== 'PAID' && (
                        <div className="flex justify-end gap-1">
                          <button className="btn-ghost" onClick={() => payOnline(p.id, 'payme')}>Payme</button>
                          <button className="btn-ghost" onClick={() => payOnline(p.id, 'click')}>Click</button>
                          <button className="btn-ghost" onClick={() => markPaid(p.id)}>{t('markPaid')}</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">{t('nothingFound')}</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Мобильные: карточки */}
          <div className="space-y-3 sm:hidden">
            {pageRows.map((p) => (
              <div key={p.id} className="card space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{p.student?.fullName ?? '—'}</p>
                  <span className={`badge ${statusBadge[p.status]}`}>{statusLabel(p.status)}</span>
                </div>
                <p className="text-sm text-slate-500">
                  {Number(p.amount).toLocaleString()} · {new Date(p.dueDate).toLocaleDateString()}
                </p>
                {p.status !== 'PAID' && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    <button className="btn-ghost" onClick={() => payOnline(p.id, 'payme')}>Payme</button>
                    <button className="btn-ghost" onClick={() => payOnline(p.id, 'click')}>Click</button>
                    <button className="btn-ghost" onClick={() => markPaid(p.id)}>{t('markPaid')}</button>
                  </div>
                )}
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="card text-center text-slate-400">{t('nothingFound')}</p>
            )}
          </div>
        </>
      )}

      {pageCount > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button className="btn-ghost" disabled={current <= 1} onClick={() => setPage(current - 1)}>
            {t('prev')}
          </button>
          <span className="text-slate-500">{t('page')} {current} / {pageCount}</span>
          <button className="btn-ghost" disabled={current >= pageCount} onClick={() => setPage(current + 1)}>
            {t('next')}
          </button>
        </div>
      )}
    </div>
  );
}
