import { useEffect, useRef, useState } from 'react';
import { aiWorkspaceInputLimit } from '../shared/aiTextWorkspace';
import { AiJqlDraft } from './AiJqlDraft';
import { tr } from './i18n';
import type { GenerateWorkspaceDraft } from './AiTextWorkspace';

export function AiJqlWorkspace({ generate }: { generate: GenerateWorkspaceDraft }) {
  const [fields, setFields] = useState({ request: '', project: '', team: '', assignee: '', dates: '', sort: '', metadata: '' });
  const [result, setResult] = useState('');
  const revision = useRef(0);
  useEffect(() => () => { revision.current++; }, []);
  const content = JSON.stringify(fields);
  const oversized = content.length > aiWorkspaceInputLimit;
  return <div className="assistant-control ai-workspace-form">
    <p className="muted">{tr('aiJql:inputHint')}</p>
    {Object.entries(fields).map(([key, value]) => <label key={key}>{tr(`aiJql:input_${key}`)}<textarea rows={key === 'request' ? 4 : 2} maxLength={8000} value={value} onChange={event => { revision.current++; setFields({ ...fields, [key]: event.target.value }); setResult(''); }} /></label>)}
    <p className="muted">{content.length} / {aiWorkspaceInputLimit}</p>
    {oversized && <p role="alert">{tr('aiWorkspace:tooLong')}</p>}
    <button type="button" disabled={!fields.request.trim() || oversized} onClick={() => { const id = ++revision.current; generate(content, text => { if (id === revision.current) setResult(text); }); }}>{tr('aiProvider:previewSend')}</button>
    {result && <AiJqlDraft key={result} text={result} />}
  </div>;
}
