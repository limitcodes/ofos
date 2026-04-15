import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  dbMock: {},
  recordInboundEvent: vi.fn(),
  markInboundDisposition: vi.fn(),
  getAgentByLocalPart: vi.fn(),
  getUserById: vi.fn(),
  createMessage: vi.fn(),
  listMessagesByThread: vi.fn(),
  getMemoryByAgent: vi.fn(),
  upsertMemory: vi.fn(),
  createScheduledJob: vi.fn(),
  startToolRun: vi.fn(),
  completeToolRun: vi.fn(),
  runAgentTurn: vi.fn(),
  resolveOrCreateThread: vi.fn(),
}));

vi.mock('@ofos/db', () => ({
  createDb: vi.fn(() => mocks.dbMock),
  inboundQueries: {
    recordInboundEvent: mocks.recordInboundEvent,
    markInboundDisposition: mocks.markInboundDisposition,
  },
  agentQueries: {
    getAgentByLocalPart: mocks.getAgentByLocalPart,
  },
  userQueries: {
    getUserById: mocks.getUserById,
  },
  messageQueries: {
    createMessage: mocks.createMessage,
    listMessagesByThread: mocks.listMessagesByThread,
  },
  memoryQueries: {
    getMemoryByAgent: mocks.getMemoryByAgent,
    upsertMemory: mocks.upsertMemory,
  },
  scheduledJobQueries: {
    createScheduledJob: mocks.createScheduledJob,
  },
  toolRunQueries: {
    startToolRun: mocks.startToolRun,
    completeToolRun: mocks.completeToolRun,
  },
}));

vi.mock('@ofos/agent-core', () => ({
  runAgentTurn: mocks.runAgentTurn,
}));

vi.mock('../threading', () => ({
  resolveOrCreateThread: mocks.resolveOrCreateThread,
}));

vi.mock('cloudflare:email', () => ({
  EmailMessage: class {
    from: string;
    to: string;
    raw: string | ReadableStream;

    constructor(from: string, to: string, raw: string | ReadableStream) {
      this.from = from;
      this.to = to;
      this.raw = raw;
    }
  },
}));

import { handleInboundEmail } from '../handler';

function makeMessage(overrides?: Partial<ForwardableEmailMessage>): ForwardableEmailMessage {
  const headers = new Headers({
    'message-id': '<m1@example.com>',
    subject: 'Hello',
  });

  const base = {
    from: 'Owner <owner@example.com>',
    to: 'ownerbot@ofos.limit.codes',
    raw: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('Please summarize latest OpenAI updates.'));
        controller.close();
      },
    }),
    rawSize: 42,
    headers,
    setReject: vi.fn(),
    forward: vi.fn(),
    reply: vi.fn(async () => ({ messageId: 'reply-1' })),
  } satisfies Partial<ForwardableEmailMessage>;

  return { ...base, ...overrides } as ForwardableEmailMessage;
}

describe('handleInboundEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.recordInboundEvent.mockResolvedValue({ id: 'iev-1', duplicate: false });
    mocks.resolveOrCreateThread.mockResolvedValue('thd-1');
    mocks.listMessagesByThread.mockResolvedValue([]);
    mocks.getMemoryByAgent.mockResolvedValue(null);
    mocks.startToolRun.mockResolvedValue('tool-1');
    mocks.completeToolRun.mockResolvedValue(undefined);
    mocks.upsertMemory.mockResolvedValue('mem-1');
    mocks.createScheduledJob.mockResolvedValue('job-1');
  });

  it('silently denies unauthorized sender before model execution', async () => {
    mocks.getAgentByLocalPart.mockResolvedValue({ id: 'agt-1', userId: 'usr-1', fullAddress: 'ownerbot@ofos.limit.codes' });
    mocks.getUserById.mockResolvedValue({ id: 'usr-1', email: 'owner@example.com', emailVerified: true });

    const message = makeMessage({ from: 'attacker@example.com' });
    await handleInboundEmail(message, {
      APP_NAME: 'Ofos',
      AGENT_DOMAIN: 'ofos.limit.codes',
      OFOS_DB: {} as D1Database,
      IDEMPOTENCY_KV: {} as KVNamespace,
      SCHEDULE_QUEUE: {} as Queue<string>,
      OLLAMA_CLOUD_API_KEY: 'k',
    });

    expect(mocks.recordInboundEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        authorized: false,
        disposition: 'sender_mismatch',
      }),
    );
    expect(mocks.runAgentTurn).not.toHaveBeenCalled();
    expect(mocks.createMessage).not.toHaveBeenCalled();
  });

  it('processes authorized sender and persists tool runs', async () => {
    mocks.getAgentByLocalPart.mockResolvedValue({ id: 'agt-1', userId: 'usr-1', fullAddress: 'ownerbot@ofos.limit.codes' });
    mocks.getUserById.mockResolvedValue({ id: 'usr-1', email: 'owner@example.com', emailVerified: true });
    mocks.runAgentTurn.mockResolvedValue({
      replyText: 'Here is a concise response.',
      rawModelText: '{...}',
      memoryUpdate: 'User likes daily AI updates.',
      schedule: {
        runAtIso: '2026-04-15T10:00:00.000Z',
        prompt: 'Daily AI update',
        subject: 'Daily AI',
      },
      executedTools: [
        { name: 'web-search', input: { query: 'OpenAI news' }, output: { results: [{ title: 'x', url: 'u', snippet: 's' }] } },
        { name: 'datetime', input: {}, output: { iso: '2026-04-15T00:00:00.000Z' } },
      ],
    });

    const message = makeMessage();
    await handleInboundEmail(message, {
      APP_NAME: 'Ofos',
      AGENT_DOMAIN: 'ofos.limit.codes',
      OFOS_DB: {} as D1Database,
      IDEMPOTENCY_KV: {} as KVNamespace,
      SCHEDULE_QUEUE: {} as Queue<string>,
      OLLAMA_CLOUD_API_KEY: 'k',
    });

    expect(mocks.runAgentTurn).toHaveBeenCalledTimes(1);
    expect(mocks.createMessage).toHaveBeenCalledTimes(2);
    expect(mocks.startToolRun).toHaveBeenCalled();
    expect(mocks.completeToolRun).toHaveBeenCalled();
    expect(mocks.upsertMemory).toHaveBeenCalled();
    expect(mocks.createScheduledJob).toHaveBeenCalled();
    expect((message.reply as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1);
    expect(mocks.markInboundDisposition).toHaveBeenCalledWith(
      expect.objectContaining({
        disposition: 'replied',
        authorized: true,
      }),
    );
  });

  it('marks inbound event when provider rejects reply send', async () => {
    mocks.getAgentByLocalPart.mockResolvedValue({ id: 'agt-1', userId: 'usr-1', fullAddress: 'ownerbot@ofos.limit.codes' });
    mocks.getUserById.mockResolvedValue({ id: 'usr-1', email: 'owner@example.com', emailVerified: true });
    mocks.runAgentTurn.mockResolvedValue({
      replyText: 'Reply',
      rawModelText: '{...}',
      memoryUpdate: null,
      schedule: null,
      executedTools: [],
    });

    const message = makeMessage({
      reply: vi.fn(async () => {
        throw new Error('mail from is not from the correct domain');
      }),
    });

    await handleInboundEmail(message, {
      APP_NAME: 'Ofos',
      AGENT_DOMAIN: 'ofos.limit.codes',
      OFOS_DB: {} as D1Database,
      IDEMPOTENCY_KV: {} as KVNamespace,
      SCHEDULE_QUEUE: {} as Queue<string>,
      OLLAMA_CLOUD_API_KEY: 'k',
    });

    expect(mocks.markInboundDisposition).toHaveBeenCalledWith(
      expect.objectContaining({
        disposition: 'reply_failed',
        authorized: true,
      }),
    );
  });
});
