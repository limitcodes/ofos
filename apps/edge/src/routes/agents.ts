import { agentQueries, createDb } from '@ofos/db';
import { createAgentRequestSchema } from '@ofos/shared/contracts';
import { buildAgentAddress, isValidAgentLocalPart } from '@ofos/shared/email';

import type { Env } from '../env';
import { requireUser } from '../lib/auth';
import { errorResponse, json, readJson } from '../lib/http';

async function handleCreateAgent(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return errorResponse('Not authenticated', 401);
  }

  if (!user.emailVerified) {
    return errorResponse('Email must be verified before creating an agent', 403);
  }

  const payload = await readJson(request, createAgentRequestSchema);
  if (!isValidAgentLocalPart(payload.localPart)) {
    return errorResponse('Invalid local part', 400);
  }

  const db = createDb(env.OFOS_DB);
  const byUser = await agentQueries.getAgentByUserId(db, user.id);
  if (byUser) {
    return errorResponse('User already has an agent', 409);
  }

  const byLocalPart = await agentQueries.getAgentByLocalPart(db, payload.localPart);
  if (byLocalPart) {
    return errorResponse('Agent name already taken', 409);
  }

  const domain = env.AGENT_DOMAIN ?? 'ofos.limit.codes';
  const fullAddress = buildAgentAddress(payload.localPart, domain);
  const id = await agentQueries.createAgent({
    db,
    userId: user.id,
    localPart: payload.localPart,
    fullAddress,
  });

  return json(
    {
      ok: true,
      agent: {
        id,
        localPart: payload.localPart,
        fullAddress,
      },
    },
    201,
  );
}

async function handleGetMyAgent(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return errorResponse('Not authenticated', 401);
  }

  const db = createDb(env.OFOS_DB);
  const agent = await agentQueries.getAgentByUserId(db, user.id);

  if (!agent) {
    return json({ ok: true, agent: null });
  }

  return json({ ok: true, agent });
}

export async function handleAgentRoute(request: Request, env: Env, pathname: string): Promise<Response | null> {
  try {
    if (pathname === '/api/agents' && request.method === 'POST') {
      return handleCreateAgent(request, env);
    }

    if (pathname === '/api/agents/me' && request.method === 'GET') {
      return handleGetMyAgent(request, env);
    }

    return null;
  } catch (error) {
    console.error('Agent route error', error);
    return errorResponse('Invalid request payload', 400);
  }
}
