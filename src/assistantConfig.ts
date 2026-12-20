import type { User } from './model';
import {
  configEnvironments,
  defaultProcedure,
  type ConfigEnvironment,
  type ConfigInput,
  type ConfigSuggestion,
} from './configSuggestion.ts';

export type TeamScopeMapping = { team: string; scope: string };
export type AssistantDefaults = {
  version: 1;
  environments: ConfigEnvironment[];
  procedure: string;
  teamScopes: TeamScopeMapping[];
};
export type AssistantHistoryEntry = {
  id: string;
  createdAt: number;
  updatedAt: number;
  input: ConfigInput;
  suggestion: ConfigSuggestion;
  decisionNote?: string;
};

export const defaultAssistantDefaults: AssistantDefaults = {
  version: 1,
  environments: ['DEV-ENV', 'QAT-ENV', 'STG-ENV'],
  procedure: defaultProcedure,
  teamScopes: [
    { team: 'Partner Service', scope: 'partner' },
    { team: 'Payment', scope: 'payment' },
  ],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export function assistantStorageKeys(user: User | null) {
  const identity = `${encodeURIComponent(user?.site || 'offline')}:${encodeURIComponent(user?.id || 'local')}`;
  const prefix = `ja-assistant-v1:${identity}`;
  return { defaults: `${prefix}:defaults`, history: `${prefix}:history` };
}

export function readAssistantDefaults(raw: string | null): AssistantDefaults {
  try {
    const value: unknown = JSON.parse(raw || 'null');
    if (!isRecord(value) || value.version !== 1) return structuredClone(defaultAssistantDefaults);
    const savedEnvironments = value.environments;
    const environments = Array.isArray(savedEnvironments)
      ? configEnvironments.filter((environment) => savedEnvironments.includes(environment))
      : [...defaultAssistantDefaults.environments];
    const teamScopes = Array.isArray(value.teamScopes)
      ? value.teamScopes.flatMap((mapping): TeamScopeMapping[] => {
          if (!isRecord(mapping) || typeof mapping.team !== 'string' || typeof mapping.scope !== 'string') return [];
          const team = mapping.team.trim().slice(0, 100);
          const scope = mapping.scope.trim().slice(0, 50);
          return [{ team, scope }];
        }).slice(0, 30)
      : structuredClone(defaultAssistantDefaults.teamScopes);
    return {
      version: 1,
      environments: environments.length ? environments : [...defaultAssistantDefaults.environments],
      procedure: typeof value.procedure === 'string' ? value.procedure.slice(0, 120) : defaultProcedure,
      teamScopes,
    };
  } catch {
    return structuredClone(defaultAssistantDefaults);
  }
}

function validInput(value: unknown): value is ConfigInput {
  return isRecord(value) &&
    (value.kind === 'flag' || value.kind === 'config') &&
    typeof value.scope === 'string' && typeof value.name === 'string' &&
    typeof value.value === 'string' &&
    ['string', 'number', 'boolean', 'null'].includes(String(value.valueType)) &&
    typeof value.description === 'string' && typeof value.issueKey === 'string' &&
    typeof value.issueSummary === 'string' && typeof value.procedure === 'string' &&
    Array.isArray(value.environments) && value.environments.every((item) => configEnvironments.includes(item as ConfigEnvironment));
}

function validSuggestion(value: unknown): value is ConfigSuggestion {
  return isRecord(value) && typeof value.key === 'string' &&
    Array.isArray(value.environments) && value.environments.every((item) => configEnvironments.includes(item as ConfigEnvironment)) &&
    Array.isArray(value.files) && value.files.every((file) => isRecord(file) && typeof file.path === 'string' && typeof file.contents === 'string') &&
    typeof value.repositoryCommand === 'string';
}

export function readAssistantHistory(raw: string | null): AssistantHistoryEntry[] {
  try {
    const value: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(value)) return [];
    return value.flatMap((item): AssistantHistoryEntry[] => {
      if (!isRecord(item) || typeof item.id !== 'string' ||
          typeof item.createdAt !== 'number' || !Number.isFinite(item.createdAt) ||
          typeof item.updatedAt !== 'number' || !Number.isFinite(item.updatedAt) ||
          !validInput(item.input) || !validSuggestion(item.suggestion)) return [];
      return [{
        id: item.id,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        input: item.input,
        suggestion: item.suggestion,
        ...(typeof item.decisionNote === 'string' ? { decisionNote: item.decisionNote.slice(0, 1000) } : {}),
      }];
    }).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 50);
  } catch {
    return [];
  }
}

const normalized = (value: string) => value.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();

export function scopeFromTeamValues(teams: string[], mappings: TeamScopeMapping[]) {
  const scopes = new Set<string>();
  for (const team of teams) {
    const teamName = normalized(team);
    for (const mapping of mappings) {
      if (teamName && teamName === normalized(mapping.team) && mapping.scope.trim()) scopes.add(mapping.scope.trim());
    }
  }
  return scopes.size === 1 ? [...scopes][0] : '';
}
