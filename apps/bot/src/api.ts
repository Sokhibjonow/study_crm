const BASE = process.env.BOT_API_URL ?? 'http://localhost:4000';
const KEY = process.env.BOT_INTERNAL_KEY ?? 'change_me_internal_key';

async function call<T>(path: string, params: Record<string, string>): Promise<T | null> {
  const url = new URL(`${BASE}/api/internal/bot/${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url, { headers: { 'x-internal-key': KEY } });
  if (!res.ok) return null;
  // Непривязанный пользователь → API отдаёт 200 с пустым телом
  const text = await res.text();
  if (!text) return null;
  return JSON.parse(text) as T;
}

export const botApi = {
  link: (telegramId: string, phone: string) =>
    call<{ linked: boolean; fullName?: string }>('link', { telegramId, phone }),
  linkByToken: (telegramId: string, token: string) =>
    call<{ linked: boolean; fullName?: string }>('link-token', { telegramId, token }),
  profile: (telegramId: string) => call<any>('profile', { telegramId }),
  attendance: (telegramId: string) => call<any[]>('attendance', { telegramId }),
  payment: (telegramId: string) => call<any[]>('payment', { telegramId }),
  schedule: (telegramId: string) => call<any[]>('schedule', { telegramId }),
};
