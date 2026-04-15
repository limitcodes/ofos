import { createDb } from '@ofos/db';
import { buildWelcomeMessage } from '@ofos/shared';

import type { Env } from './env';
import { handleInboundEmail } from './email/handler';
import { handleAgentRoute } from './routes/agents';
import { handleAuthRoute } from './routes/auth';
import { handleControlPlaneRoute } from './routes/control-plane';
import { processScheduledJob } from './scheduler/consumer';
import { dispatchDueJobs } from './scheduler/tick';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const db = createDb(env.OFOS_DB);
      const url = new URL(request.url);

      if (request.method === 'OPTIONS') {
        return withCors(
          request,
          new Response(null, {
            status: 204,
            headers: {
              'access-control-allow-methods': 'GET,POST,OPTIONS',
              'access-control-allow-headers': 'content-type,authorization',
            },
          }),
        );
      }

      if (url.pathname === '/health') {
        return withCors(request, Response.json({ ok: true, app: env.APP_NAME, dbReady: Boolean(db) }));
      }

      if (url.pathname === '/api/bootstrap') {
        return withCors(
          request,
          Response.json({
            ok: true,
            message: buildWelcomeMessage(env.APP_NAME),
            worker: 'ready',
          }),
        );
      }

      if (url.pathname.startsWith('/api/auth')) {
        const response = await handleAuthRoute(request, env, url.pathname);
        if (response) {
          return withCors(request, response);
        }
      }

      if (url.pathname.startsWith('/api/agents')) {
        const response = await handleAgentRoute(request, env, url.pathname);
        if (response) {
          return withCors(request, response);
        }
      }

      if (
        url.pathname === '/api/threads' ||
        url.pathname.startsWith('/api/threads/') ||
        url.pathname === '/api/memory' ||
        url.pathname === '/api/schedules'
      ) {
        const response = await handleControlPlaneRoute(request, env, url.pathname);
        if (response) {
          return withCors(request, response);
        }
      }

      return withCors(
        request,
        new Response('Ofos edge worker is running.', {
          headers: {
            'content-type': 'text/plain; charset=utf-8',
          },
        }),
      );
    } catch (error) {
      console.error('Unhandled fetch error', error);
      return withCors(request, Response.json({ ok: false, error: 'Internal error' }, { status: 500 }));
    }
  },

  async scheduled(event: ScheduledController, env: Env): Promise<void> {
    const count = await dispatchDueJobs(env);
    console.log('Scheduled tick', event.cron, env.APP_NAME, 'dispatched', count);
  },

  async queue(batch: MessageBatch<unknown>, env: Env): Promise<void> {
    for (const message of batch.messages) {
      const jobId = typeof message.body === 'string' ? message.body : '';
      if (!jobId) {
        message.ack();
        continue;
      }

      try {
        await processScheduledJob(env, jobId);
        message.ack();
      } catch (error) {
        console.error('Queue message failed', jobId, error);
        message.retry();
      }
    }
  },

  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    await handleInboundEmail(message, env);
  },
} satisfies ExportedHandler<Env>;

function withCors(request: Request, response: Response): Response {
  response.headers.set('access-control-allow-origin', request.headers.get('origin') ?? 'http://127.0.0.1:5173');
  response.headers.set('access-control-allow-credentials', 'true');
  response.headers.set('vary', 'origin');
  return response;
}
