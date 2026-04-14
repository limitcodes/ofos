import { describe, expect, it } from 'vitest';

import { assertAuthorizedSender, normalizeSenderEmail } from '../authorize';

describe('email authorization', () => {
  it('normalizes sender addresses with display names', () => {
    expect(normalizeSenderEmail('Alice Example <Alice@Example.com>')).toBe('alice@example.com');
  });

  it('authorizes exact owner sender', async () => {
    await expect(
      assertAuthorizedSender({
        ownerEmail: 'owner@example.com',
        senderEmail: 'OWNER@example.com',
      }),
    ).resolves.toEqual({ authorized: true });
  });

  it('rejects mismatched sender', async () => {
    await expect(
      assertAuthorizedSender({
        ownerEmail: 'owner@example.com',
        senderEmail: 'attacker@example.com',
      }),
    ).resolves.toEqual({ authorized: false, reason: 'sender_mismatch' });
  });
});
