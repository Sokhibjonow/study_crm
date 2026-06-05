'use client';

import { ReactNode, useEffect, useState } from 'react';
import { UserRole } from '@edutrack/shared';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { LocaleSwitcher } from './LocaleSwitcher';

export type Tab = {
  key: string;
  labelKey: string;
};

const tabsByRole: Record<UserRole, Tab[]> = {
  ADMIN: [
    { key: 'dashboard', labelKey: 'dashboard' },
    { key: 'students', labelKey: 'students' },
    { key: 'groups', labelKey: 'groups' },
    { key: 'payments', labelKey: 'payments' },
    { key: 'schedule', labelKey: 'schedule' },
    { key: 'rating', labelKey: 'rating' },
    { key: 'announcements', labelKey: 'announcements' },
    { key: 'reports', labelKey: 'reports' },
    { key: 'profile', labelKey: 'profile' },
  ],
  TEACHER: [
    { key: 'myGroups', labelKey: 'myGroups' },
    { key: 'profile', labelKey: 'profile' },
  ],
  PARENT: [
    { key: 'overview', labelKey: 'overview' },
    { key: 'profile', labelKey: 'profile' },
  ],
};

export function Shell({
  active,
  onTab,
  children,
}: {
  active: string;
  onTab: (key: string) => void;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.theme = next ? 'dark' : 'light';
  };

  if (!user) return null;
  const tabs = tabsByRole[user.role];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <button className="sm:hidden" onClick={() => setOpen((v) => !v)} aria-label="menu">
            ☰
          </button>
          <span className="text-lg font-bold text-brand-600">{t('appName')}</span>
        </div>
        <div className="flex items-center gap-3">
          <LocaleSwitcher />
          <button
            className="btn-ghost px-2 py-1"
            onClick={toggleTheme}
            aria-label={t('theme')}
            title={t('theme')}
          >
            {dark ? '☀' : '☾'}
          </button>
          <span className="hidden text-sm text-slate-500 sm:inline dark:text-slate-400">{user.fullName}</span>
          <button className="btn-ghost" onClick={logout}>
            {t('logout')}
          </button>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-6 px-4 py-6">
        <nav
          className={`${open ? 'block' : 'hidden'} w-full shrink-0 sm:block sm:w-48`}
        >
          <ul className="space-y-1">
            {tabs.map((tab) => (
              <li key={tab.key}>
                <button
                  onClick={() => {
                    onTab(tab.key);
                    setOpen(false);
                  }}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                    active === tab.key
                      ? 'bg-brand-500 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {t(tab.labelKey)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
