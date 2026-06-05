import { createHmac } from 'crypto';

// Подписанный токен привязки Telegram (namespace "tg:" — несовместим с QR-посещаемости)
function secret(): string {
  return process.env.JWT_SECRET ?? 'edutrack_qr_secret';
}

export function signTgToken(parentId: string): string {
  const sig = createHmac('sha256', secret()).update(`tg:${parentId}`).digest('base64url').slice(0, 16);
  return `${Buffer.from(parentId).toString('base64url')}.${sig}`;
}

/** Возвращает parentId или null, если подпись некорректна. */
export function verifyTgToken(token: string): string | null {
  const [idPart, sig] = (token ?? '').split('.');
  if (!idPart || !sig) return null;
  const parentId = Buffer.from(idPart, 'base64url').toString('utf8');
  const expected = createHmac('sha256', secret()).update(`tg:${parentId}`).digest('base64url').slice(0, 16);
  return sig === expected ? parentId : null;
}
