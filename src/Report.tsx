import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { tr } from './i18n';
import { api, day, errorText, fmt, local, type Issue, type Log, type User } from './model';

type ReportData = { logs: Log[]; issues: Issue[] };
const dateToday = day(Date.now());
const initial = JSON.parse(localStorage.getItem('ja-report-filter') || 'null') as
  | { start: string; end: string; issue: string }
  | null;

export function Report({ user, drafts }: { user: User | null; drafts: Log[] }) {
  const [start, setStart] = useState(initial?.start || dateToday.slice(0, 8) + '01');
  const [end, setEnd] = useState(initial?.end || dateToday);
  const [filter, setFilter] = useState(initial?.issue || '');
  const [data, setData] = useState<ReportData>({ logs: [], issues: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inclusiveEnd = new Date(local(end));
  inclusiveEnd.setDate(inclusiveEnd.getDate() + 1);
  const endExclusive = local(day(inclusiveEnd.getTime()));

  useEffect(() => {
    localStorage.setItem('ja-report-filter', JSON.stringify({ start, end, issue: filter }));
  }, [start, end, filter]);

  useEffect(() => {
    let active = true;
    if (!start || !end || end < start) return;
    setLoading(true);
    setError('');
    const from = local(start);
    const to = endExclusive;
    if (!user) {
      setData({ logs: drafts.filter((entry) => entry.start >= from && entry.start < to), issues: [] });
      setLoading(false);
      return;
    }
    api<ReportData>('report', { scope: user.scope, start: from, end: to })
      .then((result) => { if (active) setData(result); })
      .catch((reason) => { if (active) setError(errorText(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user, start, end, endExclusive, drafts]);

  const logs = useMemo(() => data.logs.filter((entry) => !filter || `${entry.key} ${entry.title}`.toLowerCase().includes(filter.toLowerCase())), [data.logs, filter]);
  const totalSeconds = logs.filter((entry) => entry.synced).reduce((sum, entry) => sum + entry.seconds, 0);
  const draftCount = logs.filter((entry) => !entry.synced).length;
  const byTicket = Array.from(new Set(logs.map((entry) => entry.key))).map((key) => {
    const entries = logs.filter((entry) => entry.key === key);
    const ticket = data.issues.find((issue) => issue.key === key);
    return { key, title: entries[0].title, seconds: entries.reduce((sum, entry) => sum + (entry.synced ? entry.seconds : 0), 0), estimate: ticket?.estimate || 0, spent: ticket?.spent || 0 };
  }).sort((a, b) => b.seconds - a.seconds);
  const daily = new Map<string, number>();
  for (const entry of logs) if (entry.synced) daily.set(day(entry.start), (daily.get(day(entry.start)) || 0) + entry.seconds);
  const missingDays: string[] = [];
  for (let cursor = new Date(local(start)); cursor.getTime() < endExclusive; cursor.setDate(cursor.getDate() + 1)) {
    const value = day(cursor.getTime());
    if (value <= dateToday && new Date(local(value)).getDay() % 6 !== 0 && (daily.get(value) || 0) < 28800) missingDays.push(value);
  }
  const overlaps = logs.filter((entry, index) => logs.slice(index + 1).some((other) => entry.start < other.start + other.seconds * 1000 && other.start < entry.start + entry.seconds * 1000));
  const blankNotes = logs.filter((entry) => entry.synced && !entry.note.trim());
  const weeks = new Map<string, Log[]>();
  for (const entry of logs.filter((row) => row.synced)) {
    const date = new Date(local(day(entry.start)));
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    const weekStart = day(date.getTime());
    weeks.set(weekStart, [...(weeks.get(weekStart) || []), entry]);
  }
  const summary = [...weeks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([weekStart, entries]) => {
    const byIssue = new Map<string, number>();
    entries.forEach((entry) => byIssue.set(entry.key, (byIssue.get(entry.key) || 0) + entry.seconds));
    return `${weekStart}: ${fmt(entries.reduce((sum, entry) => sum + entry.seconds, 0))} · ${[...byIssue].map(([key, seconds]) => `${key} ${fmt(seconds)}`).join(', ')}`;
  }).join('\n');

  function exportCsv() {
    const rows = [[tr('calendar:day'), tr('ticket:issues'), tr('ticket:summary'), tr('worklog:minutes'), tr('worklog:note'), tr('worklog:logged')], ...logs.map((entry) => [day(entry.start), entry.key, entry.title, String(entry.seconds / 60), entry.note, entry.synced ? tr('worklog:logged') : tr('worklog:draft')])];
    const csv = rows.map((row) => row.map((value) => `"${value.replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    link.download = `worklog-report-${start}-${end}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }

  async function copySummary() {
    await navigator.clipboard.writeText(summary || tr('report:noSummary'));
  }

  return <div className="report-page">
    <section className="workspace-card report-filters">
      <label>{tr('report:from')}<input type="date" value={start} max={end} onChange={(event) => setStart(event.target.value)} /></label>
      <label>{tr('report:to')}<input type="date" value={end} min={start} max={dateToday} onChange={(event) => setEnd(event.target.value)} /></label>
      <label>{tr('report:issueFilter')}<input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={tr('ticket:filter')} /></label>
      <button className="button button-secondary" onClick={exportCsv} disabled={!logs.length}><Download />{tr('csv:export')}</button>
      <button className="icon" onClick={() => { setStart(dateToday.slice(0, 8) + '01'); setEnd(dateToday); }} title={tr('report:thisMonth')}><RefreshCw /></button>
    </section>
    {error && <div className="warning">{error}</div>}
    {loading && <p className="muted">{tr('report:loading')}</p>}
    <section className="report-metrics">
      <article className="workspace-card"><small>{tr('report:loggedTime')}</small><strong>{fmt(totalSeconds)}</strong></article>
      <article className="workspace-card"><small>{tr('report:worklogs')}</small><strong>{logs.filter((entry) => entry.synced).length}</strong></article>
      <article className="workspace-card"><small>{tr('report:tickets')}</small><strong>{byTicket.length}</strong></article>
      <article className="workspace-card"><small>{tr('report:drafts')}</small><strong>{draftCount}</strong></article>
    </section>
    <section className="workspace-card report-section">
      <h2>{tr('report:daily')}</h2>
      <div className="report-bars">{[...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, seconds]) => <div className="report-bar-row" key={date}><span>{date}</span><div><i style={{ width: `${Math.min(100, seconds / 28800 * 100)}%` }} /></div><strong>{fmt(seconds)}</strong></div>)}</div>
      <small>{tr('report:goal')}</small>
    </section>
    <section className="workspace-card report-section">
      <h2>{tr('report:byTicket')}</h2>
      <div className="scroll"><table><thead><tr><th>{tr('ticket:issues')}</th><th>{tr('report:periodTime')}</th><th>{tr('ticket:original')}</th><th>{tr('ticket:spent')}</th><th>{tr('report:estimateProgress')}</th></tr></thead><tbody>{byTicket.map((ticket) => <tr key={ticket.key}><td><strong>{ticket.key}</strong><br />{ticket.title}</td><td>{fmt(ticket.seconds)}</td><td>{ticket.estimate ? fmt(ticket.estimate) : '—'}</td><td>{ticket.spent ? fmt(ticket.spent) : '—'}</td><td>{ticket.estimate ? `${Math.round(ticket.spent / ticket.estimate * 100)}%` : '—'}</td></tr>)}</tbody></table></div>
    </section>
    <section className="workspace-card report-section">
      <h2>{tr('report:entries')}</h2>
      <div className="scroll"><table><thead><tr><th>{tr('calendar:day')}</th><th>{tr('ticket:issues')}</th><th>{tr('ticket:summary')}</th><th>{tr('worklog:duration')}</th><th>{tr('worklog:note')}</th><th>{tr('worklog:logged')}</th></tr></thead><tbody>{logs.map((entry) => <tr key={`${entry.key}-${entry.id}`}><td>{day(entry.start)}</td><td>{entry.key || '—'}</td><td>{entry.title || '—'}</td><td>{fmt(entry.seconds)}</td><td>{entry.note || '—'}</td><td>{entry.synced ? tr('worklog:logged') : tr('worklog:draft')}</td></tr>)}</tbody></table></div>
    </section>
    <section className="workspace-card report-section">
      <h2>{tr('report:alerts')}</h2>
      <ul className="report-alerts"><li>{tr('report:underGoal')}: {missingDays.length ? missingDays.join(', ') : tr('report:none')}</li><li>{tr('report:blankNotes')}: {blankNotes.length}</li><li>{tr('report:overlaps')}: {overlaps.length}</li><li>{tr('report:unsentDrafts')}: {draftCount}</li></ul>
    </section>
    <section className="workspace-card report-section">
      <div className="between"><h2>{tr('report:weeklySummary')}</h2><button className="button button-secondary" onClick={() => void copySummary()} disabled={!summary}><Download />{tr('report:copySummary')}</button></div>
      <pre className="report-summary">{summary || tr('report:noSummary')}</pre>
    </section>
  </div>;
}
