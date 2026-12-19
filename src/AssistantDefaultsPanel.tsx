import { Plus, Trash2 } from 'lucide-react';
import { tr } from './i18n';
import { configEnvironments, type ConfigEnvironment } from './configSuggestion';
import type { AssistantDefaults } from './assistantConfig';

export function AssistantDefaultsPanel({ value, onChange }: {
  value: AssistantDefaults;
  onChange: (value: AssistantDefaults) => void;
}) {
  function updateMapping(index: number, patch: Partial<AssistantDefaults['teamScopes'][number]>) {
    onChange({
      ...value,
      teamScopes: value.teamScopes.map((mapping, row) => row === index ? { ...mapping, ...patch } : mapping),
    });
  }

  function toggleEnvironment(environment: ConfigEnvironment, checked: boolean) {
    const environments = checked
      ? [...value.environments, environment]
      : value.environments.filter((item) => item !== environment);
    onChange({ ...value, environments });
  }

  return (
    <details className="assistant-config-settings">
      <summary>{tr('assistant:defaultsTitle')}</summary>
      <div className="assistant-defaults-body">
        <p className="muted">{tr('assistant:defaultsHelp')}</p>
        <fieldset className="assistant-targets">
          <legend>{tr('assistant:environment')}</legend>
          {configEnvironments.map((environment) => (
            <label key={environment}>
              <input
                type="checkbox"
                checked={value.environments.includes(environment)}
                disabled={value.environments.length === 1 && value.environments.includes(environment)}
                onChange={(event) => toggleEnvironment(environment, event.target.checked)}
              />
              <span>{environment}<small className="muted">{tr(`assistant:env_${environment}`)}</small></span>
            </label>
          ))}
        </fieldset>
        <label className="assistant-default-procedure">
          {tr('assistant:procedure')}
          <input
            value={value.procedure}
            maxLength={120}
            spellCheck={false}
            onChange={(event) => onChange({ ...value, procedure: event.target.value })}
          />
        </label>
        <div className="assistant-team-scopes">
          <div className="assistant-history-heading">
            <div><strong>{tr('assistant:teamScopeTitle')}</strong><small className="muted">{tr('assistant:teamScopeHelp')}</small></div>
            <button type="button" onClick={() => onChange({
              ...value,
              teamScopes: [...value.teamScopes, { team: '', scope: '' }].slice(0, 30),
            })} disabled={value.teamScopes.length >= 30}>
              <Plus aria-hidden="true" />{tr('assistant:addTeamScope')}
            </button>
          </div>
          {value.teamScopes.map((mapping, index) => (
            <div className="assistant-team-scope-row" key={index}>
              <label>
                {tr('assistant:teamName')}
                <input value={mapping.team} maxLength={100} onChange={(event) => updateMapping(index, { team: event.target.value })} />
              </label>
              <label>
                {tr('assistant:scope')}
                <input value={mapping.scope} maxLength={50} onChange={(event) => updateMapping(index, { scope: event.target.value })} />
              </label>
              <button
                type="button"
                className="icon assistant-remove-mapping"
                aria-label={`${tr('assistant:removeTeamScope')} ${mapping.team || index + 1}`}
                onClick={() => onChange({ ...value, teamScopes: value.teamScopes.filter((_, row) => row !== index) })}
              >
                <Trash2 aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        <small className="muted">{tr('assistant:defaultsLocal')}</small>
      </div>
    </details>
  );
}
