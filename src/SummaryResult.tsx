import { useState } from 'react';
import { parseSummaryDraft, parseSummarySources, summarySections, exportSummaryMarkdown } from '../shared/aiSummary';
import { tr } from './i18n';
import { CopyText } from './AssistantCopyText';

export function SummaryResult({ text, source }: { text: string; source: string }) {
  const [draft, setDraft] = useState(() => parseSummaryDraft(text, source));
  const [format, setFormat] = useState<'markdown' | 'json'>('markdown');
  if (!draft) return <p role="alert">{tr('assistant:summaryInvalid')}</p>;
  const sources = parseSummarySources(source) ?? [];
  const labels = Object.fromEntries([...summarySections, 'unknowns'].map(section => [section, tr(`assistant:summary_${section}`)])) as Record<typeof summarySections[number] | 'unknowns', string>;
  const output = format === 'json' ? JSON.stringify(draft, null, 2) : exportSummaryMarkdown(draft, labels);
  return <section className="assistant-result ai-workspace-form">
    <p>{tr('assistant:summaryResultHint')}</p>
    {summarySections.map(section => <div key={section} className="ai-workspace-form">
      <h3>{tr(`assistant:summary_${section}`)}</h3>
      {!draft[section].length && <p className="muted">{tr('aiWorkspace:noEvidence')}</p>}
      {draft[section].map((entry, index) => <label key={index}>
        <span>{entry.date} {entry.sources.map(id => `[${id}]`).join(' ')}</span>
        <textarea rows={3} maxLength={8000} value={entry.text} onChange={event => setDraft({ ...draft, [section]: draft[section].map((item, i) => i === index ? { ...item, text: event.target.value } : item) })} />
      </label>)}
    </div>)}
    <label>{tr('assistant:summary_unknowns')}<textarea rows={4} value={draft.unknowns.join('\n')} onChange={event => setDraft({ ...draft, unknowns: event.target.value.split('\n') })} /></label>
    <details><summary>{tr('assistant:textSource')}</summary>{sources.map(item => <div key={item.id}><strong>[{item.id}] {item.date}</strong><pre className="ai-workspace-source">{item.content}</pre></div>)}</details>
    <label>{tr('testCases:format')}<select value={format} onChange={event => setFormat(event.target.value as typeof format)}><option value="markdown">Markdown</option><option value="json">JSON</option></select></label>
    <CopyText text={output} />
  </section>;
}
