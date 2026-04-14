export interface ToolDefinition {
  name: string;
  description: string;
}

export const builtinTools: ToolDefinition[] = [
  {
    name: 'web-search',
    description: 'Search the web for fresh information.',
  },
  {
    name: 'memory-read',
    description: 'Read long-term memory for the current user.',
  },
  {
    name: 'memory-update',
    description: 'Update long-term memory with durable facts.',
  },
  {
    name: 'schedule-job',
    description: 'Schedule a future prompt-based agent run.',
  },
  {
    name: 'datetime',
    description: 'Return current time and date details.',
  },
];

export * from './datetime';
export * from './web-search';
