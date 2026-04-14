import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  createDb: vi.fn(() => ({})),
  handleInboundEmail: vi.fn(),
  handleAuthRoute: vi.fn(),
  handleAgentRoute: vi.fn(),
  handleControlPlaneRoute: vi.fn(),
  dispatchDueJobs: vi.fn(),
  processScheduledJob: vi.fn(),
}));

vi.mock('@ofos/db', () => ({
  createDb: mocks.createDb,
}));

vi.mock('../email/handler', () => ({
  handleInboundEmail: mocks.handleInboundEmail,
}));

vi.mock('../routes/auth', () => ({
  handleAuthRoute: mocks.handleAuthRoute,
}));

vi.mock('../routes/agents', () => ({
  handleAgentRoute: mocks.handleAgentRoute,
}));

vi.mock('../routes/control-plane', () => ({
  handleControlPlaneRoute: mocks.handleControlPlaneRoute,
}));

vi.mock('../scheduler/tick', () => ({
  dispatchDueJobs: mocks.dispatchDueJobs,
}));

vi.mock('../scheduler/consumer', () => ({
  processScheduledJob: mocks.processScheduledJob,
}));

import worker from '../index';

function env(): any {
  return {
    APP_NAME: 'Ofos',
    AGENT_DOMAIN: 'ofos.limit.codes',
    OFOS_DB: {},
    IDEMPOTENCY_KV: {},
    SCHEDULE_QUEUE: {},
    OLLAMA_CLOUD_API_KEY: 'k',
  };
}

describe('worker entrypoint', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.handleAuthRoute.mockResolvedValue(null);
    mocks.handleAgentRoute.mockResolvedValue(null);
    mocks.handleControlPlaneRoute.mockResolvedValue(null);
    mocks.dispatchDueJobs.mockResolvedValue(0);
    mocks.processScheduledJob.mockResolvedValue(undefined);
    mocks.handleInboundEmail.mockResolvedValue(undefined);
  });

  it('delegates inbound email event to handler', async () => {
    const message = { from: 'owner@example.com', to: 'ownerbot@ofos.limit.codes' } as ForwardableEmailMessage;

    await worker.email(message, env());

    expect(mocks.handleInboundEmail).toHaveBeenCalledTimes(1);
    expect(mocks.handleInboundEmail).toHaveBeenCalledWith(message, expect.any(Object));
  });

  it('dispatches due jobs on scheduled event', async () => {
    mocks.dispatchDueJobs.mockResolvedValue(2);

    await worker.scheduled({ cron: '*/5 * * * *' } as ScheduledController, env());

    expect(mocks.dispatchDueJobs).toHaveBeenCalledTimes(1);
  });

  it('acks queue message on success and retries on failure', async () => {
    const ackOk = vi.fn();
    const retryOk = vi.fn();
    const ackFail = vi.fn();
    const retryFail = vi.fn();
    const ackEmpty = vi.fn();
    const retryEmpty = vi.fn();

    mocks.processScheduledJob.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('boom'));

    const batch = {
      messages: [
        { body: 'job-success', ack: ackOk, retry: retryOk },
        { body: 'job-fail', ack: ackFail, retry: retryFail },
        { body: 42, ack: ackEmpty, retry: retryEmpty },
      ],
    } as unknown as MessageBatch<unknown>;

    await worker.queue(batch, env());

    expect(mocks.processScheduledJob).toHaveBeenCalledWith(expect.any(Object), 'job-success');
    expect(mocks.processScheduledJob).toHaveBeenCalledWith(expect.any(Object), 'job-fail');

    expect(ackOk).toHaveBeenCalledTimes(1);
    expect(retryOk).not.toHaveBeenCalled();

    expect(ackFail).not.toHaveBeenCalled();
    expect(retryFail).toHaveBeenCalledTimes(1);

    expect(ackEmpty).toHaveBeenCalledTimes(1);
    expect(retryEmpty).not.toHaveBeenCalled();
  });

  it('routes auth fetch requests and applies cors', async () => {
    mocks.handleAuthRoute.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const request = new Request('http://local/api/auth/session', {
      method: 'GET',
      headers: {
        origin: 'http://127.0.0.1:5173',
      },
    });

    const response = await worker.fetch(request, env());

    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('http://127.0.0.1:5173');
    expect(response.headers.get('access-control-allow-credentials')).toBe('true');
  });
});
