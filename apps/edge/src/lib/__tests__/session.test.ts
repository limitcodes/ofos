import { describe, expect, it } from 'vitest';

import { buildSessionCookie, clearSessionCookie, readSessionToken } from '../session';

describe('session helpers', () => {
  it('builds and reads session cookie', () => {
    const cookie = buildSessionCookie('abc123');
    const request = new Request('http://localhost', {
      headers: {
        cookie,
      },
    });

    expect(readSessionToken(request)).toBe('abc123');
  });

  it('clears session cookie', () => {
    expect(clearSessionCookie()).toContain('Max-Age=0');
  });
});
