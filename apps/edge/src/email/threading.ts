import { threadQueries } from '@ofos/db';

import type { OfosDatabase } from '@ofos/db';

export interface ThreadLookupInput {
  messageId?: string | null;
  inReplyTo?: string | null;
  references: string[];
}

export async function resolveOrCreateThread(params: {
  db: OfosDatabase;
  agentId: string;
  userId: string;
  subject: string;
  headers: ThreadLookupInput;
}) {
  const headerLookup: {
    db: OfosDatabase;
    messageId?: string | null;
    inReplyTo?: string | null;
    references?: string[];
  } = {
    db: params.db,
    references: params.headers.references,
  };

  if (params.headers.messageId !== undefined) {
    headerLookup.messageId = params.headers.messageId;
  }
  if (params.headers.inReplyTo !== undefined) {
    headerLookup.inReplyTo = params.headers.inReplyTo;
  }

  const existing = await threadQueries.findThreadByEmailHeaders({
    ...headerLookup,
  });

  if (existing) {
    return existing.id;
  }

  const rootMessageId = params.headers.messageId ?? `root:${Date.now()}`;
  return threadQueries.createThread({
    db: params.db,
    agentId: params.agentId,
    userId: params.userId,
    subject: params.subject,
    rootMessageId,
  });
}
