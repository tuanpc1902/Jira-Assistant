import { useId, useState, type ClipboardEvent } from 'react';
import {
  applicationLogPayload,
  applicationLogSections,
  parseApplicationLogDraft,
  parseApplicationLogInput,
  redactApplicationLog,
  type ApplicationLogDraft,
} from '../shared/aiApplicationLog';
import { aiWorkspaceInputLimit } from '../shared/aiTextWorkspace';
import { AssistantAiDialog } from './AssistantAiDialog';
import { CopyText } from './AssistantCopyText';
import { language, tr } from './i18n';

export function ApplicationLogWorkspace() {
  const inputId = useId();
  const [log, setLog] = useState('');
  const [context, setContext] = useState('');
  const [preview, setPreview] = useState('');
  const [pasteTooLong, setPasteTooLong] = useState(false);
  const [result, setResult] = useState<ApplicationLogDraft | null>(null);
  const draft = applicationLogPayload({ log, context, language });
  const masked = parseApplicationLogInput(draft);
  const lines = masked?.log.split(/\r\n|\n|\r/) ?? [];
  const tooLong = draft.length > aiWorkspaceInputLimit;
  const changed = () => { setResult(null); setPreview(''); setPasteTooLong(false); };
  function paste(event: ClipboardEvent<HTMLTextAreaElement>, current: string, update: (value: string) => void) {
    const text = event.clipboardData.getData('text/plain');
    if (!text) return;
    event.preventDefault();
    const { selectionStart, selectionEnd } = event.currentTarget;
    const next = current.slice(0, selectionStart) + text + current.slice(selectionEnd);
    changed();
    if (next.length > aiWorkspaceInputLimit * 4) {
      setPasteTooLong(true);
      return;
    }
    update(redactApplicationLog(next));
  }

  const copy = result && applicationLogSections.map(section => [
    tr(`appLog:${section}`),
    ...result[section].map(entry => entry.lines.length
      ? `- ${entry.text} [${entry.lines.map(line => `L${line}`).join(', ')}]`
      : `- ${entry.text}`),
  ].join('\n')).join('\n\n');

  return <section className="ai-workspace-form app-log-workspace">
    <h2>{tr('assistant:task_application-log')}</h2>
    <p className="muted">{tr('appLog:help')}</p>
    <label htmlFor={inputId}>{tr('appLog:input')}</label>
    <textarea id={inputId} rows={10} spellCheck={false} autoComplete="off" value={log}
      onChange={event => {
        changed();
        setLog(event.target.value);
      }}
      maxLength={aiWorkspaceInputLimit * 4}
      onPaste={event => paste(event, log, setLog)} />
    <label>{tr('appLog:context')}<textarea rows={3} spellCheck={false} autoComplete="off" value={context}
      maxLength={aiWorkspaceInputLimit * 4}
      onChange={event => { changed(); setContext(event.target.value); }}
      onPaste={event => paste(event, context, setContext)} /></label>
    {masked && <details>
      <summary>{tr('appLog:maskedExcerpt')}</summary>
      <pre className="ai-workspace-source app-log-excerpt">{lines.map((line, index) => `${index + 1} | ${line}`).join('\n')}</pre>
    </details>}
    {pasteTooLong && <p className="warn" role="alert">{tr('appLog:pasteTooLong')}</p>}
    {tooLong && <p className="warn" role="alert">{tr('aiWorkspace:tooLong')}</p>}
    <div className="assistant-controls">
      <button type="button" className="button-primary" disabled={!masked || tooLong || pasteTooLong} onClick={() => {
        if (!masked) return;
        setLog(masked.log);
        setContext(masked.context);
        setResult(null);
        setPreview(draft);
      }}>{tr('aiProvider:previewSend')}</button>
      <button type="button" disabled={!log && !context} onClick={() => { changed(); setLog(''); setContext(''); }}>
        {tr('appLog:clear')}
      </button>
    </div>
    {preview && <AssistantAiDialog task="application-log" draft={preview} close={() => setPreview('')} apply={text => {
      const approved = parseApplicationLogInput(preview);
      setResult(approved ? parseApplicationLogDraft(text, approved) : null);
      setPreview('');
    }} />}
    {result && <div className="assistant-result ai-workspace-form" role="region" aria-label={tr('appLog:result')}>
      {applicationLogSections.map(section => <section key={section}>
        <h3>{tr(`appLog:${section}`)}</h3>
        {result[section].length ? <ul>{result[section].map((entry, index) => <li key={index}>
          <p>{entry.text}</p>
          {!!entry.lines.length && <details><summary>{tr('appLog:evidence')} · {entry.lines.join(', ')}</summary>
            <pre className="ai-workspace-source">{entry.lines.map(line => `${line} | ${lines[line - 1]}`).join('\n')}</pre>
          </details>}
        </li>)}</ul> : <p className="muted">{tr('appLog:empty')}</p>}
      </section>)}
      <CopyText text={copy ?? ''} />
    </div>}
  </section>;
}
