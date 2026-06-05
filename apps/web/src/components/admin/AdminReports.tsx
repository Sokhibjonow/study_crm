'use client';

import { useEffect, useState } from 'react';
import { api, download } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface Student { id: string; fullName: string }

export function AdminReports() {
  const { t } = useI18n();
  const [students, setStudents] = useState<Student[]>([]);
  const [studentId, setStudentId] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api<Student[]>('/students').then(setStudents).catch(() => {});
  }, []);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    try { await fn(); } catch { /* ignore */ } finally { setBusy(null); }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{t('reports')}</h2>

      <div className="card space-y-3">
        <p className="font-medium">{t('exportStudents')} · {t('exportPayments')}</p>
        <div className="flex flex-wrap gap-3">
          <button
            className="btn-primary"
            disabled={busy !== null}
            onClick={() => run('s', () => download('/reports/students/excel', 'students.xlsx'))}
          >
            {busy === 's' ? '…' : t('exportStudents')}
          </button>
          <button
            className="btn-primary"
            disabled={busy !== null}
            onClick={() => run('p', () => download('/reports/payments/excel', 'payments.xlsx'))}
          >
            {busy === 'p' ? '…' : t('exportPayments')}
          </button>
        </div>
      </div>

      <div className="card space-y-3">
        <p className="font-medium">{t('studentReport')}</p>
        <div className="flex flex-wrap items-center gap-3">
          <select className="input max-w-xs" value={studentId}
            onChange={(e) => setStudentId(e.target.value)}>
            <option value="">{t('pickStudent')}…</option>
            {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
          </select>
          <button
            className="btn-primary"
            disabled={!studentId || busy !== null}
            onClick={() => run('pdf', () =>
              download(`/reports/student/${studentId}/pdf`, `student-${studentId}.pdf`))}
          >
            {busy === 'pdf' ? '…' : t('download')} PDF
          </button>
          <button
            className="btn-ghost"
            disabled={!studentId || busy !== null}
            onClick={() => run('contract', () =>
              download(`/reports/student/${studentId}/contract`, `contract-${studentId}.pdf`))}
          >
            {busy === 'contract' ? '…' : t('contract')}
          </button>
        </div>
      </div>
    </div>
  );
}
