'use client';

import { useEffect, useState } from 'react';
import { AttendanceStatus } from '@edutrack/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/lib/toast';
import { SkeletonCards } from '@/components/Skeleton';

interface Group {
  id: string;
  name: string;
  course?: { name: string };
  _count?: { students: number };
}
interface Student { id: string; fullName: string }
interface ScheduleRow { id: string; weekday: number; startTime: string; endTime: string; room?: string }

export function TeacherGroups() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<Group | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [schedule, setSchedule] = useState<ScheduleRow[]>([]);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [section, setSection] = useState<'attendance' | 'grade' | 'announce' | 'schedule'>('attendance');
  const [grade, setGrade] = useState({ studentId: '', title: '', score: '', maxScore: '100', comment: '' });
  const [announce, setAnnounce] = useState({ title: '', body: '' });

  useEffect(() => {
    api<Group[]>('/teachers/me/groups')
      .then(setGroups)
      .catch((e) => toast((e as Error).message, 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openGroup(g: Group) {
    setActive(g);
    setMarks({});
    setSection('attendance');
    setGrade({ studentId: '', title: '', score: '', maxScore: '100', comment: '' });
    setAnnounce({ title: '', body: '' });
    try {
      const [s, sch, lesson] = await Promise.all([
        api<Student[]>(`/students?groupId=${g.id}`),
        api<ScheduleRow[]>(`/schedules?groupId=${g.id}`),
        api<{ id: string }>('/attendance/lessons', {
          method: 'POST',
          body: JSON.stringify({ groupId: g.id, startTime: new Date().toTimeString().slice(0, 5) }),
        }),
      ]);
      setStudents(s);
      setSchedule(sch);
      setLessonId(lesson.id);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  async function save() {
    if (!lessonId) return;
    const payload = Object.entries(marks).map(([studentId, status]) => ({
      studentId,
      status,
      lateMinutes: status === AttendanceStatus.LATE ? 15 : undefined,
    }));
    try {
      await api(`/attendance/lessons/${lessonId}/mark`, {
        method: 'POST',
        body: JSON.stringify({ marks: payload }),
      });
      toast(t('saved'));
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  async function submitGrade(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/grades', {
        method: 'POST',
        body: JSON.stringify({
          studentId: grade.studentId,
          title: grade.title,
          score: Number(grade.score),
          maxScore: Number(grade.maxScore) || 100,
          comment: grade.comment || undefined,
        }),
      });
      setGrade({ studentId: '', title: '', score: '', maxScore: '100', comment: '' });
      toast(t('saved'));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function submitAnnounce(e: React.FormEvent) {
    e.preventDefault();
    if (!active) return;
    try {
      await api('/announcements', {
        method: 'POST',
        body: JSON.stringify({ groupId: active.id, title: announce.title, body: announce.body }),
      });
      setAnnounce({ title: '', body: '' });
      toast(t('sent'));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  const statusBtn = (s: Student, status: AttendanceStatus, label: string, color: string) => (
    <button
      onClick={() => setMarks({ ...marks, [s.id]: status })}
      className={`badge ${marks[s.id] === status ? color : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'}`}
    >
      {label}
    </button>
  );

  if (active) {
    return (
      <div className="space-y-4">
        <button className="text-sm text-brand-600" onClick={() => setActive(null)}>← {t('backToGroups')}</button>
        <h2 className="text-xl font-semibold">{active.name} · {active.course?.name}</h2>

        <div className="flex flex-wrap gap-2">
          {([
            ['attendance', t('attendance')],
            ['grade', t('grades')],
            ['announce', t('announcements')],
            ['schedule', t('schedule')],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setSection(key)}
              className={`badge ${section === key ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {section === 'attendance' && (
          <>
            <div className="card divide-y divide-slate-100 p-0">
              {students.map((s) => (
                <div key={s.id} className="flex items-center justify-between px-4 py-3">
                  <span className="font-medium">{s.fullName}</span>
                  <div className="flex gap-2">
                    {statusBtn(s, AttendanceStatus.PRESENT, t('present'), 'bg-green-100 text-green-700')}
                    {statusBtn(s, AttendanceStatus.LATE, t('late'), 'bg-amber-100 text-amber-700')}
                    {statusBtn(s, AttendanceStatus.ABSENT, t('absent'), 'bg-red-100 text-red-700')}
                  </div>
                </div>
              ))}
              {students.length === 0 && <p className="px-4 py-6 text-center text-slate-400">—</p>}
            </div>
            <div className="flex items-center gap-3">
              <button className="btn-primary" onClick={save} disabled={Object.keys(marks).length === 0}>
                {t('saveAttendance')}
              </button>
            </div>
          </>
        )}

        {section === 'grade' && (
          <form onSubmit={submitGrade} className="card grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">{t('students2')}</label>
              <select className="input" value={grade.studentId} required
                onChange={(e) => setGrade({ ...grade, studentId: e.target.value })}>
                <option value="">{t('pickStudent')}…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="label">{t('testTitle')}</label>
              <input className="input" value={grade.title} required
                onChange={(e) => setGrade({ ...grade, title: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">{t('score')}</label>
                <input className="input" type="number" value={grade.score} required
                  onChange={(e) => setGrade({ ...grade, score: e.target.value })} />
              </div>
              <div>
                <label className="label">{t('maxScore')}</label>
                <input className="input" type="number" value={grade.maxScore}
                  onChange={(e) => setGrade({ ...grade, maxScore: e.target.value })} />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label">{t('comment')}</label>
              <input className="input" value={grade.comment}
                onChange={(e) => setGrade({ ...grade, comment: e.target.value })} />
            </div>
            <div className="flex items-center gap-3 sm:col-span-2">
              <button className="btn-primary">{t('addGrade')}</button>
            </div>
          </form>
        )}

        {section === 'announce' && (
          <form onSubmit={submitAnnounce} className="card grid gap-3">
            <div>
              <label className="label">{t('title')}</label>
              <input className="input" value={announce.title} required
                onChange={(e) => setAnnounce({ ...announce, title: e.target.value })} />
            </div>
            <div>
              <label className="label">{t('message')}</label>
              <textarea className="input min-h-[96px]" value={announce.body} required
                onChange={(e) => setAnnounce({ ...announce, body: e.target.value })} />
            </div>
            <div className="flex items-center gap-3">
              <button className="btn-primary">{t('sendAnnouncement')}</button>
            </div>
          </form>
        )}

        {section === 'schedule' && (
          <div className="card divide-y divide-slate-100 p-0">
            {schedule.length ? (
              schedule.map((s) => (
                <div key={s.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="font-medium">{t('weekdays').split(',')[s.weekday]}</span>
                  <span className="text-slate-600">
                    {s.startTime}–{s.endTime}{s.room ? ` · ${t('room')} ${s.room}` : ''}
                  </span>
                </div>
              ))
            ) : (
              <p className="px-4 py-6 text-center text-slate-400">{t('noLessons')}</p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{t('myGroups')}</h2>
      {loading ? (
        <SkeletonCards count={3} />
      ) : (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => (
          <button key={g.id} className="card text-left hover:border-brand-500" onClick={() => openGroup(g)}>
            <p className="font-semibold">{g.name}</p>
            <p className="text-sm text-slate-500">{g.course?.name}</p>
            <p className="mt-2 text-sm text-slate-400">{g._count?.students ?? 0} учеников</p>
            <p className="mt-2 text-sm font-medium text-brand-600">{t('openLesson')} →</p>
          </button>
        ))}
        {groups.length === 0 && <p className="text-slate-400">—</p>}
      </div>
      )}
    </div>
  );
}
