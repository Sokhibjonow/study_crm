'use client';

import { useEffect, useState } from 'react';
import { AttendanceStatus } from '@edutrack/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Skeleton } from '@/components/Skeleton';

interface AttendanceRow {
  id: string;
  status: AttendanceStatus;
  lateMinutes?: number | null;
  createdAt: string;
  lesson: { date: string; startTime?: string | null; group?: { name: string; course?: { name: string } } };
}
interface GradeRow {
  id: string;
  title: string;
  score: number;
  maxScore: number;
  date: string;
  comment?: string | null;
}

const statusStyle: Record<string, string> = {
  PRESENT: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  LATE: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  ABSENT: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
};

export function StudentHistory({ studentId, name, onClose }: { studentId: string; name: string; onClose: () => void }) {
  const { t } = useI18n();
  const [attendance, setAttendance] = useState<AttendanceRow[] | null>(null);
  const [grades, setGrades] = useState<GradeRow[] | null>(null);

  useEffect(() => {
    api<AttendanceRow[]>(`/attendance/students/${studentId}`).then(setAttendance).catch(() => setAttendance([]));
    api<GradeRow[]>(`/grades?studentId=${studentId}`).then(setGrades).catch(() => setGrades([]));
  }, [studentId]);

  const statusLabel = (s: string) =>
    s === 'PRESENT' ? t('present') : s === 'LATE' ? t('late') : t('absent');

  return (
    <div className="fixed inset-0 z-20 flex items-start justify-center overflow-y-auto bg-black/40 p-4" onClick={onClose}>
      <div className="card my-8 w-full max-w-lg space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">{name}</h3>
          <button className="btn-ghost" onClick={onClose}>{t('close')}</button>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-600 dark:text-slate-300">{t('attendanceHistory')}</p>
          {!attendance ? (
            <Skeleton className="h-20 w-full" />
          ) : attendance.length === 0 ? (
            <p className="text-sm text-slate-400">{t('noData')}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {attendance.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                  <span>
                    {new Date(a.lesson.date).toLocaleDateString()}
                    <span className="ml-2 text-slate-400">{a.lesson.group?.course?.name ?? a.lesson.group?.name ?? ''}</span>
                  </span>
                  <span className={`badge ${statusStyle[a.status] ?? ''}`}>
                    {statusLabel(a.status)}{a.status === 'LATE' && a.lateMinutes ? ` (${a.lateMinutes}′)` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-600 dark:text-slate-300">{t('gradesHistory')}</p>
          {!grades ? (
            <Skeleton className="h-20 w-full" />
          ) : grades.length === 0 ? (
            <p className="text-sm text-slate-400">{t('noData')}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {grades.map((g) => (
                <li key={g.id} className="flex items-center justify-between py-2 text-sm">
                  <span>
                    {g.title}
                    <span className="ml-2 text-slate-400">{new Date(g.date).toLocaleDateString()}</span>
                  </span>
                  <span className="badge bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100">
                    {g.score}/{g.maxScore}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
