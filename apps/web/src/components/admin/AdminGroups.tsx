'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/lib/toast';
import { SkeletonCards } from '@/components/Skeleton';

interface Group {
  id: string;
  name: string;
  course?: { id?: string; name: string } | null;
  teacher?: { id?: string; user?: { fullName: string } } | null;
  _count?: { students: number };
}
interface Course { id: string; name: string }
interface Teacher { id: string; user: { fullName: string } }

export function AdminGroups() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [groups, setGroups] = useState<Group[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', courseId: '', teacherId: '' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCourse, setShowCourse] = useState(false);
  const [course, setCourse] = useState({ name: '', monthlyFee: 0 });

  async function load() {
    const [g, c, te] = await Promise.all([
      api<Group[]>('/groups'),
      api<Course[]>('/courses'),
      api<Teacher[]>('/teachers'),
    ]);
    setGroups(g);
    setCourses(c);
    setTeachers(te);
  }
  useEffect(() => {
    load()
      .catch((e) => toast((e as Error).message, 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setForm({ name: '', courseId: '', teacherId: '' });
    setEditingId(null);
  }

  async function saveGroup(e: FormEvent) {
    e.preventDefault();
    try {
      const body = JSON.stringify({
        name: form.name,
        courseId: form.courseId,
        teacherId: form.teacherId || undefined,
      });
      if (editingId) {
        await api(`/groups/${editingId}`, { method: 'PATCH', body });
      } else {
        await api('/groups', { method: 'POST', body });
      }
      resetForm();
      await load();
      toast(t('saved'));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  function editGroup(g: Group) {
    setEditingId(g.id);
    setForm({
      name: g.name,
      courseId: g.course?.id ?? '',
      teacherId: g.teacher?.id ?? '',
    });
  }

  async function removeGroup(g: Group) {
    if (!window.confirm(`${t('confirmDelete')}\n\n${g.name}`)) return;
    try {
      await api(`/groups/${g.id}`, { method: 'DELETE' });
      if (editingId === g.id) resetForm();
      await load();
      toast(t('deleted'));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function createCourse(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/courses', {
        method: 'POST',
        body: JSON.stringify({ name: course.name, monthlyFee: Number(course.monthlyFee) }),
      });
      setCourse({ name: '', monthlyFee: 0 });
      setShowCourse(false);
      await load();
      toast(t('saved'));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{t('groups')}</h2>
        <button className="btn-ghost" onClick={() => setShowCourse((v) => !v)}>
          + {t('courses')}
        </button>
      </div>

      {showCourse && (
        <form onSubmit={createCourse} className="card grid gap-3 sm:grid-cols-3">
          <input className="input" placeholder={t('courses')} value={course.name} required
            onChange={(e) => setCourse({ ...course, name: e.target.value })} />
          <input className="input" type="number" placeholder="Оплата/мес" value={course.monthlyFee || ''}
            onChange={(e) => setCourse({ ...course, monthlyFee: Number(e.target.value) })} />
          <button className="btn-primary">{t('save')}</button>
        </form>
      )}

      <form onSubmit={saveGroup} className="card grid gap-3 sm:grid-cols-4">
        <input className="input" placeholder={t('group')} value={form.name} required
          onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <select className="input" value={form.courseId} required
          onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
          <option value="">{t('courses')}…</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input" value={form.teacherId}
          onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
          <option value="">Преподаватель…</option>
          {teachers.map((te) => <option key={te.id} value={te.id}>{te.user.fullName}</option>)}
        </select>
        <div className="flex gap-2">
          <button className="btn-primary">{editingId ? t('save') : `+ ${t('add')}`}</button>
          {editingId && (
            <button type="button" className="btn-ghost" onClick={resetForm}>{t('cancel')}</button>
          )}
        </div>
      </form>

      {loading ? (
        <SkeletonCards count={6} />
      ) : (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => (
          <div key={g.id} className="card">
            <p className="font-semibold">{g.name}</p>
            <p className="text-sm text-slate-500">{g.course?.name ?? '—'}</p>
            <p className="mt-2 text-sm">👤 {g.teacher?.user?.fullName ?? '—'}</p>
            <p className="text-sm text-slate-500">{g._count?.students ?? 0} учеников</p>
            <div className="mt-3 flex gap-1">
              <button className="btn-ghost" onClick={() => editGroup(g)}>{t('edit')}</button>
              <button className="btn-ghost text-red-600" onClick={() => removeGroup(g)}>{t('delete')}</button>
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
}
