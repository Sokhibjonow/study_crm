'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Skeleton, SkeletonCards } from '@/components/Skeleton';

interface Overview {
  parent?: { fullName: string };
  children: {
    id: string;
    fullName: string;
    courseName: string | null;
    groupName: string | null;
    todaySchedule: { startTime: string; endTime: string; room?: string }[];
    attendanceRate: number | null;
    attendanceThisMonth: { present: number; total: number };
    currentPayment: { status: string; dueDate: string; amount: string } | null;
    recentTests: { id: string; title: string; score: number; maxScore: number }[];
  }[];
  notifications: { id: string; message: string; createdAt: string; type: string }[];
}

interface Announcement {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  group?: { name: string };
}

interface Rank { rank: number; total: number; rating: number }

export function ParentOverview() {
  const { t } = useI18n();
  const [data, setData] = useState<Overview | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [ranks, setRanks] = useState<Record<string, Rank>>({});

  useEffect(() => {
    api<Overview>('/portal/overview')
      .then((d) => {
        setData(d);
        d.children.forEach((c) => {
          api<Rank | null>(`/analytics/rating/${c.id}`)
            .then((r) => { if (r) setRanks((prev) => ({ ...prev, [c.id]: r })); })
            .catch(() => {});
        });
      })
      .catch(() => {});
    api<Announcement[]>('/announcements/for-parent').then(setAnnouncements).catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-1/2" />
        <SkeletonCards count={2} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">
        {t('welcome')}, {data.parent?.fullName}
      </h2>

      {data.children.map((c) => (
        <div key={c.id} className="card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg font-semibold">{c.fullName}</p>
              <p className="text-sm text-slate-500">{c.courseName} · {c.groupName}</p>
            </div>
            <div className="flex gap-2">
              {ranks[c.id] && (
                <span className="badge bg-amber-50 text-amber-700">
                  {t('yourRank')}: {ranks[c.id].rank}/{ranks[c.id].total}
                </span>
              )}
              {c.attendanceRate !== null && (
                <span className="badge bg-brand-50 text-brand-700">
                  {t('attendanceRate')}: {c.attendanceRate}%
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
              <p className="text-xs text-slate-500">{t('todaySchedule')}</p>
              {c.todaySchedule.length ? (
                c.todaySchedule.map((s, i) => (
                  <p key={i} className="text-sm font-medium">{s.startTime}–{s.endTime} {s.room ? `· ${s.room}` : ''}</p>
                ))
              ) : (
                <p className="text-sm text-slate-400">—</p>
              )}
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
              <p className="text-xs text-slate-500">{t('paymentStatus')}</p>
              {c.currentPayment ? (
                <p className="text-sm font-medium">
                  {c.currentPayment.status} · {new Date(c.currentPayment.dueDate).toLocaleDateString()}
                </p>
              ) : (
                <p className="text-sm text-slate-400">—</p>
              )}
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
              <p className="text-xs text-slate-500">{t('attendance')}</p>
              <p className="text-sm font-medium">
                {c.attendanceThisMonth.present} / {c.attendanceThisMonth.total}
              </p>
            </div>
          </div>

          {c.recentTests.length > 0 && (
            <div>
              <p className="mb-1 text-sm font-medium text-slate-600">{t('recentTests')}</p>
              <div className="flex flex-wrap gap-2">
                {c.recentTests.map((tst) => (
                  <span key={tst.id} className="badge bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                    {tst.title}: {tst.score}/{tst.maxScore}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}

      {announcements.length > 0 && (
        <div className="card">
          <h3 className="mb-3 font-semibold">{t('announcements')}</h3>
          <ul className="space-y-3">
            {announcements.map((a) => (
              <li key={a.id} className="border-b border-slate-100 pb-3 last:border-0 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-slate-800 dark:text-slate-100">{a.title}</p>
                  <span className="text-xs text-slate-400">
                    {a.group?.name} · {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{a.body}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <h3 className="mb-3 font-semibold">{t('notifications')}</h3>
        <ul className="space-y-2">
          {data.notifications.map((n) => (
            <li key={n.id} className="border-b border-slate-100 pb-2 text-sm dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-200">{n.message}</span>
              <span className="ml-2 text-xs text-slate-400">
                {new Date(n.createdAt).toLocaleString()}
              </span>
            </li>
          ))}
          {data.notifications.length === 0 && <p className="text-sm text-slate-400">—</p>}
        </ul>
      </div>
    </div>
  );
}
