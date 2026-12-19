import { useEffect, useId, useRef, useState } from 'react';
import { tr } from './i18n';
import { configEnvironments } from './configSuggestion';
import { configErrorFields, type ConfigDraft } from './assistantConfigDraft';
import type { inferTicketConfig } from './ticketConfig';

type Props = {
  draft: ConfigDraft;
  inferred: ReturnType<typeof inferTicketConfig>;
  errorCode: string;
  validationAttempt: number;
  onChange: (patch: Partial<ConfigDraft>) => void;
  onKindChange: (kind: ConfigDraft['kind']) => void;
  onReset: () => void;
};

export function AssistantConfigAdjustments({ draft, inferred, errorCode, validationAttempt, onChange, onKindChange, onReset }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDetailsElement>(null);
  const kind = draft.kind || inferred.type;
  const valueType = draft.valueType || (draft.value.trim() ? 'string' : inferred.valueType);
  const field = errorCode === 'invalidValue' && /[\\\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(draft.description) ? 'description' : configErrorFields[errorCode];
  useEffect(() => {
    if (!field || field === 'issueKey') return;
    setOpen(true);
    const frame = requestAnimationFrame(() => {
      const target = root.current?.querySelector<HTMLElement>(`[data-config-field="${field}"]`);
      target?.focus();
      target?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [errorCode, field, validationAttempt]);

  function error(name: string) {
    return field === name ? <small id={`${id}-${name}-error`} className="warn" role="alert">{tr(`assistant:${errorCode}`)}</small> : null;
  }
  const invalid = (name: string) => field === name || undefined;
  const overridden = !!(draft.kind || draft.issueSummary.trim() || draft.scope.trim() || draft.name.trim() || draft.value.trim() || draft.valueType || draft.description.trim());
  return (
    <details ref={root} open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="assistant-adjustments">
      <summary>{tr('assistant:overrides')}{overridden && <span className="assistant-override-badge">{tr('assistant:overridesActive')}</span>}</summary>
      <div className="assistant-overrides">
        <div className="assistant-adjustment-heading"><p className="muted">{tr('assistant:overridesHelp')}</p><button type="button" onClick={onReset}>{tr('assistant:resetOverrides')}</button></div>
        <fieldset className="assistant-adjustment-group">
          <legend>{tr('assistant:proposalIdentity')}</legend>
          <div className="assistant-inputs assistant-adjustment-fields">
            <label className="assistant-adjustment-field"><span>{tr('assistant:configType')}</span>
              <select data-config-field="kind" aria-invalid={invalid('kind')} aria-describedby={invalid('kind') ? `${id}-kind-error` : undefined} value={draft.kind} onChange={(e) => onKindChange(e.target.value as ConfigDraft['kind'])}>
                <option value="">{tr('assistant:autoKind')}</option><option value="flag">{tr('assistant:featureFlag')}</option><option value="config">{tr('assistant:configuration')}</option>
              </select>{error('kind')}
            </label>
            <label className="assistant-adjustment-field"><span>{tr('assistant:issueSummary')}</span><input data-config-field="issueSummary" aria-invalid={invalid('issueSummary')} aria-describedby={invalid('issueSummary') ? `${id}-issueSummary-error` : undefined} value={draft.issueSummary} placeholder={tr('assistant:fromTicket')} maxLength={255} onChange={(e) => onChange({ issueSummary: e.target.value })} />{error('issueSummary')}</label>
            <label className="assistant-adjustment-field"><span>{tr('assistant:scope')}</span><input data-config-field="scope" aria-invalid={invalid('scope')} aria-describedby={invalid('scope') ? `${id}-scope-error` : undefined} value={draft.scope} placeholder={inferred.scope || tr('assistant:fromTicket')} maxLength={50} onChange={(e) => onChange({ scope: e.target.value })} />{error('scope')}</label>
            <label className="assistant-adjustment-field"><span>{tr('assistant:featureName')}</span><input data-config-field="name" aria-invalid={invalid('name')} aria-describedby={invalid('name') ? `${id}-name-error` : undefined} value={draft.name} placeholder={inferred.name || tr('assistant:fromTicket')} maxLength={100} onChange={(e) => onChange({ name: e.target.value })} />{error('name')}</label>
          </div>
          <p className="muted" role="status">{tr('assistant:effectiveType')}: {tr(kind === 'flag' ? 'assistant:featureFlag' : kind === 'config' ? 'assistant:configuration' : 'assistant:typeUnknown')}</p>
          {kind && <p className="muted">{tr(kind === 'flag' ? 'assistant:flagRuleHint' : 'assistant:configRuleHint')}</p>}
        </fieldset>
        {kind === 'config' && <fieldset className="assistant-adjustment-group">
          <legend>{tr('assistant:configValue')}</legend>
          <div className="assistant-inputs assistant-adjustment-fields">
            <label className="assistant-adjustment-field"><span>{tr('assistant:valueType')}</span><select value={draft.valueType} onChange={(e) => onChange({ valueType: e.target.value as ConfigDraft['valueType'] })}>
              <option value="">{tr('assistant:autoValueType')}</option>
              {(['string', 'number', 'boolean', 'null'] as const).map((type) => <option key={type} value={type}>{tr(`assistant:value_${type}`)}</option>)}
            </select></label>
            <label className="assistant-adjustment-field"><span>{tr('assistant:configValue')}</span>
              {valueType === 'null' ? <input data-config-field="value" value="SQL NULL" readOnly aria-invalid={invalid('value')} aria-describedby={invalid('value') ? `${id}-value-error` : undefined} /> : valueType === 'boolean' ? <select data-config-field="value" aria-invalid={invalid('value')} aria-describedby={invalid('value') ? `${id}-value-error` : undefined} value={draft.value} onChange={(e) => onChange({ value: e.target.value })}>
                <option value="">{tr('assistant:fromTicket')}{inferred.value ? ` (${inferred.value})` : ''}</option><option value="false">false</option><option value="true">true</option>
              </select> : <input data-config-field="value" aria-invalid={invalid('value')} aria-describedby={invalid('value') ? `${id}-value-error` : undefined} value={draft.value} placeholder={inferred.value || tr('assistant:fromTicket')} maxLength={2000} onChange={(e) => onChange({ value: e.target.value })} />}
              {error('value')}
            </label>
          </div>
          {valueType !== 'null' && draft.value.trim() && <small className="muted">{tr('assistant:manualValueHelp')}</small>}
          <small className="muted">{tr('assistant:effectiveValueType')}: {tr(`assistant:value_${valueType}`)}</small>
        </fieldset>}
        <label className="assistant-control">{tr('assistant:description')}<textarea data-config-field="description" aria-invalid={invalid('description')} aria-describedby={invalid('description') ? `${id}-description-error` : undefined} value={draft.description} rows={3} maxLength={1000} onChange={(e) => onChange({ description: e.target.value })} />{error('description')}</label>
        <fieldset className="assistant-targets" data-config-field="environments" tabIndex={-1} aria-invalid={invalid('environments')} aria-describedby={invalid('environments') ? `${id}-environments-error` : undefined}>
          <legend>{tr('assistant:environment')}</legend>
          {configEnvironments.map((env) => <label key={env}><input type="checkbox" checked={draft.environments.includes(env)} disabled={draft.environments.length === 1 && draft.environments.includes(env)} onChange={(e) => onChange({ environments: e.target.checked ? [...draft.environments, env] : draft.environments.filter((item) => item !== env) })} /><span>{env}<small className="muted">{tr(`assistant:env_${env}`)}</small></span></label>)}
          {error('environments')}
        </fieldset>
        <label className="assistant-control">{tr('assistant:procedure')}<input data-config-field="procedure" aria-invalid={invalid('procedure')} aria-describedby={invalid('procedure') ? `${id}-procedure-error` : undefined} value={draft.procedure} spellCheck={false} maxLength={120} onChange={(e) => onChange({ procedure: e.target.value })} />{error('procedure')}<small className="muted">{tr('assistant:procedureHint')}</small></label>
      </div>
    </details>
  );
}
