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
    name: 'memory-update',
    description: 'Update the user memory blob with relevant long-term details.',
  },
  {
    name: 'schedule-job',
    description: 'Schedule a future prompt-based agent run.',
  },
];
