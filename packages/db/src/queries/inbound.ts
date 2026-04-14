import { eq } from 'drizzle-orm';

import type { OfosDatabase } from '../client';
import { inboundEvents } from '../schema';
import { firstOrNull, makeId } from './_utils';

export async function recordInboundEvent(params: {
  db: OfosDatabase;
  providerEventId: string;
  recipient: string;
  sender: string;
  authorized: boolean;
  disposition: string;
}): Promise<{ id: string; duplicate: boolean }> {
  const existing = await firstOrNull(
    params.db
      .select({ id: inboundEvents.id })
      .from(inboundEvents)
      .where(eq(inboundEvents.providerEventId, params.providerEventId))
      .limit(1),
  );

  if (existing) {
    return { id: existing.id, duplicate: true };
  }

  const id = makeId('iev');
  await params.db.insert(inboundEvents).values({
    id,
    providerEventId: params.providerEventId,
    recipient: params.recipient,
    sender: params.sender,
    authorized: params.authorized,
    disposition: params.disposition,
  });

  return { id, duplicate: false };
}

export async function markInboundDisposition(params: {
  db: OfosDatabase;
  eventId: string;
  disposition: string;
  authorized?: boolean;
}): Promise<void> {
  await params.db
    .update(inboundEvents)
    .set({
      disposition: params.disposition,
      authorized: params.authorized,
    })
    .where(eq(inboundEvents.id, params.eventId));
}
