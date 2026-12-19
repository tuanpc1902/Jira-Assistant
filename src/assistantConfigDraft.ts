import { inferTicketConfig, type ConfigTicket } from './ticketConfig.ts';
import { scopeFromTeamValues, type AssistantDefaults } from './assistantConfig.ts';
import type { ConfigInput, ConfigKind, ConfigValueType } from './configSuggestion.ts';

export type ConfigDraft = Omit<ConfigInput, 'kind' | 'valueType'> & {
  kind: ConfigKind | '';
  valueType: ConfigValueType | '';
};
export function newConfigDraft(defaults: AssistantDefaults, issueKey = ''): ConfigDraft {
  return {
    kind: '', issueKey, issueSummary: '', scope: '', name: '', value: '', valueType: '',
    description: '', procedure: defaults.procedure, environments: [...defaults.environments],
  };
}
export function changeConfigKind(draft: ConfigDraft, kind: ConfigDraft['kind']): ConfigDraft {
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
export function resolveConfigDraft(draft: ConfigDraft, defaults: AssistantDefaults, ticket?: ConfigTicket & { devTeams?: string[] }): { input: ConfigInput } | { error: 'ticketRequired' | 'ambiguousKind' | 'missingKeyName' } {
  const title = draft.issueSummary.trim() || ticket?.title || '';
  if (!title) return { error: 'ticketRequired' };
  const inferred = inferConfigDraft(draft, ticket);
  const kind = draft.kind || inferred.type;
  if (!kind) return { error: 'ambiguousKind' };
  const name = draft.name.trim() || inferred.name;
  if (!name) return { error: 'missingKeyName' };
  return { input: {
    ...draft, kind, name,
    issueKey: draft.issueKey.trim().toUpperCase(), issueSummary: title,
    scope: draft.scope.trim() || inferred.scope || scopeFromTeamValues(ticket?.devTeams || [], defaults.teamScopes),
    value: draft.value.trim() ? draft.value : inferred.value,
    // An explicit type applies independently of the presence of a manual value.
    valueType: draft.valueType || (draft.value.trim() ? 'string' : inferred.valueType),
    description: draft.description.trim() || inferred.description,
  } };
}

export const configErrorFields: Record<string, string> = {
  invalidTicket: 'issueKey', ticketRequired: 'issueSummary', ambiguousKind: 'kind',
  missingKeyName: 'name', invalidName: 'name', missingScope: 'scope',
  missingValue: 'value', invalidValue: 'value', missingEnvironment: 'environments', invalidProcedure: 'procedure',
};
