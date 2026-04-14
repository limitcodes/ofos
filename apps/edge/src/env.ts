export interface Env {
  APP_NAME: string;
  AGENT_DOMAIN: string;
  OLLAMA_CLOUD_API_KEY?: string;
  OFOS_DB: D1Database;
  IDEMPOTENCY_KV: KVNamespace;
  SCHEDULE_QUEUE: Queue<string>;
  AI_GATEWAY_URL?: string;
  AI_GATEWAY_TOKEN?: string;
}
