import { randomToken, sha256Hex } from './crypto';

const SESSION_COOKIE = 'ofos_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function buildSessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function readSessionToken(request: Request): string | null {
  const header = request.headers.get('cookie');
  if (!header) {
    return null;
  }

  const cookies = header.split(';').map((part) => part.trim());
  for (const cookie of cookies) {
    const [name, value] = cookie.split('=');
    if (name === SESSION_COOKIE && value) {
      return value;
    }
  }

  return null;
}

export async function issueSessionToken(): Promise<{ token: string; tokenHash: string; expiresAt: string }> {
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();
  return { token, tokenHash, expiresAt };
}

export async function hashSessionToken(token: string): Promise<string> {
  return sha256Hex(token);
}
