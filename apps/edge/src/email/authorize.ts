import { normalizeEmailAddress } from '@ofos/shared';

export function normalizeSenderEmail(value: string): string {
  const angleMatch = value.match(/<([^>]+)>/);
  const raw = angleMatch?.[1] ?? value;
  return normalizeEmailAddress(raw.replace(/^mailto:/i, ''));
}

export async function assertAuthorizedSender(params: {
  ownerEmail: string;
  senderEmail: string;
}): Promise<{ authorized: true } | { authorized: false; reason: string }> {
  const owner = normalizeEmailAddress(params.ownerEmail);
  const sender = normalizeEmailAddress(params.senderEmail);

  if (owner !== sender) {
    return {
      authorized: false,
      reason: 'sender_mismatch',
    };
  }

  return { authorized: true };
}
