import { useEffect, useState } from 'react';
import { shift, validDate } from '../shared/capacity';
import type { SummarySource } from '../shared/aiSummary';
import { api, errorText, fmt, local, type Log, type User } from './model';
import { DailyAiDraft } from './DailyAiDraft';
import { tr } from './i18n';

export function DailyUpdateAssistant({ user, date, drafts, planned, notes }: {
  user: User; date: string; drafts: Log[]; planned: { key: string; minutes: number }[];
  notes: { done: string; today: string; blockers: string };
}) {
  const [actual, setActual] = useState<{ logs: Log[]; limited: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmedNotes, setConfirmedNotes] = useState("");
  const notesSnapshot = JSON.stringify(notes);
  const includeNotes = confirmedNotes === notesSnapshot;
  const [includePlan, setIncludePlan] = useState(false);
  const [includeLogs, setIncludeLogs] = useState(false);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    if (!request || !validDate(date)) return;
    let active = true;
    api<{ logs: Log[]; limited: boolean }>('week', {
      scope: user.scope, start: local(date), end: local(shift(date, 1)), withCoverage: true,
    }).then(value => {
      if (!active) return;
      if (!Array.isArray(value?.logs) || typeof value.limited !== 'boolean') throw Error('errors:request');
      setActual(value);
      setIncludeLogs(true);
    }).catch(reason => { if (active) setError(errorText(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request, date, user.scope]);

  const loggedByIssue = new Map<string, number>();
  for (const log of actual?.logs ?? []) {
    if (log.synced) loggedByIssue.set(log.key, (loggedByIssue.get(log.key) ?? 0) + log.seconds);
  }
  const sources: SummarySource[] = [];
  if (includeLogs && actual) {
    for (const [key, seconds] of loggedByIssue) sources.push({ id: `logged-${key}`, content: `${key}: ${fmt(seconds)} Jira worklog time on ${date}.` });
    if (!loggedByIssue.size) sources.push({ id: 'logs-empty', content: `No Jira worklogs were returned for ${date}.` });
  }
  if (includeNotes) {
    if (notes.done.trim()) sources.push({ id: 'confirmed-outcomes', date, content: `User-confirmed outcomes: ${notes.done}` });
    if (notes.today.trim()) sources.push({ id: 'next-notes', date, content: `User notes about next work: ${notes.today}` });
    if (notes.blockers.trim()) sources.push({ id: 'blocker-notes', date, content: `User notes about blockers: ${notes.blockers}` });
  }
  if (includePlan) for (const row of planned) {
    sources.push({ id: `plan-${row.key}`, content: `Planned for ${date}: ${row.key}, ${fmt(row.minutes * 60)}.` });
  }
  if (sources.length) sources.unshift({
    id: 'day', content: `Date: ${date}. Jira worklog status: ${includeLogs && actual ? actual.limited ? 'partial results' : 'loaded within visible Jira scope' : 'not included or unavailable'}.`,
  });
  return <section className="workspace-card ai-workspace-form">
    <h2>{tr('dailyAi:updateTitle')}</h2>
    <p className="muted">{tr('dailyAi:updateHelp')}</p>
    <button type="button" disabled={loading || !validDate(date)} onClick={() => {
      setActual(null); setIncludeLogs(false); setError(''); setLoading(true);
      setRequest(value => value + 1);
    }}>{tr(loading ? 'weekly:loadingActual' : 'weekly:loadActual')}</button>
    {loading && <p role="status">{tr('weekly:loadingActual')}</p>}
    {error && <p role="alert" className="warn">{error}</p>}
    {actual?.limited && <p role="status" className="warn">{tr('dailyAi:limitedLogs')}</p>}
    <p>{tr('weekly:logged')} {actual ? fmt([...loggedByIssue.values()].reduce((sum, value) => sum + value, 0)) : '–'}
      {' · '}{tr('weekly:draftHours')} {fmt(drafts.reduce((sum, log) => sum + log.seconds, 0))}</p>
    {!!loggedByIssue.size && <ul>{[...loggedByIssue].map(([key, seconds]) => <li key={key}>{key} · {fmt(seconds)}</li>)}</ul>}
    {actual && <label className="daily-ai-check"><input className="ai-source-checkbox" type="checkbox" checked={includeLogs} onChange={event => setIncludeLogs(event.target.checked)} />{tr('dailyAi:includeLogs')}</label>}
    {!!planned.length && <label className="daily-ai-check"><input className="ai-source-checkbox" type="checkbox" checked={includePlan} onChange={event => setIncludePlan(event.target.checked)} />{tr('dailyAi:includePlan')}</label>}
    {Object.values(notes).some(note => note.trim()) && <label className="daily-ai-check">
      <input className="ai-source-checkbox" type="checkbox" checked={includeNotes} onChange={event => setConfirmedNotes(event.target.checked ? notesSnapshot : "")} />{tr('dailyAi:includeNotes')}
    </label>}
    <DailyAiDraft task="day-update" sources={sources} />
  </section>;
}
