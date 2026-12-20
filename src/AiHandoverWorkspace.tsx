import { useEffect, useRef, useState } from 'react';
import { tr } from './i18n';
import type { AiHandoverTask, AiHandoverAudience } from '../shared/aiHandover';
import { parseHandoverDraft, exportHandoverMarkdown, type HandoverDraft } from '../shared/handoverDraft';
import { aiWorkspaceInputLimit } from '../shared/aiTextWorkspace';
import { CopyText } from './AssistantCopyText';
import type { GenerateWorkspaceDraft } from './AiTextWorkspace';

export function AiHandoverWorkspace({ task, generate }: { task: AiHandoverTask; generate: GenerateWorkspaceDraft }) {
  const [audience, setAudience] = useState<AiHandoverAudience>(task === 'release' ? 'end-user' : 'qa');
  const [sources, setSources] = useState([{ id: 'S1', text: '' }]);
  const [fields, setFields] = useState({ version: '', date: '', environment: '', configuration: '', checks: '', risks: '' });
  const [draft, setDraft] = useState<HandoverDraft | null>(null);
  const [error, setError] = useState('');
  const revision = useRef(0);
  const nextSource = useRef(2);
  useEffect(() => () => { revision.current++; }, []);
  function changed() { revision.current++; setDraft(null); setError(''); }
  const selected = [...sources.filter(source => source.text.trim()), ...(Object.values(fields).some(value => value.trim()) ? [{ id: 'CONTEXT', text: JSON.stringify(fields) }] : [])];
  const content = JSON.stringify({ mode: task, audience, sources: selected, context: fields });
  const oversized = content.length > aiWorkspaceInputLimit;
  const output = draft ? exportHandoverMarkdown(draft) : '';
  return <div className="assistant-control ai-workspace-form">
    <p className="muted">{tr('handover:hint')}</p>
    <label>{tr('handover:audience')}<select value={audience} onChange={e => { changed(); setAudience(e.target.value as AiHandoverAudience); }}><option value="qa">QA</option><option value="developer">{tr('handover:developer')}</option><option value="end-user">{tr('handover:endUser')}</option></select></label>
    {sources.map(source => <fieldset key={source.id}><legend>{source.id}</legend><label>{tr('handover:sources')}<textarea rows={5} maxLength={12000} value={source.text} onChange={e => { changed(); setSources(sources.map(s => s.id === source.id ? { ...s, text: e.target.value } : s)); }} /></label><button type="button" disabled={sources.length === 1} onClick={() => { changed(); setSources(sources.filter(s => s.id !== source.id)); }}>{tr('handover:removeSource')}</button></fieldset>)}
    <button type="button" disabled={sources.length >= 20} onClick={() => { changed(); setSources([...sources, { id: `S${nextSource.current++}`, text: '' }]); }}>{tr('handover:addSource')}</button>
    {Object.entries(fields).map(([key, value]) => <label key={key}>{tr(`handover:${key}`)}<textarea rows={2} maxLength={4000} value={value} onChange={e => { changed(); setFields({ ...fields, [key]: e.target.value }); }} /></label>)}
    <p className="muted">{content.length} / {aiWorkspaceInputLimit}</p>
    {oversized && <p role="alert">{tr('aiWorkspace:tooLong')}</p>}
    <button type="button" disabled={!sources.some(source => source.text.trim()) || oversized} onClick={() => {
      const id = ++revision.current;
      generate(content, text => {
        if (id !== revision.current) return;
        const parsed = parseHandoverDraft(text, selected);
        if (parsed) { setDraft(parsed); setError(''); } else setError(tr('handover:invalid'));
      });
    }}>{tr('handover:prepare')}</button>
    {error && <p role="alert">{error}</p>}
    {draft && <section className="assistant-result ai-workspace-form"><p>{tr('handover:draftNotice')}</p>
      {draft.sections.map((section, sectionIndex) => <fieldset key={sectionIndex}><legend>{section.title}</legend>
        <label>{tr('handover:sectionTitle')}<input maxLength={200} value={section.title} onChange={e => setDraft({ sections: draft.sections.map((s, i) => i === sectionIndex ? { ...s, title: e.target.value } : s) })} /></label>
        {section.items.map((item, itemIndex) => <label key={itemIndex}><span>{tr(`handover:kind_${item.kind}`)} {item.sources.map(id => `[${id}]`).join(' ')}</span><textarea rows={3} maxLength={4000} value={item.text} onChange={e => setDraft({ sections: draft.sections.map((s, i) => i === sectionIndex ? { ...s, items: s.items.map((entry, j) => j === itemIndex ? { ...entry, text: e.target.value } : entry) } : s) })} /></label>)}
      </fieldset>)}
      <details><summary>{tr('handover:sources')}</summary>{selected.map(source => <div key={source.id}><strong>[{source.id}]</strong><p className="ai-workspace-source">{source.text}</p></div>)}</details>
      <label>{tr('handover:export')}<textarea rows={8} value={output} readOnly /></label><CopyText text={output} />
    </section>}
  </div>;
}
