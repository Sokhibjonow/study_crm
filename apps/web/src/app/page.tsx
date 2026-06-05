'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserRole } from '@edutrack/shared';
import { useAuth } from '@/lib/auth';
import { Shell } from '@/components/Shell';
import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { AdminStudents } from '@/components/admin/AdminStudents';
import { AdminGroups } from '@/components/admin/AdminGroups';
import { AdminPayments } from '@/components/admin/AdminPayments';
import { AdminSchedules } from '@/components/admin/AdminSchedules';
import { AdminRating } from '@/components/admin/AdminRating';
import { AdminReports } from '@/components/admin/AdminReports';
import { AdminAnnouncements } from '@/components/admin/AdminAnnouncements';
import { TeacherGroups } from '@/components/teacher/TeacherGroups';
import { ParentOverview } from '@/components/parent/ParentOverview';
import { Profile } from '@/components/Profile';

const defaultTab: Record<UserRole, string> = {
  ADMIN: 'dashboard',
  TEACHER: 'myGroups',
  PARENT: 'overview',
};

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<string>('');

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user && !tab) setTab(defaultTab[user.role]);
  }, [user, loading, tab, router]);

  if (loading || !user) {
    return <div className="flex min-h-screen items-center justify-center text-slate-400">…</div>;
  }

  return (
    <Shell active={tab} onTab={setTab}>
      {user.role === UserRole.ADMIN && tab === 'dashboard' && <AdminDashboard />}
      {user.role === UserRole.ADMIN && tab === 'students' && <AdminStudents />}
      {user.role === UserRole.ADMIN && tab === 'groups' && <AdminGroups />}
      {user.role === UserRole.ADMIN && tab === 'payments' && <AdminPayments />}
      {user.role === UserRole.ADMIN && tab === 'schedule' && <AdminSchedules />}
      {user.role === UserRole.ADMIN && tab === 'rating' && <AdminRating />}
      {user.role === UserRole.ADMIN && tab === 'announcements' && <AdminAnnouncements />}
      {user.role === UserRole.ADMIN && tab === 'reports' && <AdminReports />}
      {user.role === UserRole.TEACHER && tab === 'myGroups' && <TeacherGroups />}
      {user.role === UserRole.PARENT && tab === 'overview' && <ParentOverview />}
      {tab === 'profile' && <Profile />}
    </Shell>
  );
}
