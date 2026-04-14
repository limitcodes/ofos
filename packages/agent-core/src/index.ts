export interface AgentRunInput {
  prompt: string;
  ownerEmail: string;
}

export function createAgentRun(input: AgentRunInput) {
  return {
    ...input,
    createdAt: new Date().toISOString(),
  };
}
