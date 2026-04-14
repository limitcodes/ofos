import { buildWelcomeMessage, type AppBindings } from '@ofos/shared/index';

export interface Env extends AppBindings {
  APP_NAME: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return Response.json({ ok: true, app: env.APP_NAME });
    }

    if (url.pathname === '/api/bootstrap') {
      return Response.json({
        ok: true,
        message: buildWelcomeMessage(env.APP_NAME),
        worker: 'ready',
      });
    }

    return new Response('Ofos edge worker is running.', {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
      },
    });
  },

  async scheduled(event: ScheduledController, env: Env): Promise<void> {
    console.log('Scheduled tick', event.cron, env.APP_NAME);
  },

  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    console.log('Inbound email placeholder', message.from, message.to, env.APP_NAME);
  },
} satisfies ExportedHandler<Env>;
