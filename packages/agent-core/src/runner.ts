import { getCurrentDateTime, webSearch } from '@ofos/tools';

import { buildOllamaCloudProviderConfig } from './provider';

export interface AgentTurnMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentTurnInput {
  ownerEmail: string;
  userPrompt: string;
  memory: string | null;
  threadMessages: AgentTurnMessage[];
  nowIso?: string;
  apiKey: string;
}

export interface AgentScheduleAction {
  runAtIso: string;
  prompt: string;
  subject: string;
}

export interface ExecutedTool {
  name: 'web-search' | 'datetime';
  input: Record<string, unknown>;
  output: Record<string, unknown>;
}

export interface AgentTurnResult {
  replyText: string;
  rawModelText: string;
  memoryUpdate: string | null;
  schedule: AgentScheduleAction | null;
  executedTools: ExecutedTool[];
}

interface ParsedPlannerOutput {
  needs_web_search: boolean;
  web_search_query: string | null;
  needs_datetime: boolean;
}

const MAX_WEB_SEARCH_QUERY_LENGTH = 180;

interface ParsedAgentOutput {
  reply: string;
  memory_update?: string | null;
  schedule?: {
    run_at_iso: string;
    prompt: string;
    subject: string;
  } | null;
}

function buildPlannerPrompt(ownerEmail: string, nowIso: string): string {
  return [
    'You are the tool planner for Ofos.',
    `Owner email: ${ownerEmail}.`,
    `Current UTC time: ${nowIso}.`,
    'Decide whether tools are needed to answer the user.',
    'You MUST respond with strict JSON only.',
    'Schema:',
    '{"needs_web_search": boolean, "web_search_query": string | null, "needs_datetime": boolean}',
    'Rules:',
    '- Set needs_web_search true only if external freshness is required.',
    '- Set needs_datetime true if user asks about time/date/day/scheduling context.',
    '- Keep web_search_query concise when present.',
  ].join('\n');
}

function buildFinalPrompt(ownerEmail: string, nowIso: string): string {
  return [
    'You are Ofos, an email-native assistant.',
    `Owner email: ${ownerEmail}.`,
    `Current UTC time: ${nowIso}.`,
    'You MUST respond with strict JSON only (no markdown, no prose outside JSON).',
    'Schema:',
    '{"reply": string, "memory_update": string | null, "schedule": {"run_at_iso": string, "prompt": string, "subject": string} | null}',
    'Rules:',
    '- reply: concise email body text, plain text.',
    '- memory_update: only long-term durable user facts; null otherwise.',
    '- schedule: only when user asks for reminder/schedule; run_at_iso must be valid ISO8601 UTC.',
    '- If tool results are present, use them and do not invent facts beyond them.',
  ].join('\n');
}

async function callModel(params: {
  apiKey: string;
  maxTokens: number;
  messages: Array<{ role: 'system' | 'user'; content: string }>;
}): Promise<string> {
  const provider = buildOllamaCloudProviderConfig(params.apiKey);
  const model = provider.models[0];
  if (!model) {
    throw new Error('No model configured for ollama-cloud provider');
  }

  const response = await fetch(`${provider.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(provider.authHeader ? { authorization: `Bearer ${provider.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: model.id,
      max_tokens: Math.min(params.maxTokens, model.maxTokens),
      messages: params.messages,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Model request failed (${response.status}): ${body.slice(0, 400)}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return payload.choices?.[0]?.message?.content ?? '';
}

function parseJsonObject<T>(text: string, guard: (value: unknown) => value is T): T | null {
  const trimmed = text.trim();
  const direct = tryParse(trimmed, guard);
  if (direct) {
    return direct;
  }

  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  return tryParse(trimmed.slice(start, end + 1), guard);
}

function tryParse<T>(value: string, guard: (candidate: unknown) => candidate is T): T | null {
  try {
    const parsed = JSON.parse(value) as unknown;
    return guard(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isPlannerOutput(value: unknown): value is ParsedPlannerOutput {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const v = value as Record<string, unknown>;
  const query = v.web_search_query;
  return (
    typeof v.needs_web_search === 'boolean' &&
    typeof v.needs_datetime === 'boolean' &&
    (typeof query === 'string' || query === null)
  );
}

function isAgentOutput(value: unknown): value is ParsedAgentOutput {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const v = value as Record<string, unknown>;
  if (typeof v.reply !== 'string') {
    return false;
  }

  if (!('memory_update' in v) || v.memory_update === null || typeof v.memory_update === 'string') {
    // allowed
  } else {
    return false;
  }

  if (!('schedule' in v) || v.schedule === null) {
    return true;
  }

  if (typeof v.schedule !== 'object') {
    return false;
  }

  const schedule = v.schedule as Record<string, unknown>;
  return (
    typeof schedule.run_at_iso === 'string' &&
    typeof schedule.prompt === 'string' &&
    typeof schedule.subject === 'string'
  );
}

function fallbackResult(rawModelText: string): AgentTurnResult {
  const trimmed = rawModelText.trim();
  return {
    replyText:
      trimmed.length > 0
        ? trimmed
        : 'I received your email and I am currently unable to produce a full response. Please try again shortly.',
    rawModelText,
    memoryUpdate: null,
    schedule: null,
    executedTools: [],
  };
}

async function executePlannedTools(plan: ParsedPlannerOutput): Promise<ExecutedTool[]> {
  const executed: ExecutedTool[] = [];

  const rawQuery = plan.web_search_query?.trim() ?? '';
  const safeQuery =
    rawQuery.length > 0 && rawQuery.length <= MAX_WEB_SEARCH_QUERY_LENGTH
      ? rawQuery
      : rawQuery.slice(0, MAX_WEB_SEARCH_QUERY_LENGTH);

  if (plan.needs_web_search && safeQuery) {
    let results: Awaited<ReturnType<typeof webSearch>> = [];
    try {
      results = await webSearch(safeQuery, 5);
    } catch (error) {
      results = [
        {
          title: 'Search unavailable',
          url: '',
          snippet: `web-search failed: ${String(error)}`.slice(0, 300),
        },
      ];
    }
    executed.push({
      name: 'web-search',
      input: { query: safeQuery, maxResults: 5 },
      output: {
        results,
      },
    });
  }

  if (plan.needs_datetime) {
    const now = getCurrentDateTime();
    executed.push({
      name: 'datetime',
      input: {},
      output: now as unknown as Record<string, unknown>,
    });
  }

  return executed;
}

export async function runAgentTurn(input: AgentTurnInput): Promise<AgentTurnResult> {
  const nowIso = input.nowIso ?? new Date().toISOString();

  const plannerRaw = await callModel({
    apiKey: input.apiKey,
    maxTokens: 700,
    messages: [
      {
        role: 'system',
        content: buildPlannerPrompt(input.ownerEmail, nowIso),
      },
      {
        role: 'system',
        content: `Current memory snapshot:\n${input.memory ?? '(empty)'}`,
      },
      {
        role: 'system',
        content: `Recent thread messages (oldest to newest):\n${JSON.stringify(input.threadMessages.slice(-12))}`,
      },
      {
        role: 'user',
        content: input.userPrompt,
      },
    ],
  });

  const plan = parseJsonObject(plannerRaw, isPlannerOutput) ?? {
    needs_web_search: false,
    web_search_query: null,
    needs_datetime: false,
  };

  const executedTools = await executePlannedTools(plan);

  const rawModelText = await callModel({
    apiKey: input.apiKey,
    maxTokens: 4096,
    messages: [
      {
        role: 'system',
        content: buildFinalPrompt(input.ownerEmail, nowIso),
      },
      {
        role: 'system',
        content: `Current memory snapshot:\n${input.memory ?? '(empty)'}`,
      },
      {
        role: 'system',
        content: `Recent thread messages (oldest to newest):\n${JSON.stringify(input.threadMessages.slice(-12))}`,
      },
      {
        role: 'system',
        content: `Executed tool results:\n${JSON.stringify(executedTools)}`,
      },
      {
        role: 'user',
        content: input.userPrompt,
      },
    ],
  });

  const parsed = parseJsonObject(rawModelText, isAgentOutput);
  if (!parsed) {
    return {
      ...fallbackResult(rawModelText),
      executedTools,
    };
  }

  const schedule = parsed.schedule
    ? {
        runAtIso: parsed.schedule.run_at_iso,
        prompt: parsed.schedule.prompt,
        subject: parsed.schedule.subject,
      }
    : null;

  return {
    replyText: parsed.reply.trim() || fallbackResult(rawModelText).replyText,
    rawModelText,
    memoryUpdate: parsed.memory_update?.trim() || null,
    schedule,
    executedTools,
  };
}
