import type { assistantTextTasks } from '../shared/aiTextWorkspace';

// The menu of the assistant screen. It is kept apart from the screen itself so that the ticket
// dialog and the command palette can list the tools without loading them.
export type AssistantTool = 'config' | 'comment' | 'triage' | 'application-log' | typeof assistantTextTasks[number];
/** Opens a tool from elsewhere. The ticket is read from Jira; nothing goes to an AI provider until it is confirmed. */
export type AssistantRequest = { tool: AssistantTool; ticket?: string; objective?: string };

// Tools that are not listed (jql, handoff, release) are built but hidden on purpose.
export const assistantToolGroups: { id: string; tools: AssistantTool[] }[] = [
  { id: 'technical', tools: ['config', 'application-log'] },
  { id: 'ticket', tools: ['ticket-question', 'summary', 'ticket-analysis', 'ticket-plan', 'tests', 'triage'] },
  { id: 'communication', tools: ['ticket-reply', 'comment'] },
];
const labels: Partial<Record<AssistantTool, string>> = {
  config: 'assistant:configTitle', comment: 'assistant:commentTitle', triage: 'triage:title',
};
export const assistantToolLabel = (tool: AssistantTool) => labels[tool] ?? `assistant:task_${tool}`;
