import { useState } from 'react';
import { parseAiJqlDraft, jqlStructuralIssue } from '../shared/aiJqlDraft';
import { CopyText } from './AssistantCopyText';
import { tr } from './i18n';

export function AiJqlDraft({ text }: { text: string }) {
  const draft = parseAiJqlDraft(text);
  const [edit, setEdit] = useState<{ source: string; value: string } | null>(null);
  const query = edit?.source === text ? edit.value : draft?.jql ?? '';
  if (!draft) return <p role="alert">{tr('aiJql:invalid')}</p>;
  return <section aria-label={tr('aiJql:title')}>
    <p>{tr('aiJql:notice')}</p>
    {!!draft.ambiguities.length && <><strong>{tr('aiJql:ambiguities')}</strong><ul>{draft.ambiguities.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
    {!!draft.unknownFields.length && <><strong>{tr('aiJql:unknownFields')}</strong><ul>{draft.unknownFields.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
    <dl>{(['scope', 'dates', 'sort'] as const).map(key => <div key={key}><dt>{tr(`aiJql:${key}`)}</dt><dd>{draft[key]}</dd></div>)}</dl>
    <strong>{tr('aiJql:conditions')}</strong><ul>{draft.conditions.map((item, index) => <li key={index}>{item}</li>)}</ul>
    {draft.jql && <>
      <label>{tr('aiJql:edit')}<textarea rows={6} maxLength={10000} value={query} onChange={event => setEdit({ source: text, value: event.target.value })} /></label>
      <p role="status">{tr(`aiJql:check_${jqlStructuralIssue(query) ?? 'limited'}`)}</p>
      {query.trim() && <CopyText text={query} />}
    </>}
  </section>;
}
