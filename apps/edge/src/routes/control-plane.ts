import {
  agentQueries,
  createDb,
  memoryQueries,
  messageQueries,
  scheduledJobQueries,
  threadQueries,
} from '@ofos/db';
import { createScheduleRequestSchema } from '@ofos/shared/contracts';

import type { Env } from '../env';
import { requireUser } from '../lib/auth';
import { errorResponse, json, readJson } from '../lib/http';

async function listThreads(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return errorResponse('Not authenticated', 401);
  }

  const db = createDb(env.OFOS_DB);
  const threads = await threadQueries.listThreadsForUser(db, user.id);
  return json({ ok: true, threads });
}

async function listThreadMessages(request: Request, env: Env, threadId: string): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return errorResponse('Not authenticated', 401);
  }

  const db = createDb(env.OFOS_DB);
  const threads = await threadQueries.listThreadsForUser(db, user.id);
  const allowed = threads.some((thread) => thread.id === threadId);
  if (!allowed) {
    return errorResponse('Thread not found', 404);
  }

  const messages = await messageQueries.listMessagesByThread(db, threadId);
  return json({ ok: true, messages });
}

async function getMemory(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return errorResponse('Not authenticated', 401);
  }

  const db = createDb(env.OFOS_DB);
  const agent = await agentQueries.getAgentByUserId(db, user.id);
  if (!agent) {
    return json({ ok: true, memory: null });
  }

  const memory = await memoryQueries.getMemoryByAgent({ db, userId: user.id, agentId: agent.id });
  return json({ ok: true, memory });
}

async function listSchedules(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return errorResponse('Not authenticated', 401);
  }

  const db = createDb(env.OFOS_DB);
  const schedules = await scheduledJobQueries.listScheduledJobsByUser({ db, userId: user.id });
  return json({ ok: true, schedules });
}

async function createSchedule(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return errorResponse('Not authenticated', 401);
  }

  const payload = await readJson(request, createScheduleRequestSchema);
  const db = createDb(env.OFOS_DB);
  const agent = await agentQueries.getAgentByUserId(db, user.id);
  if (!agent) {
    return errorResponse('Create an agent before scheduling', 400);
  }

  const id = await scheduledJobQueries.createScheduledJob({
    db,
    userId: user.id,
    agentId: agent.id,
    type: payload.type,
    scheduleKind: payload.scheduleKind,
    cronExpr: payload.cronExpr ?? null,
    runAt: payload.runAt ?? null,
    nextRunAt: payload.runAt ?? null,
    payload: payload.payload,
  });

  return json({ ok: true, id }, 201);
}

export async function handleControlPlaneRoute(request: Request, env: Env, pathname: string): Promise<Response | null> {
  try {
    if (pathname === '/api/threads' && request.method === 'GET') {
      return listThreads(request, env);
    }

    if (pathname.startsWith('/api/threads/') && pathname.endsWith('/messages') && request.method === 'GET') {
      const [, , , threadId] = pathname.split('/');
      if (!threadId) {
        return errorResponse('Invalid thread id', 400);
      }

      return listThreadMessages(request, env, threadId);
    }

    if (pathname === '/api/memory' && request.method === 'GET') {
      return getMemory(request, env);
    }

    if (pathname === '/api/schedules' && request.method === 'GET') {
      return listSchedules(request, env);
    }

    if (pathname === '/api/schedules' && request.method === 'POST') {
      return createSchedule(request, env);
    }

    return null;
  } catch (error) {
    console.error('Control plane route error', error);
    return errorResponse('Invalid request payload', 400);
  }
}
