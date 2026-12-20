import { useEffect, useRef, useState } from 'react';
import { api, errorText, type Issue, type User } from './model';
import type { CommentPage } from '../shared/tickets';
import { parseSummarySources, summarySources, type SummarySource } from '../shared/aiSummary';
import { aiWorkspaceInputLimit } from '../shared/aiTextWorkspace';
import { AssistantAiDialog } from './AiTextWorkspace';
import { SummaryResult } from './SummaryResult';
import { tr } from './i18n';

export function SummaryWorkspace({ user }: { user: User | null }) {
  const [key, setKey] = useState('');
  const [sources, setSources] = useState<SummarySource[]>([]);
  const [included, setIncluded] = useState<string[]>([]);
  const [result, setResult] = useState<{ text: string; source: string } | null>(null);
  const [scope, setScope] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const request = useRef(0);
  const manualId = useRef(1);
  useEffect(() => () => { request.current++; }, []);
  function changed() { request.current++; setPending(false); setResult(null); setOpen(false); setError(''); }
  const selected = sources.filter(source => included.includes(source.id));
  const draft = JSON.stringify(selected);
  const oversized = draft.length > aiWorkspaceInputLimit;
  async function load() {
    const id = ++request.current;
    setPending(true); setError(''); setOpen(false);
    const ticket = key.trim().toUpperCase();
    try {
      const [issue, page] = await Promise.all([
        api<Issue & { description?: unknown }>('detail', { key: ticket, scope: user?.scope }),
        api<CommentPage>('comments', { key: ticket, scope: user?.scope, startAt: 0 }),
      ]);
      if (id !== request.current) return;
      const loaded = summarySources(issue, page.comments);
      setSources(loaded); setIncluded(loaded.map(source => source.id)); setResult(null);
      setScope(`${loaded.length} / ${page.total + 1}`);
    } catch (reason) { if (id === request.current) setError(errorText(reason)); }
    finally { if (id === request.current) setPending(false); }
  }
  return <div className="assistant-control ai-workspace-form">
    <label>{tr('assistant:summaryTicket')}<input value={key} onChange={event => { changed(); setKey(event.target.value); setSources([]); setIncluded([]); setScope(''); }} /></label>
    <button type="button" disabled={!user || pending || !/^[A-Z][A-Z0-9_]*-\d+$/i.test(key.trim())} onClick={() => void load()}>{tr('assistant:summaryLoad')}</button>
    {pending && <p role="status">{tr('assistant:readingTicket')}</p>}
    {error && <p role="alert">{error}</p>}
    <p className="muted">{tr('assistant:summaryScope')} {scope}</p>
    <p>{tr('aiWorkspace:selectSources')} {selected.length} / {sources.length}</p>
    {sources.map(source => <fieldset key={source.id}><legend>{source.id} {source.date}</legend>
      <label><span><input className="ai-source-checkbox" type="checkbox" checked={included.includes(source.id)} onChange={event => { changed(); setIncluded(event.target.checked ? [...included, source.id] : included.filter(id => id !== source.id)); }} /> {tr('aiWorkspace:includeSource')}</span></label>
      <label>{tr('assistant:textSource')}<textarea rows={4} maxLength={aiWorkspaceInputLimit} value={source.content} onChange={event => { changed(); setSources(sources.map(item => item.id === source.id ? { ...item, content: event.target.value } : item)); }} /></label>
    </fieldset>)}
    <button type="button" disabled={sources.length >= 100 || pending} onClick={() => { changed(); const id = `manual-${manualId.current++}`; setSources([...sources, { id, content: '' }]); setIncluded([...included, id]); }}>{tr('aiWorkspace:addNote')}</button>
    <p className="muted">{draft.length} / {aiWorkspaceInputLimit}</p>
    {oversized && <p role="alert">{tr('aiWorkspace:tooLong')}</p>}
    <button type="button" disabled={oversized || !parseSummarySources(draft) || pending} onClick={() => setOpen(true)}>{tr('aiProvider:previewSend')}</button>
    {open && <AssistantAiDialog task="summary" draft={draft} close={() => setOpen(false)} apply={text => { setResult({ text, source: draft }); setOpen(false); }} />}
    {selected.length > 0 && !parseSummarySources(draft) && <p role="alert">{tr('assistant:summaryInvalid')}</p>}
    {result && <SummaryResult key={result.text} text={result.text} source={result.source} />}
  </div>;
}
