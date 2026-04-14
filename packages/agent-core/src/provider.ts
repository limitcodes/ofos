export interface ProviderModelCost {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export interface ProviderModelConfig {
  id: string;
  name: string;
  reasoning: boolean;
  contextWindow: number;
  maxTokens: number;
  input: Array<'text' | 'image'>;
  cost: ProviderModelCost;
}

export interface ProviderConfig {
  baseUrl: string;
  api: 'openai-completions' | 'openai-responses' | 'anthropic-messages' | 'google-generative-ai';
  apiKey: string;
  authHeader: boolean;
  models: ProviderModelConfig[];
}

export const OLLAMA_CLOUD_PROVIDER_NAME = 'ollama-cloud';
export const OLLAMA_CLOUD_MODEL_ID = 'minimax-m2.7:cloud';

export function buildOllamaCloudProviderConfig(apiKey: string): ProviderConfig {
  return {
    baseUrl: 'https://ollama.com/v1',
    api: 'openai-completions',
    apiKey,
    authHeader: true,
    models: [
      {
        id: OLLAMA_CLOUD_MODEL_ID,
        name: 'MiniMax M2.7 (Ollama Cloud)',
        reasoning: true,
        contextWindow: 200_000,
        maxTokens: 131_072,
        input: ['text'],
        cost: {
          input: 0.30,
          output: 1.20,
          cacheRead: 0.06,
          cacheWrite: 0,
        },
      },
    ],
  };
}
