'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { SkeletonTable } from '@/components/Skeleton';

interface RatingRow {
  rank: number;
  studentId: string;
  fullName: string;
  groupName: string | null;
  attendanceRate: number;
  avgScore: number;
  rating: number;
}

const medal = (rank: number) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}`);

export function AdminRating() {
  const { t } = useI18n();
  const [rows, setRows] = useState<RatingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<RatingRow[]>('/analytics/rating')
      .then(setRows)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">{t('rating')}</h2>
        <SkeletonTable rows={8} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{t('rating')}</h2>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-700">
            <tr>
              <th className="px-4 py-3">{t('rank')}</th>
              <th className="px-4 py-3">{t('fullName')}</th>
              <th className="px-4 py-3">{t('group')}</th>
              <th className="px-4 py-3">{t('attendanceRate')}</th>
              <th className="px-4 py-3">{t('avgScore')}</th>
              <th className="px-4 py-3">{t('ratingScore')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.studentId} className="border-b border-slate-100 dark:border-slate-800">
                <td className="px-4 py-3 text-lg">{medal(r.rank)}</td>
                <td className="px-4 py-3 font-medium">{r.fullName}</td>
                <td className="px-4 py-3">{r.groupName ?? '—'}</td>
                <td className="px-4 py-3">{r.attendanceRate}%</td>
                <td className="px-4 py-3">{r.avgScore}</td>
                <td className="px-4 py-3">
                  <span className="badge bg-brand-50 text-brand-700">{r.rating}</span>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">—</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
