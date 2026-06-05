'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';

function PayMockInner() {
  const params = useSearchParams();
  const paymentId = params.get('payment');
  const provider = params.get('provider') ?? 'payme';
  const amount = params.get('amount');
  const [state, setState] = useState<'idle' | 'paying' | 'done' | 'error'>('idle');

  async function pay() {
    if (!paymentId) return;
    setState('paying');
    try {
      await api(`/payments/webhook/${provider}`, {
        method: 'POST',
        body: JSON.stringify({ paymentId }),
      });
      setState('done');
    } catch {
      setState('error');
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="card w-full max-w-sm text-center">
        <p className="text-xs uppercase tracking-wide text-slate-400">{provider}</p>
        <h1 className="mt-1 text-xl font-semibold">Симуляция онлайн-оплаты</h1>
        {amount && (
          <p className="mt-2 text-2xl font-bold text-brand-600">
            {Number(amount).toLocaleString('ru-RU')} сум
          </p>
        )}
        <p className="mt-2 text-xs text-slate-400">
          Реквизиты мерчанта не настроены — это демонстрационный экран.
        </p>

        {state === 'done' ? (
          <p className="mt-5 font-medium text-green-700">✓ Оплата проведена. Можно закрыть окно.</p>
        ) : state === 'error' ? (
          <p className="mt-5 font-medium text-red-600">Ошибка. Попробуйте ещё раз.</p>
        ) : (
          <button className="btn-primary mt-5 w-full" onClick={pay} disabled={state === 'paying' || !paymentId}>
            {state === 'paying' ? 'Обработка…' : 'Оплатить'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function PayMockPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-slate-400">…</div>}>
      <PayMockInner />
    </Suspense>
  );
}
