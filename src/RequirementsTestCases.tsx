import { useEffect, useRef, useState } from 'react';
import { tr } from './i18n';
import { parseTestCaseDraft, exportTestCases, uncoveredAcceptanceCriteria, type TestCaseDraft } from '../shared/requirementsTestCases';
import { aiWorkspaceInputLimit } from '../shared/aiTextWorkspace';
import { CopyText } from './AssistantCopyText';
import type { GenerateWorkspaceDraft } from './AiTextWorkspace';

export function RequirementsTestCases({ generate }: { generate: GenerateWorkspaceDraft }) {
  const [fields, setFields] = useState({ requirements: '', fs: '', scope: '', platform: '', level: '' });
  const [draft, setDraft] = useState<TestCaseDraft | null>(null);
  const [error, setError] = useState('');
  const [format, setFormat] = useState<'markdown' | 'csv'>('markdown');
  const revision = useRef(0);
  useEffect(() => () => { revision.current++; }, []);
  const ids = [...new Set(fields.requirements.split('\n').map(line => line.match(/^\s*(AC[\w-]+)\b/)?.[1]).filter((id): id is string => !!id))];
  const content = JSON.stringify({ ...fields, acceptanceCriteria: ids });
  const oversized = content.length > aiWorkspaceInputLimit;
  const output = draft ? exportTestCases(draft.cases, format) : '';
  return <div className="assistant-control ai-workspace-form">
    <p className="muted">{tr('testCases:hint')}</p>
    {Object.entries(fields).map(([key, value]) => <label key={key}>{tr('testCases:' + key)}<textarea rows={key === 'requirements' || key === 'fs' ? 5 : 2} maxLength={10000} value={value} onChange={e => { revision.current++; setFields({ ...fields, [key]: e.target.value }); setDraft(null); setError(''); }} /></label>)}
    <p className="muted">{content.length} / {aiWorkspaceInputLimit}</p>
    {oversized && <p role="alert">{tr('aiWorkspace:tooLong')}</p>}
    <button type="button" disabled={!fields.requirements.trim() || oversized} onClick={() => {
      const id = ++revision.current;
      generate(content, text => { if (id !== revision.current) return; try { setDraft(parseTestCaseDraft(text, ids)); setError(''); } catch { setError(tr('testCases:invalid')); } });
    }}>{tr('testCases:generate')}</button>
    {error && <p role="alert">{error}</p>}
    {draft && <section className="assistant-result ai-workspace-form">
      <p>{tr('testCases:draftNotice')}</p>
      <p>{ids.length ? `${tr('testCases:uncovered')}: ${uncoveredAcceptanceCriteria(ids, draft.cases).join(', ') || tr('testCases:none')}` : tr('testCases:noCriteria')}</p>
      {!draft.cases.length && <p>{tr('testCases:empty')}</p>}
      {draft.cases.map((item, index) => <fieldset key={index}><legend>{item.id}</legend>{Object.entries(item).map(([key, value]) => <label key={key}>{tr('testCases:' + key)}{key === 'category' ? <select value={value} onChange={e => setDraft({ ...draft, cases: draft.cases.map((c, i) => i === index ? { ...c, category: e.target.value as typeof c.category } : c) })}>{['happy', 'error', 'boundary', 'regression'].map(c => <option key={c} value={c}>{tr(`testCases:category_${c}`)}</option>)}</select> : <textarea maxLength={8000} value={value} onChange={e => setDraft({ ...draft, cases: draft.cases.map((c, i) => i === index ? { ...c, [key]: e.target.value } : c) })} />}</label>)}</fieldset>)}
      {(['assumptions', 'questions'] as const).map(key => <label key={key}>{tr('testCases:' + key)}<textarea rows={4} value={draft[key].join('\n')} onChange={e => setDraft({ ...draft, [key]: e.target.value.split('\n') })} /></label>)}
      <label>{tr('testCases:format')}<select value={format} onChange={e => setFormat(e.target.value as typeof format)}><option value="markdown">Markdown</option><option value="csv">CSV</option></select></label>
      <label>{tr('testCases:export')}<textarea rows={6} readOnly value={output} /></label>
      <CopyText text={output} />
    </section>}
  </div>;
}
