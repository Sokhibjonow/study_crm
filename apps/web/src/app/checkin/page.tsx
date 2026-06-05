'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';

interface Result {
  ok: boolean;
  fullName: string;
  group: string | null;
  status: string;
  alreadyMarked: boolean;
  time: string;
}

function CheckinInner() {
  const params = useSearchParams();
  const code = params.get('c');
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!code) {
      setState('error');
      setError('QR-код не распознан');
      return;
    }
    api<Result>('/attendance/checkin', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
      .then((r) => {
        setResult(r);
        setState('ok');
      })
      .catch((e) => {
        setState('error');
        setError(e?.message ?? 'Ошибка отметки');
      });
  }, [code]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="card w-full max-w-sm text-center">
        {state === 'loading' && <p className="text-slate-500">Отмечаем…</p>}

        {state === 'ok' && result && (
          <>
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl">
              ✓
            </div>
            <h1 className="text-xl font-semibold text-slate-800">{result.fullName}</h1>
            <p className="mt-1 text-slate-500">{result.group ?? '—'}</p>
            <p className="mt-4 text-green-700">
              {result.alreadyMarked ? 'Уже был отмечен сегодня' : 'Отмечен «Присутствовал»'}
            </p>
            <p className="mt-1 text-sm text-slate-400">в {result.time}</p>
          </>
        )}

        {state === 'error' && (
          <>
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-3xl">
              ✕
            </div>
            <h1 className="text-lg font-semibold text-slate-800">Не удалось отметить</h1>
            <p className="mt-2 text-sm text-red-600">{error}</p>
          </>
        )}
      </div>
    </div>
  );
}

export default function CheckinPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-slate-400">…</div>}>
      <CheckinInner />
    </Suspense>
  );
}
