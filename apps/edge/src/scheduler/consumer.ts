import { runAgentTurn } from '@ofos/agent-core';
import {
  agentQueries,
  createDb,
  memoryQueries,
  messageQueries,
  scheduledJobQueries,
  threadQueries,
  toolRunQueries,
  userQueries,
} from '@ofos/db';

import type { Env } from '../env';

function parsePayload(payloadJson: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(payloadJson) as Record<string, unknown>;
    return parsed;
  } catch {
    return {};
  }
}

function nextRunFromCron(cronExpr: string | null): string | null {
  if (!cronExpr) {
    return null;
  }

  // v1 placeholder: fixed +24h progression for recurring jobs.
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
}

function fallbackReply(prompt: string): string {
  return `Scheduled task executed:\n\n${prompt}`;
}

function safeScheduleRunAt(runAtIso: string): string | null {
  const parsed = new Date(runAtIso);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString();
}

export async function processScheduledJob(env: Env, jobId: string): Promise<void> {
  const db = createDb(env.OFOS_DB);
  const job = await scheduledJobQueries.getScheduledJobById({ db, jobId });
  if (!job || job.status !== 'pending') {
    return;
  }

  await scheduledJobQueries.markScheduledJobRunning({ db, jobId });

  try {
    const agent = await agentQueries.getAgentByUserId(db, job.userId);
    const owner = await userQueries.getUserById(db, job.userId);

    if (!agent || !owner) {
      await scheduledJobQueries.markScheduledJobFailed({ db, jobId });
      return;
    }

    const payload = parsePayload(job.payloadJson);
    const subjectRaw = payload.subject;
    const promptRaw = payload.prompt;
    const subject = typeof subjectRaw === 'string' && subjectRaw.trim() ? subjectRaw.trim() : 'Scheduled Ofos update';
    const prompt = typeof promptRaw === 'string' && promptRaw.trim() ? promptRaw.trim() : 'Scheduled task run';

    const threadId = await threadQueries.createThread({
      db,
      agentId: agent.id,
      userId: owner.id,
      subject,
      rootMessageId: `scheduled:${jobId}:${Date.now()}`,
    });

    await messageQueries.createMessage({
      db,
      threadId,
      direction: 'inbound',
      providerMessageId: null,
      inReplyTo: null,
      references: [],
      fromEmail: owner.email,
      toEmail: agent.fullAddress,
      subject,
      textBody: prompt,
      htmlBody: null,
    });

    let replyText = fallbackReply(prompt);
    const memory = await memoryQueries.getMemoryByAgent({ db, userId: owner.id, agentId: agent.id });

    if (env.OLLAMA_CLOUD_API_KEY) {
      const modelToolRunId = await toolRunQueries.startToolRun({
        db,
        agentId: agent.id,
        threadId,
        toolName: 'agent-model',
        input: {
          provider: 'ollama-cloud',
          model: 'minimax-m2.7:cloud',
          trigger: 'scheduled-job',
        },
      });

      try {
        const turn = await runAgentTurn({
          ownerEmail: owner.email,
          userPrompt: prompt,
          memory: memory?.content ?? null,
          threadMessages: [{ role: 'user', content: prompt }],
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
        console.error('Scheduled model turn failed', jobId, error);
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
      inReplyTo: null,
      references: [],
      fromEmail: agent.fullAddress,
      toEmail: owner.email,
      subject,
      textBody: replyText,
      htmlBody: null,
    });

    const nextRunAt = job.scheduleKind === 'recurring' ? nextRunFromCron(job.cronExpr) : null;
    await scheduledJobQueries.markScheduledJobDone({ db, jobId, nextRunAt });
  } catch (error) {
    console.error('Scheduled job failed', jobId, error);
    await scheduledJobQueries.markScheduledJobFailed({ db, jobId });
  }
}
