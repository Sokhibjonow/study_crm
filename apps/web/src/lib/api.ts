const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

export function setToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem('token', token);
  else localStorage.removeItem('token');
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!res.ok) {
    // Протух токен в активной сессии → выкидываем на логин (но не на самих auth-эндпоинтах)
    if (res.status === 401 && token && !path.startsWith('/auth/')) {
      setToken(null);
      if (typeof window !== 'undefined') window.location.href = '/login';
    }
    let message = `Ошибка ${res.status}`;
    try {
      const body = await res.json();
      message = Array.isArray(body.message) ? body.message.join(', ') : body.message ?? message;
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** Скачивает бинарный файл (PDF/xlsx) с Authorization-заголовком. */
export async function download(path: string, filename: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`${API_URL}/api${path}`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!res.ok) throw new ApiError(res.status, `Ошибка ${res.status}`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Получает бинарный ресурс (например, QR-PNG) как object URL с Authorization-заголовком. */
export async function blobUrl(path: string): Promise<string> {
  const token = getToken();
  const res = await fetch(`${API_URL}/api${path}`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!res.ok) throw new ApiError(res.status, `Ошибка ${res.status}`);
  return URL.createObjectURL(await res.blob());
}
