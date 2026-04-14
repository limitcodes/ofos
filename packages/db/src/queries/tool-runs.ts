import { eq } from 'drizzle-orm';

import type { OfosDatabase } from '../client';
import { toolRuns } from '../schema';
import { makeId } from './_utils';

export async function startToolRun(params: {
  db: OfosDatabase;
  agentId: string;
  threadId?: string | null;
  toolName: string;
  input: Record<string, unknown>;
}) {
  const id = makeId('trl');
  await params.db.insert(toolRuns).values({
    id,
    agentId: params.agentId,
    threadId: params.threadId ?? null,
    toolName: params.toolName,
    inputJson: JSON.stringify(params.input),
    status: 'running',
  });

  return id;
}

export async function completeToolRun(params: {
  db: OfosDatabase;
  id: string;
  status: 'succeeded' | 'failed';
  output?: Record<string, unknown> | null;
}) {
  await params.db
    .update(toolRuns)
    .set({
      status: params.status,
      outputJson: params.output ? JSON.stringify(params.output) : null,
      completedAt: new Date().toISOString(),
    })
    .where(eq(toolRuns.id, params.id));
}
