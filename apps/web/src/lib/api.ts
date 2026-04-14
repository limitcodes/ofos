export interface SessionUser {
  id: string;
  email: string;
  emailVerified: boolean;
}

export interface Agent {
  id: string;
  localPart: string;
  fullAddress: string;
  status: string;
}

export interface Thread {
  id: string;
  subject: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  direction: 'inbound' | 'outbound';
  fromEmail: string;
  toEmail: string;
  subject: string;
  textBody: string;
  createdAt: string;
}

export interface Schedule {
  id: string;
  type: string;
  scheduleKind: 'once' | 'recurring';
  runAt: string | null;
  nextRunAt: string | null;
  status: string;
  createdAt: string;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8787';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...init,
    headers: {
      'content-type': 'application/json',
      ...init?.headers,
    },
  });

  const payload = (await response.json()) as T & { ok?: boolean; error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? `Request failed: ${response.status}`);
  }

  return payload;
}

export const api = {
  signup(email: string, password: string) {
    return request<{ ok: true; verificationToken: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  verifyEmail(token: string) {
    return request<{ ok: true; userId: string }>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },
  login(email: string, password: string) {
    return request<{ ok: true; user: SessionUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  logout() {
    return request<{ ok: true }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  session() {
    return request<{ ok: true; user: SessionUser }>('/api/auth/session');
  },
  createAgent(localPart: string) {
    return request<{ ok: true; agent: Agent }>('/api/agents', {
      method: 'POST',
      body: JSON.stringify({ localPart }),
    });
  },
  getMyAgent() {
    return request<{ ok: true; agent: Agent | null }>('/api/agents/me');
  },
  listThreads() {
    return request<{ ok: true; threads: Thread[] }>('/api/threads');
  },
  listMessages(threadId: string) {
    return request<{ ok: true; messages: Message[] }>(`/api/threads/${threadId}/messages`);
  },
  memory() {
    return request<{ ok: true; memory: { content: string; updatedAt: string } | null }>('/api/memory');
  },
  listSchedules() {
    return request<{ ok: true; schedules: Schedule[] }>('/api/schedules');
  },
  createSchedule(input: {
    type: 'reminder' | 'prompt-run';
    scheduleKind: 'once' | 'recurring';
    runAt?: string | null;
    cronExpr?: string | null;
    payload: Record<string, unknown>;
  }) {
    return request<{ ok: true; id: string }>('/api/schedules', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};
