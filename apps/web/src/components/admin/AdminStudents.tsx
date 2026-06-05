'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { StudentStatus } from '@edutrack/shared';
import { api, blobUrl } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/lib/toast';
import { SkeletonTable } from '@/components/Skeleton';
import { StudentHistory } from '@/components/StudentHistory';

interface Student {
  id: string;
  fullName: string;
  status: string;
  phone?: string | null;
  group?: { id: string; name: string; course?: { name: string } } | null;
  parent?: { fullName: string; phone: string } | null;
}
interface Group {
  id: string;
  name: string;
}

const PAGE_SIZE = 10;
const emptyForm = {
  fullName: '',
  phone: '',
  groupId: '',
  status: StudentStatus.ACTIVE as string,
  parentName: '',
  parentPhone: '',
  telegramId: '',
};

export function AdminStudents() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const [search, setSearch] = useState('');
  const [filterGroup, setFilterGroup] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(1);

  const [modal, setModal] = useState<{ name: string; url: string; hint: string } | null>(null);
  const [historyOf, setHistoryOf] = useState<Student | null>(null);

  async function showImage(path: string, name: string, hint: string) {
    try {
      const url = await blobUrl(path);
      setModal({ name, url, hint });
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  function closeModal() {
    if (modal) URL.revokeObjectURL(modal.url);
    setModal(null);
  }

  async function load() {
    const [s, g] = await Promise.all([api<Student[]>('/students'), api<Group[]>('/groups')]);
    setStudents(s);
    setGroups(g);
  }
  useEffect(() => {
    load()
      .catch((e) => toast((e as Error).message, 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter(
      (s) =>
        (!q || s.fullName.toLowerCase().includes(q)) &&
        (!filterGroup || s.group?.id === filterGroup) &&
        (!filterStatus || s.status === filterStatus),
    );
  }, [students, search, filterGroup, filterStatus]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  function openCreate() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setShowForm(true);
  }
  function openEdit(s: Student) {
    setEditingId(s.id);
    setForm({
      ...emptyForm,
      fullName: s.fullName,
      phone: s.phone ?? '',
      groupId: s.group?.id ?? '',
      status: s.status,
    });
    setShowForm(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      if (editingId) {
        await api(`/students/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: form.fullName,
            phone: form.phone || undefined,
            groupId: form.groupId || undefined,
            status: form.status,
          }),
        });
      } else {
        await api('/students', {
          method: 'POST',
          body: JSON.stringify({
            fullName: form.fullName,
            phone: form.phone || undefined,
            groupId: form.groupId || undefined,
            parent: form.parentName
              ? { fullName: form.parentName, phone: form.parentPhone, telegramId: form.telegramId || undefined }
              : undefined,
          }),
        });
      }
      setForm({ ...emptyForm });
      setShowForm(false);
      setEditingId(null);
      await load();
      toast(t('saved'));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function remove(s: Student) {
    if (!window.confirm(`${t('confirmDelete')}\n\n${s.fullName}`)) return;
    try {
      await api(`/students/${s.id}`, { method: 'DELETE' });
      await load();
      toast(t('deleted'));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  function linkTelegram(s: Student) {
    if (!s.parent) {
      toast(t('noParent'), 'error');
      return;
    }
    showImage(`/students/${s.id}/tg-qr`, s.parent.fullName, t('scanToLink'));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{t('students')}</h2>
        <button className="btn-primary" onClick={openCreate}>
          + {t('add')}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          className="input sm:max-w-xs"
          placeholder={`${t('search')}…`}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="input sm:max-w-[12rem]"
          value={filterGroup}
          onChange={(e) => {
            setFilterGroup(e.target.value);
            setPage(1);
          }}
        >
          <option value="">{t('group')}: {t('all')}</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <select
          className="input sm:max-w-[12rem]"
          value={filterStatus}
          onChange={(e) => {
            setFilterStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">{t('status')}: {t('all')}</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
          <option value="GRADUATED">GRADUATED</option>
        </select>
      </div>

      {showForm && (
        <form onSubmit={onSubmit} className="card grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">{t('fullName')}</label>
            <input className="input" value={form.fullName} required
              onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div>
            <label className="label">{t('phone')}</label>
            <input className="input" value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="label">{t('group')}</label>
            <select className="input" value={form.groupId}
              onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
              <option value="">—</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
          {editingId ? (
            <div>
              <label className="label">{t('status')}</label>
              <select className="input" value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="GRADUATED">GRADUATED</option>
              </select>
            </div>
          ) : (
            <>
              <div />
              <div>
                <label className="label">Родитель — ФИО</label>
                <input className="input" value={form.parentName}
                  onChange={(e) => setForm({ ...form, parentName: e.target.value })} />
              </div>
              <div>
                <label className="label">Родитель — телефон</label>
                <input className="input" value={form.parentPhone}
                  onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} />
              </div>
              <div>
                <label className="label">Telegram ID родителя</label>
                <input className="input" value={form.telegramId}
                  onChange={(e) => setForm({ ...form, telegramId: e.target.value })} />
              </div>
            </>
          )}
          <div className="flex items-end gap-2">
            <button className="btn-primary">{t('save')}</button>
            <button type="button" className="btn-ghost" onClick={() => { setShowForm(false); setEditingId(null); }}>
              {t('cancel')}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <SkeletonTable rows={8} cols={6} />
      ) : (
        <>
          {/* Десктоп: таблица */}
          <div className="card hidden overflow-x-auto p-0 sm:block">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-3">{t('fullName')}</th>
                  <th className="px-4 py-3">{t('group')}</th>
                  <th className="px-4 py-3">Курс</th>
                  <th className="px-4 py-3">Родитель</th>
                  <th className="px-4 py-3">{t('status')}</th>
                  <th className="px-4 py-3 text-right"></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="px-4 py-3 font-medium">{s.fullName}</td>
                    <td className="px-4 py-3">{s.group?.name ?? '—'}</td>
                    <td className="px-4 py-3">{s.group?.course?.name ?? '—'}</td>
                    <td className="px-4 py-3">{s.parent?.fullName ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className="badge bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200">{s.status}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button className="btn-ghost" onClick={() => setHistoryOf(s)}>{t('history')}</button>
                        <button className="btn-ghost" onClick={() => showImage(`/attendance/qr/${s.id}`, s.fullName, t('qrHint'))}>
                          {t('qrCard')}
                        </button>
                        <button className="btn-ghost" onClick={() => linkTelegram(s)}>
                          {t('linkTelegram')}
                        </button>
                        <button className="btn-ghost" onClick={() => openEdit(s)}>{t('edit')}</button>
                        <button className="btn-ghost text-red-600" onClick={() => remove(s)}>{t('delete')}</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">{t('nothingFound')}</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Мобильные: карточки */}
          <div className="space-y-3 sm:hidden">
            {pageRows.map((s) => (
              <div key={s.id} className="card space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{s.fullName}</p>
                  <span className="badge bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200">{s.status}</span>
                </div>
                <p className="text-sm text-slate-500">
                  {s.group?.name ?? '—'} · {s.group?.course?.name ?? '—'}
                </p>
                <p className="text-sm text-slate-500">👤 {s.parent?.fullName ?? '—'}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  <button className="btn-ghost" onClick={() => setHistoryOf(s)}>{t('history')}</button>
                  <button className="btn-ghost" onClick={() => showImage(`/attendance/qr/${s.id}`, s.fullName, t('qrHint'))}>
                    {t('qrCard')}
                  </button>
                  <button className="btn-ghost" onClick={() => linkTelegram(s)}>{t('linkTelegram')}</button>
                  <button className="btn-ghost" onClick={() => openEdit(s)}>{t('edit')}</button>
                  <button className="btn-ghost text-red-600" onClick={() => remove(s)}>{t('delete')}</button>
                </div>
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

      {historyOf && (
        <StudentHistory studentId={historyOf.id} name={historyOf.fullName} onClose={() => setHistoryOf(null)} />
      )}

      {modal && (
        <div className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/40 p-4" onClick={closeModal}>
          <div className="card my-8 max-h-[90vh] max-w-xs overflow-y-auto text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 font-semibold">{modal.name}</h3>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={modal.url} alt="QR" className="mx-auto h-56 w-56 max-w-full sm:h-64 sm:w-64" />
            <p className="mt-2 text-xs text-slate-400">{modal.hint}</p>
            <div className="mt-3 flex justify-center gap-2">
              <button className="btn-primary" onClick={() => window.open(modal.url, '_blank')}>
                {t('print')}
              </button>
              <button className="btn-ghost" onClick={closeModal}>{t('close')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
