import { and, asc, eq, isNotNull, lte, or } from 'drizzle-orm';

import type { OfosDatabase } from '../client';
import { scheduledJobs } from '../schema';
import { makeId } from './_utils';

export async function createScheduledJob(params: {
  db: OfosDatabase;
  userId: string;
  agentId: string;
  type: string;
  scheduleKind: 'once' | 'recurring';
  cronExpr?: string | null;
  runAt?: string | null;
  nextRunAt?: string | null;
  payload: Record<string, unknown>;
}) {
  const id = makeId('job');
  await params.db.insert(scheduledJobs).values({
    id,
    userId: params.userId,
    agentId: params.agentId,
    type: params.type,
    scheduleKind: params.scheduleKind,
    cronExpr: params.cronExpr ?? null,
    runAt: params.runAt ?? null,
    nextRunAt: params.nextRunAt ?? params.runAt ?? null,
    payloadJson: JSON.stringify(params.payload),
    status: 'pending',
  });

  return id;
}

export async function getScheduledJobById(params: { db: OfosDatabase; jobId: string }) {
  const rows = await params.db.select().from(scheduledJobs).where(eq(scheduledJobs.id, params.jobId)).limit(1);
  return rows[0] ?? null;
}

export async function listDueScheduledJobs(params: { db: OfosDatabase; nowIso: string; limit?: number }) {
  return params.db
    .select()
    .from(scheduledJobs)
    .where(
      and(
        eq(scheduledJobs.status, 'pending'),
        or(
          and(isNotNull(scheduledJobs.nextRunAt), lte(scheduledJobs.nextRunAt, params.nowIso)),
          and(isNotNull(scheduledJobs.runAt), lte(scheduledJobs.runAt, params.nowIso)),
        ),
      ),
    )
    .orderBy(asc(scheduledJobs.createdAt))
    .limit(params.limit ?? 50);
}

export async function markScheduledJobRunning(params: { db: OfosDatabase; jobId: string }) {
  await params.db
    .update(scheduledJobs)
    .set({ status: 'running', updatedAt: new Date().toISOString() })
    .where(eq(scheduledJobs.id, params.jobId));
}

export async function markScheduledJobDone(params: { db: OfosDatabase; jobId: string; nextRunAt?: string | null }) {
  await params.db
    .update(scheduledJobs)
    .set({
      status: params.nextRunAt ? 'pending' : 'completed',
      lastRunAt: new Date().toISOString(),
      nextRunAt: params.nextRunAt ?? null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(scheduledJobs.id, params.jobId));
}

export async function markScheduledJobFailed(params: { db: OfosDatabase; jobId: string }) {
  await params.db
    .update(scheduledJobs)
    .set({ status: 'failed', updatedAt: new Date().toISOString() })
    .where(eq(scheduledJobs.id, params.jobId));
}

export async function listScheduledJobsByUser(params: { db: OfosDatabase; userId: string }) {
  return params.db.select().from(scheduledJobs).where(eq(scheduledJobs.userId, params.userId)).orderBy(asc(scheduledJobs.createdAt));
}
