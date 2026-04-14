import { asc, eq } from 'drizzle-orm';

import type { OfosDatabase } from '../client';
import { messages } from '../schema';
import { makeId } from './_utils';

export async function createMessage(params: {
  db: OfosDatabase;
  threadId: string;
  direction: 'inbound' | 'outbound';
  providerMessageId?: string | null;
  inReplyTo?: string | null;
  references?: string[];
  fromEmail: string;
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody?: string | null;
  rawStorageKey?: string | null;
}) {
  const id = makeId('msg');
  await params.db.insert(messages).values({
    id,
    threadId: params.threadId,
    direction: params.direction,
    providerMessageId: params.providerMessageId ?? null,
    inReplyTo: params.inReplyTo ?? null,
    references: JSON.stringify(params.references ?? []),
    fromEmail: params.fromEmail,
    toEmail: params.toEmail,
    subject: params.subject,
    textBody: params.textBody,
    htmlBody: params.htmlBody ?? null,
    rawStorageKey: params.rawStorageKey ?? null,
  });

  return id;
}

export async function listMessagesByThread(db: OfosDatabase, threadId: string) {
  return db.select().from(messages).where(eq(messages.threadId, threadId)).orderBy(asc(messages.createdAt));
}
