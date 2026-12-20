import { inferTicketConfig, type ConfigTicket } from './ticketConfig.ts';
import { scopeFromTeamValues, type AssistantDefaults } from './assistantConfig.ts';
import type { ConfigInput, ConfigKind, ConfigValueType } from './configSuggestion.ts';

export type ConfigDraft = Omit<ConfigInput, 'valueType'> & {
  valueType: ConfigValueType | '';
};
export function newConfigDraft(defaults: AssistantDefaults, issueKey = '', kind: ConfigKind = 'flag'): ConfigDraft {
  return {
    kind, issueKey, issueSummary: '', scope: '', name: '', value: '', valueType: '',
    description: '', procedure: defaults.procedure, environments: [...defaults.environments],
  };
}
export function changeConfigKind(draft: ConfigDraft, kind: ConfigKind): ConfigDraft {
  return { ...draft, kind, value: '', valueType: '' };
}
export function inferConfigDraft(draft: ConfigDraft, ticket?: ConfigTicket) {
  return inferTicketConfig({
    key: draft.issueKey,
    title: draft.issueSummary.trim() || ticket?.title || '',
    labels: ticket?.labels,
    description: `${ticket?.description || ''}\n${draft.description.trim()}`,
  }, draft.kind);
}
export function resolveConfigDraft(draft: ConfigDraft, defaults: AssistantDefaults, ticket?: ConfigTicket & { devTeams?: string[] }): { input: ConfigInput } | { error: 'ticketRequired' | 'missingKeyName' } {
  const title = draft.issueSummary.trim() || ticket?.title || '';
  if (!title) return { error: 'ticketRequired' };
  const inferred = inferConfigDraft(draft, ticket);
  const kind = draft.kind;
  const name = draft.name.trim() || inferred.existingKey || inferred.name;
  if (!name) return { error: 'missingKeyName' };
  return { input: {
    ...draft, kind, name,
    issueKey: draft.issueKey.trim().toUpperCase(), issueSummary: title,
    scope: scopeFromTeamValues(ticket?.devTeams || [], defaults.teamScopes) || inferred.scope || draft.scope.trim(),
    value: draft.value.trim() ? draft.value : inferred.value,
    // An explicit type applies independently of the presence of a manual value.
    valueType: draft.valueType || (draft.value.trim() ? 'string' : inferred.valueType),
    description: draft.description.trim() || inferred.description,
  } };
}

export const configErrorFields: Record<string, string> = {
  invalidTicket: 'issueKey', ticketRequired: 'issueSummary',
  missingKeyName: 'name', invalidName: 'name', missingScope: 'scope', keyScopeMismatch: 'scope',
  missingValue: 'value', invalidValue: 'value', missingEnvironment: 'environments', invalidProcedure: 'procedure',
};
