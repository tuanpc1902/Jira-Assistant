import { useId, useRef, useState } from 'react';
import { Copy, FileCheck2 } from 'lucide-react';
import { tr } from './i18n';
import { reviewComment } from './assistantChecks';
import { BugTriageWorkspace } from './BugTriagePanel';
import { api, errorText, type Issue, type User } from './model';
import { text } from '../shared/jira';
import { inferTicketConfig } from './ticketConfig';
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

function ConfigGenerator({ user, issues }: { user: User | null; issues: Issue[] }) {
  const id = useId();
  const [kind, setKind] = useState<ConfigKind | ''>('');
  const [valueType, setValueType] = useState<ConfigValueType>('string');
  const [targets, setTargets] = useState(defaultTargets);
  const [result, setResult] = useState<ReturnType<typeof suggestConfig> | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const requestId = useRef(0);

  async function generate(form: HTMLFormElement) {
    const values = new FormData(form);
    const input = (key: string) => String(values.get(key) ?? '');
    const key = input('issueKey').trim().toUpperCase();
    const summary = input('issueSummary').trim();
    const description = input('description').trim();
    const request = ++requestId.current;
    setResult(null);
    setError('');
    setPending(true);
    try {
      if (key && !/^[A-Z][A-Z0-9_]*-\d+$/.test(key)) {
        setError(tr('assistant:invalidTicket'));
        return;
      }
      const issue = key && user
        ? await api<Issue & { description?: unknown }>('detail', { key, scope: user.scope })
        : issues.find((item) => item.key === key);
      if (request !== requestId.current) return;
      const title = summary || issue?.title || '';
      if (!title) {
        setError(tr('assistant:ticketRequired'));
        return;
      }
      const jiraDescription = issue && 'description' in issue ? text(issue.description) : '';
      const inferred = inferTicketConfig({ key, title, labels: issue?.labels, description: `${jiraDescription}\n${description}` }, kind);
      const selectedKind = kind || inferred.type;
      if (!selectedKind) {
        setError(tr('assistant:ambiguousKind'));
        return;
      }
      const name = input('name') || inferred.name;
      if (!name) {
        setError(tr('assistant:missingKeyName'));
        return;
      }
      const overrideValue = kind === 'config' && (valueType === 'null' || input('value').trim() !== '');
      setResult(suggestConfig({
        kind: selectedKind,
        scope: input('scope') || inferred.scope,
        name,
        value: overrideValue ? input('value') : inferred.value,
        valueType: overrideValue ? valueType : inferred.valueType,
        description: description || inferred.description,
        issueKey: issue?.key || key,
        issueSummary: title,
        environments: targets,
        procedure: input('procedure'),
      }));
    } catch (reason) {
      if (request === requestId.current) setError(errorText(reason));
    } finally {
      if (request === requestId.current) setPending(false);
    }
  }

  const suggestion = result && 'suggestion' in result ? result.suggestion : null;
  return (
    <div className="assistant-config">
      <form onChange={() => {
        requestId.current++;
        setPending(false);
        setResult(null);
        setError('');
      }} onSubmit={(event) => {
        event.preventDefault();
        void generate(event.currentTarget);
      }}>
        <label>{tr('assistant:selectTicket')}
          <input name="issueKey" defaultValue={user?.currentIssue} list={`${id}-tickets`} placeholder="ABC-123" maxLength={40} />
        </label>
        <datalist id={`${id}-tickets`}>
          {issues.map((issue) => <option key={issue.key} value={issue.key}>{issue.title}</option>)}
        </datalist>
        <p className="muted">{tr('assistant:ticketGenerateHint')}</p>
        <details>
          <summary>{tr('assistant:overrides')}</summary>
          <div className="assistant-overrides">
            <div className="assistant-controls">
              <div className="assistant-control">
                <label htmlFor={`${id}-type`}>{tr('assistant:configType')}</label>
                <select id={`${id}-type`} value={kind} onChange={(event) => setKind(event.target.value as ConfigKind | '')}>
                  <option value="">{tr('assistant:autoKind')}</option>
                  <option value="flag">{tr('assistant:featureFlag')}</option>
                  <option value="config">{tr('assistant:configuration')}</option>
                </select>
              </div>
            </div>
            <div className="assistant-inputs">
              <label>{tr('assistant:issueSummary')}<input name="issueSummary" placeholder="[PSBO] …" maxLength={255} /></label>
              <label>{tr('assistant:scope')}<input name="scope" placeholder="partner" maxLength={50} /></label>
              <label>{tr('assistant:featureName')}<input name="name" placeholder="new-checkout" maxLength={80} /></label>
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
                {valueType === 'boolean' ? <select id={`${id}-value`} name="value" defaultValue="">
                  <option value="" disabled>{tr('assistant:selectValue')}</option><option value="false">false</option><option value="true">true</option>
                </select> : <input id={`${id}-value`} name="value" maxLength={2000} />}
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
          </div>
        </details>
        {error && <p className="warn" role="alert">{error}</p>}
        {result && 'error' in result && <p className="warn" role="alert">{tr(`assistant:${result.error}`)}</p>}
        <button className="button button-primary" disabled={pending}><FileCheck2 aria-hidden="true" />
          {tr(pending ? 'assistant:readingTicket' : 'assistant:generate')}
        </button>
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

export function AssistantReview({ user, issues }: { user: User | null; issues: Issue[] }) {
  const draftId = useId();
  const [mode, setMode] = useState<'config' | 'comment' | 'triage'>('config');
  const [draft, setDraft] = useState('');
  return (
    <section className="workspace-card assistant-review">
      <h1>{tr('assistant:title')}</h1>
      <p className="muted">{tr('assistant:localOnly')}</p>
      <div className="assistant-controls">
        <button type="button" aria-pressed={mode === 'config'} onClick={() => setMode('config')}>{tr('assistant:configTitle')}</button>
        <button type="button" aria-pressed={mode === 'comment'} onClick={() => setMode('comment')}>{tr('assistant:commentTitle')}</button>
        <button type="button" aria-pressed={mode === 'triage'} onClick={() => setMode('triage')}>{tr('triage:title')}</button>
      </div>
      <div hidden={mode !== 'config'}><ConfigGenerator user={user} issues={issues} /></div>
      <div hidden={mode !== 'comment'}>
        <div className="assistant-control">
          <label htmlFor={draftId}>{tr('assistant:originalDraft')}</label>
          <textarea id={draftId} rows={8} maxLength={10_000} value={draft} onChange={(event) => setDraft(event.target.value)} />
        </div>
        <CommentReview draft={draft} onApply={setDraft} />
      </div>
      <div hidden={mode !== 'triage'}><BugTriageWorkspace key={user?.scope} user={user} issues={issues} /></div>
    </section>
  );
}
