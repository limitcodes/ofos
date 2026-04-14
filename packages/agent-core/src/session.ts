import {
  AuthStorage,
  createAgentSession,
  ModelRegistry,
  SessionManager,
} from '@mariozechner/pi-coding-agent';

/**
 * Creates a Pi SDK session with built-in coding tools disabled.
 * Only custom tools are available to the agent.
 */
export async function createCustomToolsOnlySession(params: {
  runtimeApiKeys?: Record<string, string>;
  customTools?: unknown[];
  model?: unknown;
}) {
  const authStorage = AuthStorage.create();
  if (params.runtimeApiKeys) {
    for (const [provider, apiKey] of Object.entries(params.runtimeApiKeys)) {
      authStorage.setRuntimeApiKey(provider, apiKey);
    }
  }

  const modelRegistry = ModelRegistry.create(authStorage);

  return createAgentSession({
    sessionManager: SessionManager.inMemory(),
    authStorage,
    modelRegistry,
    model: params.model as never,
    tools: [],
    customTools: (params.customTools ?? []) as never,
  });
}
