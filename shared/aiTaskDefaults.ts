import { aiModelError, type AiProvider } from './aiProviderProbe.ts';

export const aiTaskIds = ['config-name', 'comment-review', 'bug-triage', 'summary', 'tests', 'jql', 'handoff', 'release', 'ticket-question', 'ticket-analysis', 'ticket-plan', 'ticket-reply', 'day-prep', 'deadline-review', 'day-update', 'application-log'] as const;
export type AiTaskId = typeof aiTaskIds[number];
export type AiTaskChoice = { id: AiProvider; model: string };
export type AiProviderChoice = AiTaskChoice & { configuredModel?: string };
export type AiTaskDefaults = Partial<Record<AiTaskId, AiTaskChoice>>;
export const aiTaskDefaultsKey = 'ja-ai-task-defaults-v1';

export function aiChoiceModelError(id: AiProvider, model: unknown, baseline: unknown, current: unknown) {
  if ((baseline ?? model) !== current) return 'aiProvider:configChanged';
  if (typeof model !== 'string') return 'aiProvider:modelRequired';
  return aiModelError(id, model);
}

export function parseAiTaskDefaults(value: unknown): { defaults: AiTaskDefaults; invalid: boolean } {
  if (value === undefined || value === null) return { defaults: {}, invalid: false };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { defaults: {}, invalid: true };
  const root = value as { version?: unknown; tasks?: unknown };
  if (root.version !== 1 || !root.tasks || typeof root.tasks !== 'object' || Array.isArray(root.tasks)) return { defaults: {}, invalid: true };
  const defaults: AiTaskDefaults = {};
  let invalid = false;
  for (const [task, raw] of Object.entries(root.tasks)) {
    if (!aiTaskIds.includes(task as AiTaskId)) continue; // Written by a newer version; ignore rather than invalidate every default.
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { invalid = true; continue; }
    const choice = raw as Record<string, unknown>;
    if ((choice.id !== 'gemini' && choice.id !== 'claude' && choice.id !== 'codex') || typeof choice.model !== 'string' || aiModelError(choice.id, choice.model)) { invalid = true; continue; }
    defaults[task as AiTaskId] = { id: choice.id, model: choice.model };
  }
  return { defaults, invalid };
}

export function resolveAiTaskChoices(choices: AiTaskChoice[], preference: AiTaskChoice | undefined, invalid = false) {
  const available: AiProviderChoice[] = choices.map(choice => ({ ...choice, configuredModel: choice.model }));
  if (invalid) return { choices: available, selected: '', unavailable: true };
  if (!preference) return { choices: available, selected: available[0]?.id ?? '', unavailable: false };
  const found = available.find(choice => choice.id === preference.id);
  if (!found || aiModelError(preference.id, preference.model)) return { choices: available, selected: '', unavailable: true };
  found.model = preference.model;
  return { choices: available, selected: found.id, unavailable: false };
}
