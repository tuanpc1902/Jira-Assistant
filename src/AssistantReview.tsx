import { useId, useState } from 'react';
import { Copy, FileCheck2 } from 'lucide-react';
import { tr } from './i18n';
import { reviewComment } from './assistantChecks';
import { configEnvironments, defaultProcedure, suggestConfig, type ConfigEnvironment, type ConfigKind, type ConfigValueType } from './configSuggestion';
import './assistant-review.css';

function CopyText({ text }: { text: string }) {
  const [notice, setNotice] = useState('');
  return (
    <div className="assistant-copy">
      <button type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setNotice(tr('assistant:copied'));
        } catch {
          setNotice(tr('assistant:copyError'));
        }
      }}>
        <Copy aria-hidden="true" />{tr('assistant:copy')}
      </button>
      {notice && <small role="status">{notice}</small>}
    </div>
  );
}

const defaultTargets: ConfigEnvironment[] = ['DEV-ENV', 'QAT-ENV', 'STG-ENV'];

function ConfigGenerator({ ticketKey, ticketSummary }: { ticketKey?: string; ticketSummary?: string }) {
  const id = useId();
  const [kind, setKind] = useState<ConfigKind>('flag');
  const [valueType, setValueType] = useState<ConfigValueType>('string');
  const [summary, setSummary] = useState<string>();
  const [targets, setTargets] = useState(defaultTargets);
  const [result, setResult] = useState<ReturnType<typeof suggestConfig> | null>(null);

  function generate(form: HTMLFormElement) {
    const values = new FormData(form);
    const input = (key: string) => String(values.get(key) ?? '');
    setResult(suggestConfig({
      kind,
      scope: input('scope'),
      name: input('name'),
      value: input('value'),
      valueType,
      description: input('description'),
      issueKey: input('issueKey'),
      issueSummary: input('issueSummary'),
      environments: targets,
      procedure: input('procedure'),
    }));
  }

  const suggestion = result && 'suggestion' in result ? result.suggestion : null;
  return (
    <div className="assistant-config">
      <form onChange={() => setResult(null)} onSubmit={(event) => {
        event.preventDefault();
        generate(event.currentTarget);
      }}>
        <div className="assistant-controls">
          <div className="assistant-control">
            <label htmlFor={`${id}-type`}>{tr('assistant:configType')}</label>
            <select id={`${id}-type`} value={kind} onChange={(event) => setKind(event.target.value as ConfigKind)}>
              <option value="flag">{tr('assistant:featureFlag')}</option>
              <option value="config">{tr('assistant:configuration')}</option>
            </select>
          </div>
        </div>
        <div className="assistant-inputs">
          <label>{tr('assistant:issueKey')}<input name="issueKey" defaultValue={ticketKey} placeholder="ABC-123" maxLength={40} /></label>
          <label>{tr('assistant:issueSummary')}<input name="issueSummary" value={summary ?? ticketSummary ?? ''}
            onChange={(event) => setSummary(event.target.value)} placeholder="[PSBO] …" maxLength={255} /></label>
          <label>{tr('assistant:scope')}<input name="scope" placeholder="partner" maxLength={50} /></label>
          <label>{tr('assistant:featureName')}<input name="name" placeholder="new-checkout" maxLength={80} required /></label>
        </div>
        <p className="muted">{tr(kind === 'flag' ? 'assistant:flagRuleHint' : 'assistant:configRuleHint')}</p>
        {kind === 'config' && <div className="assistant-inputs">
          <div className="assistant-control">
            <label htmlFor={`${id}-value-type`}>{tr('assistant:valueType')}</label>
            <select id={`${id}-value-type`} value={valueType} onChange={(event) => setValueType(event.target.value as ConfigValueType)}>
              {(['string', 'number', 'boolean', 'null'] as const).map((type) => (
                <option key={type} value={type}>{tr(`assistant:value_${type}`)}</option>
              ))}
            </select>
          </div>
          {valueType !== 'null' && <div className="assistant-control" key={valueType}>
            <label htmlFor={`${id}-value`}>{tr('assistant:configValue')}</label>
            {valueType === 'boolean' ? <select id={`${id}-value`} name="value" defaultValue="" required>
              <option value="" disabled>{tr('assistant:selectValue')}</option><option value="false">false</option><option value="true">true</option>
            </select> : <input id={`${id}-value`} name="value" maxLength={2000} required />}
          </div>}
        </div>}
        <div className="assistant-control">
          <label htmlFor={`${id}-description`}>{tr('assistant:description')}</label>
          <textarea id={`${id}-description`} name="description" rows={3} maxLength={1000} />
        </div>
        <fieldset className="assistant-targets">
          <legend>{tr('assistant:environment')}</legend>
          {configEnvironments.map((env) => (
            <label key={env}><input type="checkbox" checked={targets.includes(env)} onChange={(event) => {
              setTargets(event.target.checked ? [...targets, env] : targets.filter((target) => target !== env));
            }} />
              <span>{env}<small className="muted">{tr(`assistant:env_${env}`)}</small></span>
            </label>
          ))}
        </fieldset>
        <details>
          <summary>{tr('assistant:procedureTemplate')}</summary>
          <div className="assistant-control">
            <label htmlFor={`${id}-procedure`}>{tr('assistant:procedure')}</label>
            <input id={`${id}-procedure`} name="procedure" spellCheck={false} maxLength={120} defaultValue={defaultProcedure} required />
            <p className="muted">{tr('assistant:procedureHint')}</p>
          </div>
        </details>
        {result && 'error' in result && <p className="warn" role="alert">{tr(`assistant:${result.error}`)}</p>}
        <button className="button button-primary"><FileCheck2 aria-hidden="true" />{tr('assistant:generate')}</button>
      </form>
      {suggestion && <div className="assistant-result">
        <strong role="status">{tr('assistant:suggestedConfig')}</strong>
        <code>{suggestion.key}</code>
        <ol className="assistant-checklist">{suggestion.environments.map((env) => (
          <li key={env}>{env} · {tr(`assistant:env_${env}`)}</li>
        ))}</ol>
        {suggestion.files.map((file) => (
          <div className="assistant-control" key={file.path}>
            <strong><code>{file.path}</code></strong>
            <pre>{file.contents}</pre>
            <CopyText key={file.contents} text={file.contents} />
          </div>
        ))}
        <details>
          <summary>{tr('assistant:repositoryCommand')}</summary>
          <pre>{suggestion.repositoryCommand}</pre>
          <CopyText key={suggestion.repositoryCommand} text={suggestion.repositoryCommand} />
        </details>
      </div>}
    </div>
  );
}

export function CommentReview({ draft, onApply }: { draft: string; onApply?: (text: string) => void }) {
  const resultId = useId();
  const [reviewed, setReviewed] = useState<string | null>(null);
  const result = reviewed === draft ? reviewComment(draft) : null;
  return (
    <div className="assistant-comment-review">
      <button type="button" disabled={!draft.trim()} onClick={() => setReviewed(draft)}>
        <FileCheck2 aria-hidden="true" />{tr('assistant:checkDraft')}
      </button>
      {result && <div className="assistant-result">
        <p role="status">{tr('assistant:checklistHint')}</p>
        <ul className="assistant-checklist">
          {(['evidence', 'environment', 'nextStep'] as const).map((item) => <li key={item}>
            <strong>{tr(`assistant:check_${item}`)}</strong> · {tr(result[item] ? 'assistant:mentioned' : 'assistant:verify')}
          </li>)}
        </ul>
        {result.suggested !== draft ? <>
          <div className="assistant-inputs">
            <div className="assistant-control">
              <label htmlFor={`${resultId}-original`}>{tr('assistant:originalDraft')}</label>
              <textarea id={`${resultId}-original`} rows={4} readOnly value={draft} />
            </div>
            <div className="assistant-control">
              <label htmlFor={`${resultId}-formatted`}>{tr('assistant:formattedDraft')}</label>
              <textarea id={`${resultId}-formatted`} rows={4} readOnly value={result.suggested} />
            </div>
          </div>
          {onApply && <button type="button" onClick={() => onApply(result.suggested)}>{tr('assistant:applyDraft')}</button>}
        </> : <p className="muted">{tr('assistant:noFormattingChange')}</p>}
        <CopyText key={draft} text={result.suggested} />
      </div>}
    </div>
  );
}

export function AssistantReview({ ticketKey, ticketSummary }: { ticketKey?: string; ticketSummary?: string }) {
  const draftId = useId();
  const [mode, setMode] = useState<'config' | 'comment'>('config');
  const [draft, setDraft] = useState('');
  return (
    <section className="workspace-card assistant-review">
      <h1>{tr('assistant:title')}</h1>
      <p className="muted">{tr('assistant:localOnly')}</p>
      <div className="assistant-controls">
        <button type="button" aria-pressed={mode === 'config'} onClick={() => setMode('config')}>{tr('assistant:configTitle')}</button>
        <button type="button" aria-pressed={mode === 'comment'} onClick={() => setMode('comment')}>{tr('assistant:commentTitle')}</button>
      </div>
      <div hidden={mode !== 'config'}><ConfigGenerator ticketKey={ticketKey} ticketSummary={ticketSummary} /></div>
      <div hidden={mode !== 'comment'}>
        <div className="assistant-control">
          <label htmlFor={draftId}>{tr('assistant:originalDraft')}</label>
          <textarea id={draftId} rows={8} maxLength={10_000} value={draft} onChange={(event) => setDraft(event.target.value)} />
        </div>
        <CommentReview draft={draft} onApply={setDraft} />
      </div>
    </section>
  );
}
