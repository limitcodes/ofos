import { createDb, scheduledJobQueries } from '@ofos/db';

import type { Env } from '../env';

export async function dispatchDueJobs(env: Env, now = new Date()): Promise<number> {
  const db = createDb(env.OFOS_DB);
  const dueJobs = await scheduledJobQueries.listDueScheduledJobs({
    db,
    nowIso: now.toISOString(),
    limit: 100,
  });

  if (!dueJobs.length) {
    return 0;
  }

  for (const job of dueJobs) {
    await env.SCHEDULE_QUEUE.send(job.id);
  }

  return dueJobs.length;
}
