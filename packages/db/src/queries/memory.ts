import { and, eq } from 'drizzle-orm';

import type { OfosDatabase } from '../client';
import { memoryItems } from '../schema';
import { firstOrNull, makeId } from './_utils';

export async function getMemoryByAgent(params: { db: OfosDatabase; userId: string; agentId: string }) {
  return firstOrNull(
    params.db
      .select()
      .from(memoryItems)
      .where(and(eq(memoryItems.userId, params.userId), eq(memoryItems.agentId, params.agentId)))
      .limit(1),
  );
}

export async function upsertMemory(params: {
  db: OfosDatabase;
  userId: string;
  agentId: string;
  content: string;
  tokenEstimate: number;
}) {
  const existing = await getMemoryByAgent({ db: params.db, userId: params.userId, agentId: params.agentId });

  if (existing) {
    await params.db
      .update(memoryItems)
      .set({
        content: params.content,
        tokenEstimate: params.tokenEstimate,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(memoryItems.id, existing.id));
    return existing.id;
  }

  const id = makeId('mem');
  await params.db.insert(memoryItems).values({
    id,
    userId: params.userId,
    agentId: params.agentId,
    content: params.content,
    tokenEstimate: params.tokenEstimate,
  });
  return id;
}
