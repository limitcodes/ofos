import { randomToken, sha256Hex } from './crypto';

// Cloudflare Worker CPU budgets are tight; keep this moderate for v1 reliability.
const PBKDF2_ITERATIONS = 10_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function pbkdf2(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: new TextEncoder().encode(salt),
      iterations: PBKDF2_ITERATIONS,
    },
    key,
    256,
  );

  return bytesToHex(new Uint8Array(bits));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomToken(16);
  const digest = await pbkdf2(password, salt);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${digest}`;
}

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const [method, iterRaw, salt, digest] = encodedHash.split('$');
  if (method !== 'pbkdf2' || !iterRaw || !salt || !digest) {
    return false;
  }

  const iter = Number.parseInt(iterRaw, 10);
  if (!Number.isFinite(iter) || iter <= 0) {
    return false;
  }

  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: new TextEncoder().encode(salt),
      iterations: iter,
    },
    key,
    256,
  );

  const actual = new Uint8Array(bits);
  const expected = hexToBytes(digest);
  if (actual.length !== expected.length) {
    return false;
  }

  let mismatch = 0;
  for (let i = 0; i < actual.length; i += 1) {
    mismatch |= (actual[i] ?? 0) ^ (expected[i] ?? 0);
  }

  if (mismatch !== 0) {
    return false;
  }

  const replayHash = await sha256Hex(`${salt}:${digest}`);
  return Boolean(replayHash);
}
