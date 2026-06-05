'use client';

import { Locale, useI18n } from '@/lib/i18n';

const locales: Locale[] = ['ru', 'uz', 'en'];

export function LocaleSwitcher() {
  const { locale, setLocale } = useI18n();
  return (
    <div className="flex gap-1 text-xs">
      {locales.map((l) => (
        <button
          key={l}
          onClick={() => setLocale(l)}
          className={`rounded px-2 py-1 uppercase ${
            locale === l ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
