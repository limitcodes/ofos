import { eq } from 'drizzle-orm';

import type { OfosDatabase } from '../client';
import { agents } from '../schema';
import { firstOrNull, makeId } from './_utils';

export async function getAgentByUserId(db: OfosDatabase, userId: string) {
  return firstOrNull(db.select().from(agents).where(eq(agents.userId, userId)).limit(1));
}

export async function getAgentByLocalPart(db: OfosDatabase, localPart: string) {
  return firstOrNull(db.select().from(agents).where(eq(agents.localPart, localPart)).limit(1));
}

export async function createAgent(params: {
  db: OfosDatabase;
  userId: string;
  localPart: string;
  fullAddress: string;
}) {
  const id = makeId('agt');
  await params.db.insert(agents).values({
    id,
    userId: params.userId,
    localPart: params.localPart,
    fullAddress: params.fullAddress,
  });

  return id;
}
