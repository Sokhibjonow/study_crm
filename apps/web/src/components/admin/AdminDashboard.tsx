'use client';

import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardStats } from '@edutrack/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/lib/toast';
import { Skeleton } from '@/components/Skeleton';

const COLORS = ['#3b6fed', '#2f59c7', '#7aa2f7', '#a5c0ff', '#264aa3'];

interface TrendPoint {
  month: string;
  revenue: number;
  attendanceRate: number;
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-7 w-1/2" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="card space-y-3">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-[260px] w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [trends, setTrends] = useState<TrendPoint[]>([]);

  useEffect(() => {
    api<DashboardStats>('/analytics/dashboard')
      .then(setStats)
      .catch((e) => toast((e as Error).message, 'error'));
    api<TrendPoint[]>('/analytics/trends').then(setTrends).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!stats) return <DashboardSkeleton />;

  const overviewData = [
    { name: t('totalStudents'), value: stats.totalStudents },
    { name: t('activeStudents'), value: stats.activeStudents },
    { name: t('debtors'), value: stats.debtors },
    { name: t('monthlyAbsences'), value: stats.monthlyAbsences },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label={t('totalStudents')} value={stats.totalStudents} />
        <Stat label={t('activeStudents')} value={stats.activeStudents} />
        <Stat label={t('debtors')} value={stats.debtors} />
        <Stat label={t('attendanceRate')} value={`${stats.attendanceRate}%`} />
        <Stat label={t('monthlyRevenue')} value={stats.monthlyRevenue.toLocaleString()} />
        <Stat label={t('monthlyAbsences')} value={stats.monthlyAbsences} />
      </div>

      {trends.length > 0 && (
        <div className="card">
          <h3 className="mb-4 font-semibold">{t('trends')}</h3>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={trends}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis yAxisId="left" fontSize={11} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : `${v}`)} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 100]} unit="%" fontSize={11} />
              <Tooltip />
              <Legend />
              <Bar yAxisId="left" dataKey="revenue" name={t('monthlyRevenue')} fill="#3b6fed" radius={[4, 4, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="attendanceRate" name={t('attendanceRate')} stroke="#16a34a" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-4 font-semibold">{t('overview')}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={overviewData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" fontSize={11} />
              <YAxis allowDecimals={false} fontSize={11} />
              <Tooltip />
              <Bar dataKey="value" fill="#3b6fed" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="mb-4 font-semibold">{t('popularCourses')}</h3>
          {stats.popularCourses.length === 0 ? (
            <p className="text-sm text-slate-400">—</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={stats.popularCourses}
                  dataKey="studentCount"
                  nameKey="courseName"
                  outerRadius={100}
                  label={(e) => e.courseName}
                >
                  {stats.popularCourses.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
