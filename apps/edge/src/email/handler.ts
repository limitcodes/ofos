import { runAgentTurn } from '@ofos/agent-core';
import {
  agentQueries,
  createDb,
  inboundQueries,
  memoryQueries,
  messageQueries,
  scheduledJobQueries,
  toolRunQueries,
  userQueries,
} from '@ofos/db';
import { splitEmailAddress } from '@ofos/shared/email';
import { EmailMessage } from 'cloudflare:email';

import type { Env } from '../env';
import { assertAuthorizedSender, normalizeSenderEmail } from './authorize';
import { recordInboundAndCheckDuplicate } from './idempotency';
import { resolveOrCreateThread } from './threading';

function providerEventIdFromMessage(message: ForwardableEmailMessage): string {
  const headerMessageId = message.headers.get('message-id');
  if (headerMessageId) {
    return headerMessageId.trim();
  }

  const date = message.headers.get('date') ?? new Date().toISOString();
  return `${message.from}:${message.to}:${date}`;
}

function parseReferences(raw: string | null): string[] {
  if (!raw) {
    return [];
  }

  return raw
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function cleanSubject(subject: string | null): string {
  return subject?.trim() ?? '(no subject)';
}

async function readTextBody(message: ForwardableEmailMessage): Promise<string> {
  try {
    const raw = await new Response(message.raw).text();
    if (raw.length > 8_000) {
      return `${raw.slice(0, 8_000)}\n\n[truncated]`;
    }
    return raw;
  } catch {
    return '';
  }
}

function fallbackReplyText(): string {
  return 'I received your email and saved it to your thread, but model inference is unavailable right now. Please try again shortly.';
}

function safeScheduleRunAt(runAtIso: string): string | null {
  const parsed = new Date(runAtIso);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString();
}

export async function handleInboundEmail(message: ForwardableEmailMessage, env: Env): Promise<void> {
  const db = createDb(env.OFOS_DB);
  const recipient = message.to.trim().toLowerCase();
  const sender = normalizeSenderEmail(message.from);
  const providerEventId = providerEventIdFromMessage(message);

  const recipientParts = splitEmailAddress(recipient);
  if (!recipientParts) {
    return;
  }

  const agent = await agentQueries.getAgentByLocalPart(db, recipientParts.localPart);
  if (!agent) {
    await inboundQueries.recordInboundEvent({
      db,
      providerEventId,
      recipient,
      sender,
      authorized: false,
      disposition: 'no_agent',
    });
    return;
  }

  const owner = await userQueries.getUserById(db, agent.userId);
  if (!owner || !owner.emailVerified) {
    await inboundQueries.recordInboundEvent({
      db,
      providerEventId,
      recipient,
      sender,
      authorized: false,
      disposition: 'owner_unverified',
    });
    return;
  }

  const authorization = await assertAuthorizedSender({ ownerEmail: owner.email, senderEmail: sender });
  if (!authorization.authorized) {
    await inboundQueries.recordInboundEvent({
      db,
      providerEventId,
      recipient,
      sender,
      authorized: false,
      disposition: authorization.reason,
    });
    return;
  }

  const dedupe = await recordInboundAndCheckDuplicate({
    env,
    providerEventId,
    recipient,
    sender,
    authorized: true,
    disposition: 'processing',
  });

  if (dedupe.duplicate) {
    return;
  }

  const subject = cleanSubject(message.headers.get('subject'));
  const messageId = message.headers.get('message-id');
  const inReplyTo = message.headers.get('in-reply-to');
  const references = parseReferences(message.headers.get('references'));

  const threadId = await resolveOrCreateThread({
    db,
    agentId: agent.id,
    userId: owner.id,
    subject,
    headers: {
      messageId,
      inReplyTo,
      references,
    },
  });

  const textBody = await readTextBody(message);
  await messageQueries.createMessage({
    db,
    threadId,
    direction: 'inbound',
    providerMessageId: messageId,
    inReplyTo,
    references,
    fromEmail: sender,
    toEmail: recipient,
    subject,
    textBody,
    htmlBody: null,
  });

  const threadMessages = (await messageQueries.listMessagesByThread(db, threadId)).map((item) => ({
    role: item.direction === 'outbound' ? ('assistant' as const) : ('user' as const),
    content: item.textBody,
  }));
  const memory = await memoryQueries.getMemoryByAgent({ db, userId: owner.id, agentId: agent.id });

  let replyText = fallbackReplyText();
  if (env.OLLAMA_CLOUD_API_KEY) {
    const modelToolRunId = await toolRunQueries.startToolRun({
      db,
      agentId: agent.id,
      threadId,
      toolName: 'agent-model',
      input: {
        provider: 'ollama-cloud',
        model: 'minimax-m2.7:cloud',
      },
    });

    try {
      const turn = await runAgentTurn({
        ownerEmail: owner.email,
        userPrompt: textBody,
        memory: memory?.content ?? null,
        threadMessages,
        apiKey: env.OLLAMA_CLOUD_API_KEY,
      });
      replyText = turn.replyText;

      for (const executed of turn.executedTools) {
        const toolRunId = await toolRunQueries.startToolRun({
          db,
          agentId: agent.id,
          threadId,
          toolName: executed.name,
          input: executed.input,
        });

        await toolRunQueries.completeToolRun({
          db,
          id: toolRunId,
          status: 'succeeded',
          output: executed.output,
        });
      }

      if (turn.memoryUpdate) {
        const memoryToolRunId = await toolRunQueries.startToolRun({
          db,
          agentId: agent.id,
          threadId,
          toolName: 'memory-update',
          input: {
            content: turn.memoryUpdate,
          },
        });

        await memoryQueries.upsertMemory({
          db,
          userId: owner.id,
          agentId: agent.id,
          content: turn.memoryUpdate,
          tokenEstimate: Math.ceil(turn.memoryUpdate.length / 4),
        });

        await toolRunQueries.completeToolRun({
          db,
          id: memoryToolRunId,
          status: 'succeeded',
          output: { updated: true },
        });
      }

      if (turn.schedule) {
        const runAt = safeScheduleRunAt(turn.schedule.runAtIso) ?? new Date(Date.now() + 10 * 60 * 1000).toISOString();

        const scheduleToolRunId = await toolRunQueries.startToolRun({
          db,
          agentId: agent.id,
          threadId,
          toolName: 'schedule-job',
          input: {
            runAtIso: turn.schedule.runAtIso,
            prompt: turn.schedule.prompt,
            subject: turn.schedule.subject,
          },
        });

        await scheduledJobQueries.createScheduledJob({
          db,
          userId: owner.id,
          agentId: agent.id,
          type: 'prompt-run',
          scheduleKind: 'once',
          runAt,
          nextRunAt: runAt,
          payload: {
            prompt: turn.schedule.prompt,
            subject: turn.schedule.subject,
          },
        });

        await toolRunQueries.completeToolRun({
          db,
          id: scheduleToolRunId,
          status: 'succeeded',
          output: { scheduled: runAt },
        });
      }

      await toolRunQueries.completeToolRun({
        db,
        id: modelToolRunId,
        status: 'succeeded',
        output: {
          replyPreview: replyText.slice(0, 200),
        },
      });
    } catch (error) {
      console.error('Model turn failed', error);
      await toolRunQueries.completeToolRun({
        db,
        id: modelToolRunId,
        status: 'failed',
        output: { error: String(error) },
      });
    }
  }

  await messageQueries.createMessage({
    db,
    threadId,
    direction: 'outbound',
    providerMessageId: null,
    inReplyTo: messageId,
    references: [...references, messageId ?? ''].filter(Boolean),
    fromEmail: recipient,
    toEmail: sender,
    subject: `Re: ${subject}`,
    textBody: replyText,
    htmlBody: null,
  });

  const rawReply = [
    `From: ${recipient}`,
    `To: ${sender}`,
    `Subject: Re: ${subject}`,
    messageId ? `In-Reply-To: ${messageId}` : null,
    references.length > 0 || messageId ? `References: ${[...references, messageId ?? ''].filter(Boolean).join(' ')}` : null,
    'Content-Type: text/plain; charset=utf-8',
    '',
    replyText,
  ]
    .filter(Boolean)
    .join('\r\n');

  try {
    await message.reply(new EmailMessage(recipient, sender, rawReply));
    await inboundQueries.markInboundDisposition({
      db,
      eventId: dedupe.eventId,
      disposition: 'replied',
      authorized: true,
    });
  } catch (error) {
    console.error('Email reply failed', error);
    await inboundQueries.markInboundDisposition({
      db,
      eventId: dedupe.eventId,
      disposition: 'reply_failed',
      authorized: true,
    });
  }
}
