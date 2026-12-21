import { useEffect, useId, useRef, useState } from 'react';
import { aiTaskIds, type AiTaskDefaults as Defaults, type AiTaskId } from '../shared/aiTaskDefaults';
import { aiModelError, type AiProvider } from '../shared/aiProviderProbe';
import { aiProviderChangeEvent, aiProviderLabels, configuredChoices, readAiTaskDefaults, saveAiTaskDefaults, type Choice } from './aiProviderClient';
import { tr } from './i18n';

export function AiTaskDefaults() {
  const uid = useId();
  const [draft, setDraft] = useState<Defaults>({});
  const [saved, setSaved] = useState<Defaults>({});
  const [choices, setChoices] = useState<Choice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  const active = useRef(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved) || invalid;
  const errors = aiTaskIds.filter(task => draft[task] && aiModelError(draft[task]!.id, draft[task]!.model.trim()));

  useEffect(() => {
    let current = true;
    active.current = true;
    setLoading(true); setError('');
    Promise.all([readAiTaskDefaults(), configuredChoices()]).then(([stored, available]) => {
      if (!current) return;
      setDraft(stored.defaults); setSaved(stored.defaults); setInvalid(stored.invalid); setChoices(available);
    }).catch(() => { if (current) setError('aiProvider:defaultsLoadError'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; active.current = false; };
  }, [attempt]);

  useEffect(() => {
    let current = true;
    const refresh = () => { void configuredChoices().then(items => { if (current) setChoices(items); }).catch(() => { if (current) setError('aiProvider:defaultsLoadError'); }); };
    window.addEventListener(aiProviderChangeEvent, refresh);
    return () => { current = false; window.removeEventListener(aiProviderChangeEvent, refresh); };
  }, []);

  function edit(task: AiTaskId, provider: string) {
    setNotice('');
    setDraft(current => {
      const next = { ...current };
      if (!provider) delete next[task];
      else next[task] = { id: provider as AiProvider, model: choices.find(choice => choice.id === provider)?.model ?? '' };
      return next;
    });
  }
  async function save() {
    if (saving || loading || errors.length) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const clean = Object.fromEntries(Object.entries(draft).map(([task, choice]) => [task, { ...choice, model: choice.model.trim() }])) as Defaults;
      await saveAiTaskDefaults(clean);
      if (active.current) { setSaved(clean); setDraft(clean); setInvalid(false); setNotice('aiProvider:defaultsSaved'); }
    } catch { if (active.current) setError('aiProvider:storageError'); }
    finally { if (active.current) setSaving(false); }
  }

  return <details className="ai-task-defaults">
    <summary>{tr('aiProvider:taskDefaultsTitle')}{dirty && <span className="ai-provider-badge" data-state="editing">{tr('aiProvider:unsaved')}</span>}</summary>
    <div className="ai-task-defaults-body">
      <p className="muted">{tr('aiProvider:taskDefaultsHint')}</p>
      {loading && <p role="status">{tr('aiProvider:loading')}</p>}
      {invalid && <p className="warn" role="status">{tr('aiProvider:invalidDefaults')}</p>}
      {error && <p className="warn" role="alert">{tr(error)}</p>}
      {!loading && aiTaskIds.map(task => {
        const value = draft[task];
        const issue = value ? aiModelError(value.id, value.model.trim()) : undefined;
        const missing = value && !choices.some(choice => choice.id === value.id);
        return <fieldset key={task} className="ai-task-row" disabled={saving || !!error && !choices.length}>
          <legend>{tr(`aiProvider:task_${task}`)}</legend>
          <label>{tr('aiProvider:title')}<select value={value?.id ?? ''} onChange={event => edit(task, event.target.value)}>
            <option value="">{tr('aiProvider:useGeneralDefault')}</option>
            {Object.entries(aiProviderLabels).map(([id, label]) => <option key={id} value={id} disabled={!choices.some(choice => choice.id === id) && value?.id !== id}>{label}</option>)}
          </select></label>
          <label>{tr('aiProvider:modelLabel')}<input value={value?.model ?? ''} disabled={!value} placeholder={tr('aiProvider:useGeneralDefault')} maxLength={167} spellCheck={false} autoComplete="off" aria-invalid={!!issue} aria-describedby={issue ? `${uid}-error-${task}` : undefined} onChange={event => { const model = event.target.value; setNotice(''); setDraft(current => ({ ...current, [task]: { ...value!, model } })); }} />
            {issue && <small id={`${uid}-error-${task}`} className="warn">{tr(issue)}</small>}
          </label>
          {missing && <p className="warn">{tr('aiProvider:defaultUnavailable')}</p>}
        </fieldset>;
      })}
      <div className="ai-provider-actions">
        <button type="button" className="button button-primary" disabled={loading || saving || !dirty || !!errors.length || !!error && !choices.length} onClick={() => void save()}>{tr(saving ? 'aiProvider:working' : 'aiProvider:saveTaskDefaults')}</button>
        <button type="button" disabled={loading || saving} onClick={() => { setNotice(''); setAttempt(current => current + 1); }}>{tr('aiProvider:reloadDefaults')}</button>
      </div>
      {notice && <p role="status">{tr(notice)}</p>}
    </div>
  </details>;
}
