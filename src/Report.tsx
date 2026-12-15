import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { language, tr } from './i18n';
import { api, day, errorText, fmt, local, type Issue, type Log, type User } from './model';
import { ReportFeatures, type ReportColumn, type ReportPreset, type WorkdayTargets, loadWorkdayTargets } from './ReportFeatures';
import { ReportInsights } from './ReportInsights';
import { WorklogReminders } from './WorklogReminders';

type ReportData = { logs: Log[]; issues: Issue[] };
const dateToday = day(Date.now());
const initial = (() => {
  try {
    const value = JSON.parse(localStorage.getItem('ja-report-filter') || 'null');
    return value && typeof value.start === 'string' && typeof value.end === 'string'
      ? { start: value.start, end: value.end, issue: typeof value.issue === 'string' ? value.issue : '' }
      : null;
  } catch {
    return null;
  }
})();
const savedBudgets = (() => {
  try {
    const value = JSON.parse(localStorage.getItem('ja-report-budgets') || '{}');
    return { projects: value?.projects && typeof value.projects === 'object' ? value.projects : {}, issues: value?.issues && typeof value.issues === 'object' ? value.issues : {} };
  }
  catch { return { projects: {}, issues: {} }; }
})();

function budgetInput(entries: Record<string, number>) {
  return Object.entries(entries || {}).map(([key, seconds]) => `${key}=${seconds / 3600}`).join('\n');
}
function budgetValues(value: string) {
  return Object.fromEntries(value.split(/\r?\n/).map((line) => line.split('=').map((part) => part.trim())).filter(([key, hours]) => !!key && Number(hours) > 0).map(([key, hours]) => [key, Number(hours) * 3600]));
}

export function Report({ user, drafts, openIssue }: { user: User | null; drafts: Log[]; openIssue: (key: string) => void }) {
  const [start, setStart] = useState(initial?.start || dateToday.slice(0, 8) + '01');
  const [end, setEnd] = useState(initial?.end || dateToday);
  const [filter, setFilter] = useState(initial?.issue || '');
  const [data, setData] = useState<ReportData>({ logs: [], issues: [] });
  const [previousLogs, setPreviousLogs] = useState<Log[]>([]);
  const [columns, setColumns] = useState<ReportColumn[]>(['date', 'issue', 'summary', 'duration', 'note', 'status']);
  const [targets, setTargets] = useState<WorkdayTargets>(loadWorkdayTargets);
  const [projectBudgetText, setProjectBudgetText] = useState(() => budgetInput(savedBudgets.projects));
  const [issueBudgetText, setIssueBudgetText] = useState(() => budgetInput(savedBudgets.issues));
  const [budgets, setBudgets] = useState(savedBudgets);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inclusiveEnd = new Date(local(end));
  inclusiveEnd.setDate(inclusiveEnd.getDate() + 1);
  const endExclusive = local(day(inclusiveEnd.getTime()));

  useEffect(() => {
    localStorage.setItem('ja-report-filter', JSON.stringify({ start, end, issue: filter }));
  }, [start, end, filter]);

  useEffect(() => {
    localStorage.setItem('ja-report-budgets', JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    let active = true;
    if (!start || !end || end < start) return;
    setLoading(true);
    setError('');
    const from = local(start);
    const to = endExclusive;
    if (!user) {
      setData({ logs: drafts.filter((entry) => entry.start >= from && entry.start < to), issues: [] });
      setPreviousLogs(drafts.filter((entry) => entry.start >= from - (to - from) && entry.start < from));
      setLoading(false);
      return;
    }
    Promise.all([
      api<ReportData>('report', { scope: user.scope, start: from, end: to }),
      api<ReportData>('report', { scope: user.scope, start: from - (to - from), end: from }),
    ])
      .then(([result, previous]) => { if (active) { setData(result); setPreviousLogs(previous.logs); } })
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
    if (value <= dateToday && (daily.get(value) || 0) < (targets.dailyHours[new Date(local(value)).getDay()] || 0) * 3600) missingDays.push(value);
  }
  const todayTarget = (targets.dailyHours[new Date(local(dateToday)).getDay()] || 0) * 3600;
  const todayMissing = start <= dateToday && end >= dateToday && todayTarget > 0 && (daily.get(dateToday) || 0) < todayTarget;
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
    const byIssue = new Map<string, { seconds: number; title: string; notes: Set<string> }>();
    entries.forEach((entry) => {
      const row = byIssue.get(entry.key) || { seconds: 0, title: entry.title, notes: new Set<string>() };
      row.seconds += entry.seconds;
      if (entry.note.trim()) row.notes.add(entry.note.trim());
      byIssue.set(entry.key, row);
    });
    const ticketSummary = [...byIssue].map(([key, row]) => `${key} - ${row.title} - ${fmt(row.seconds)}${row.notes.size ? ` - ${[...row.notes].slice(0, 3).join('; ')}` : ''}`).join('\n');
    return `${weekStart}: ${fmt(entries.reduce((sum, entry) => sum + entry.seconds, 0))}\n${ticketSummary}`;
  }).join('\n');

  function exportCsv() {
    const headings: Record<ReportColumn, string> = { date: tr('calendar:day'), issue: tr('ticket:issues'), summary: tr('ticket:summary'), duration: tr('worklog:duration'), note: tr('worklog:note'), status: tr('worklog:logged') };
    const cell: Record<ReportColumn, (entry: Log) => string> = { date: (entry) => day(entry.start), issue: (entry) => entry.key, summary: (entry) => entry.title, duration: (entry) => String(entry.seconds / 60), note: (entry) => entry.note, status: (entry) => entry.synced ? tr('worklog:logged') : tr('worklog:draft') };
    const rows = [columns.map((column) => headings[column]), ...logs.map((entry) => columns.map((column) => cell[column](entry)))];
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

  function applyPreset(preset: ReportPreset) {
    setStart(preset.filters.start || start);
    setEnd(preset.filters.end || end);
    setFilter(preset.filters.issue || '');
    setColumns(preset.columns);
  }
  function updateBudget(projects: Record<string, number>, issues: Record<string, number>) {
    setBudgets({ projects, issues });
  }

  return <div className="report-page">
    <section className="workspace-card report-filters">
      <label>{tr('report:from')}<input type="date" value={start} max={end} onChange={(event) => setStart(event.target.value)} /></label>
      <label>{tr('report:to')}<input type="date" value={end} min={start} max={dateToday} onChange={(event) => setEnd(event.target.value)} /></label>
      <label>{tr('report:issueFilter')}<input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={tr('ticket:filter')} /></label>
      <button className="button button-secondary" onClick={exportCsv} disabled={!logs.length}><Download />{tr('csv:export')}</button>
      <button className="icon" onClick={() => { setStart(dateToday.slice(0, 8) + '01'); setEnd(dateToday); }} title={tr('report:thisMonth')}><RefreshCw /></button>
    </section>
    <ReportFeatures logs={logs} issues={data.issues} filters={{ start, end, issue: filter }} columns={columns} onApplyPreset={applyPreset} onChangeColumns={setColumns} onTargetsChange={setTargets} locale={language} />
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
      <div className="report-bars">{[...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, seconds]) => { const target = (targets.dailyHours[new Date(local(date)).getDay()] || 0) * 3600; return <div className="report-bar-row" key={date}><span>{date}</span><div><i style={{ width: `${target ? Math.min(100, seconds / target * 100) : 100}%` }} /></div><strong>{fmt(seconds)}</strong></div>; })}</div>
      <small>{tr('report:dailyTarget')} · {targets.weeklyHours}h {tr('report:weeklyTarget')}</small>
    </section>
    <section className="workspace-card report-section">
      <h2>{tr('report:byTicket')}</h2>
      <div className="scroll"><table><thead><tr><th>{tr('ticket:issues')}</th><th>{tr('report:periodTime')}</th><th>{tr('ticket:original')}</th><th>{tr('ticket:spent')}</th><th>{tr('report:estimateProgress')}</th></tr></thead><tbody>{byTicket.map((ticket) => <tr key={ticket.key}><td><strong>{ticket.key}</strong><br />{ticket.title}</td><td>{fmt(ticket.seconds)}</td><td>{ticket.estimate ? fmt(ticket.estimate) : '—'}</td><td>{ticket.spent ? fmt(ticket.spent) : '—'}</td><td>{ticket.estimate ? `${Math.round(ticket.spent / ticket.estimate * 100)}%` : '—'}</td></tr>)}</tbody></table></div>
    </section>
    <section className="workspace-card report-section">
      <h2>{tr('report:entries')}</h2>
      <div className="scroll"><table><thead><tr>{columns.map((column) => <th key={column}>{({ date: tr('calendar:day'), issue: tr('ticket:issues'), summary: tr('ticket:summary'), duration: tr('worklog:duration'), note: tr('worklog:note'), status: tr('worklog:logged') })[column]}</th>)}</tr></thead><tbody>{logs.map((entry) => <tr key={`${entry.key}-${entry.id}`}>{columns.map((column) => <td key={column}>{column === 'issue' && entry.key ? <button className="plain" onClick={() => openIssue(entry.key)}>{entry.key}</button> : ({ date: day(entry.start), issue: entry.key || '—', summary: entry.title || '—', duration: fmt(entry.seconds), note: entry.note || '—', status: entry.synced ? tr('worklog:logged') : tr('worklog:draft') })[column]}</td>)}</tr>)}</tbody></table></div>
    </section>
    <section className="workspace-card report-section">
      <h2>{tr('report:alerts')}</h2>
      <ul className="report-alerts"><li>{tr('report:underGoal')}: {missingDays.length ? missingDays.join(', ') : tr('report:none')}</li><li>{tr('report:blankNotes')}: {blankNotes.length}</li><li>{tr('report:overlaps')}: {overlaps.length}</li><li>{tr('report:unsentDrafts')}: {draftCount}</li></ul>
    </section>
    <section className="workspace-card report-section report-budget-settings">
      <h2>{tr('insights:budgets')}</h2>
      <label>{tr('report:projectBudget')}<textarea value={projectBudgetText} placeholder="PROJECT=40" onChange={(event) => { setProjectBudgetText(event.target.value); updateBudget(budgetValues(event.target.value), budgetValues(issueBudgetText)); }} /></label>
      <label>{tr('report:issueBudget')}<textarea value={issueBudgetText} placeholder="ABC-123=8" onChange={(event) => { setIssueBudgetText(event.target.value); updateBudget(budgetValues(projectBudgetText), budgetValues(event.target.value)); }} /></label>
      <small>{tr('report:budgetFormat')}</small>
    </section>
    <ReportInsights logs={logs} issues={data.issues} periodStart={start} periodEnd={end} previousLogs={previousLogs.filter((entry) => !filter || `${entry.key} ${entry.title}`.toLowerCase().includes(filter.toLowerCase()))} budgets={budgets} />
    <WorklogReminders missingWorklog={todayMissing} unsubmittedDrafts={draftCount} />
    <section className="workspace-card report-section">
      <div className="between"><h2>{tr('report:weeklySummary')}</h2><button className="button button-secondary" onClick={() => void copySummary()} disabled={!summary}><Download />{tr('report:copySummary')}</button></div>
      <pre className="report-summary">{summary || tr('report:noSummary')}</pre>
    </section>
  </div>;
}
