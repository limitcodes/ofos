import { eq, inArray, or } from 'drizzle-orm';

import type { OfosDatabase } from '../client';
import { messages, threads } from '../schema';
import { firstOrNull, makeId } from './_utils';

export async function createThread(params: {
  db: OfosDatabase;
  agentId: string;
  userId: string;
  subject: string;
  rootMessageId: string;
}) {
  const id = makeId('thd');
  await params.db.insert(threads).values({
    id,
    agentId: params.agentId,
    userId: params.userId,
    subject: params.subject,
    rootMessageId: params.rootMessageId,
  });
  return id;
}

export async function findThreadByEmailHeaders(params: {
  db: OfosDatabase;
  messageId?: string | null;
  inReplyTo?: string | null;
  references?: string[];
}) {
  const lookupIds = [params.messageId, params.inReplyTo, ...(params.references ?? [])].filter(Boolean) as string[];

  if (!lookupIds.length) {
    return null;
  }

  const rows = await params.db
    .select({
      threadId: messages.threadId,
    })
    .from(messages)
    .where(
      or(
        inArray(messages.providerMessageId, lookupIds),
        inArray(messages.inReplyTo, lookupIds),
        inArray(messages.id, lookupIds),
      ),
    )
    .limit(1);

  const match = rows[0];
  if (!match) {
    return null;
  }

  return firstOrNull(params.db.select().from(threads).where(eq(threads.id, match.threadId)).limit(1));
}

export async function listThreadsForUser(db: OfosDatabase, userId: string) {
  return db.select().from(threads).where(eq(threads.userId, userId));
}
