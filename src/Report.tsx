import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { language, tr } from './i18n';
import { api, day, errorText, fmt, local, type Issue, type Log, type User } from './model';
import { ReportBreakdownPanel, ReportFeatures, type ReportColumn, type ReportPreset, type WorkdayTargets, loadWorkdayTargets } from './ReportFeatures';
import { ReportEntriesTable } from './ReportEntriesTable';
import { ReportReview } from './ReportReview';
import { ReportInsights } from './ReportInsights';
import { WorklogReminders } from './WorklogReminders';
import { CatalogTicketInput } from './IssuePicker';
import { CalendarDraftImport } from './CalendarDraftImport';
import { WorklogPolicySettings } from './WorklogPolicySettings';
import { readWorklogAudit, subscribeWorklogAudit, type WorklogAuditEntry } from './worklogAudit';
import { TimesheetReview } from './TimesheetReview';
import { JiraWorklogReconciliation } from './ReportAdvanced';
import { ReportJiraProgress } from './ReportJiraProgress';
import { ReportTabs } from './ReportTabs';
import './report-navigation.css';

type ReportData = { logs: Log[]; issues: Issue[] };
type ReportView = 'time' | 'review' | 'jira';
const noData: ReportData = { logs: [], issues: [] };
const noLogs: Log[] = [];
function readReportFilters() {
  try {
    const value = JSON.parse(localStorage.getItem('ja-report-filter') || 'null');
    return value && typeof value.start === 'string' && typeof value.end === 'string'
      ? { start: value.start, end: value.end, issue: typeof value.issue === 'string' ? value.issue : '', sprint: typeof value.sprint === 'string' ? value.sprint : '' }
      : null;
  } catch {
    return null;
  }
}
function readReportBudgets() {
  try {
    const value = JSON.parse(localStorage.getItem('ja-report-budgets') || '{}');
    return { projects: value?.projects && typeof value.projects === 'object' ? value.projects : {}, issues: value?.issues && typeof value.issues === 'object' ? value.issues : {} };
  }
  catch { return { projects: {}, issues: {} }; }
}

function budgetInput(entries: Record<string, number>) {
  return Object.entries(entries || {}).map(([key, seconds]) => `${key}=${seconds / 3600}`).join('\n');
}
function budgetValues(value: string) {
  return Object.fromEntries(value.split(/\r?\n/).map((line) => line.split('=').map((part) => part.trim())).filter(([key, hours]) => !!key && Number(hours) > 0).map(([key, hours]) => [key, Number(hours) * 3600]));
}

function dailyTotals(logs: Log[]) {
  const totals = new Map<string, number>();
  for (const entry of logs) if (entry.synced) {
    const date = day(entry.start);
    totals.set(date, (totals.get(date) || 0) + entry.seconds);
  }
  return totals;
}

export function Report({ user, drafts, openIssue, openDay, recentIssues, createDraft, openCapacityComparison }: {
  user: User | null;
  drafts: Log[];
  openIssue: (key: string) => void;
  openDay: (date: string) => void;
  recentIssues: Issue[];
  createDraft: (issue: Issue, start?: number, seconds?: number, note?: string) => void;
  openCapacityComparison: () => void;
}) {
  const dateToday = day(Date.now());
  const [view, setView] = useState<ReportView>('time');
  const [jiraVisited, setJiraVisited] = useState(false);
  const [initial] = useState(readReportFilters);
  const [savedBudgets] = useState(readReportBudgets);
  const [start, setStart] = useState(initial?.start || dateToday.slice(0, 8) + '01');
  const [end, setEnd] = useState(initial?.end || dateToday);
  const [filter, setFilter] = useState(initial?.issue || '');
  const [sprintId, setSprintId] = useState(initial?.sprint || '');
  const [sprintInput, setSprintInput] = useState(initial?.sprint || '');
  const [sprintKeys, setSprintKeys] = useState<string[] | null>(null);
  const [sprintLoading, setSprintLoading] = useState(false);
  const [sprintScopeError, setSprintScopeError] = useState('');
  const sprintRequest = useRef(0);
  const [loaded, setLoaded] = useState<{ period: string; data: ReportData; previousLogs: Log[] } | null>(null);
  const [reload, setReload] = useState(0);
  const [columns, setColumns] = useState<ReportColumn[]>(['date', 'issue', 'summary', 'duration', 'note', 'status']);
  const [targets, setTargets] = useState<WorkdayTargets>(loadWorkdayTargets);
  const [projectBudgetText, setProjectBudgetText] = useState(() => budgetInput(savedBudgets.projects));
  const [issueBudgetText, setIssueBudgetText] = useState(() => budgetInput(savedBudgets.issues));
  const [budgets, setBudgets] = useState(savedBudgets);
  const [loading, setLoading] = useState(!!user);
  const [reportFailed, setReportFailed] = useState(false);
  const [error, setError] = useState('');
  const [audit, setAudit] = useState<WorklogAuditEntry[]>(() => user ? readWorklogAudit(user.id) : []);
  const inclusiveEnd = new Date(local(end));
  inclusiveEnd.setDate(inclusiveEnd.getDate() + 1);
  const endExclusive = local(day(inclusiveEnd.getTime()));
  const validPeriod = !!start && !!end && start <= end;
  const period = `${user?.scope ?? 'offline'}:${start}:${end}`;
  // Figures and exports carry the selected dates, so data of any other period counts as not loaded.
  const ready = validPeriod && loaded?.period === period;
  const data = ready ? loaded.data : noData;
  const previousLogs = ready ? loaded.previousLogs : noLogs;

  useEffect(() => {
    localStorage.setItem('ja-report-filter', JSON.stringify({ start, end, issue: filter, sprint: sprintId }));
  }, [start, end, filter, sprintId]);

  useEffect(() => {
    localStorage.setItem('ja-report-budgets', JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    if (!user) { setAudit([]); return; }
    const refreshAudit = () => setAudit(readWorklogAudit(user.id));
    refreshAudit();
    return subscribeWorklogAudit(refreshAudit);
  }, [user]);

  useEffect(() => {
    if (user && sprintId && sprintKeys === null) void loadSprint(sprintId);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- restores the saved sprint once; later loads are started by the form
  }, [user, sprintId]);

  useEffect(() => {
    let active = true;
    setReportFailed(false);
    setError('');
    if (!validPeriod) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const from = local(start);
    const to = endExclusive;
    if (!user) {
      setLoaded({
        period,
        data: { logs: drafts.filter((entry) => entry.start >= from && entry.start < to), issues: [] },
        previousLogs: drafts.filter((entry) => entry.start >= from - (to - from) && entry.start < from),
      });
      setLoading(false);
      return;
    }
    Promise.all([
      api<ReportData>('report', { scope: user.scope, start: from, end: to }),
      api<ReportData>('report', { scope: user.scope, start: from - (to - from), end: from }),
    ])
      .then(([result, previous]) => {
        if (active) setLoaded({ period, data: result, previousLogs: previous.logs });
      })
      .catch((reason) => {
        if (active) {
          setReportFailed(true);
          setError(errorText(reason));
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user, start, endExclusive, drafts, validPeriod, period, reload]);

  const { logs, detailLogs, scopedPrevious } = useMemo(() => {
    const query = filter.toLowerCase();
    const matchesReport = (entry: Log) => (!query || `${entry.key} ${entry.title}`.toLowerCase().includes(query))
      && (!sprintKeys || sprintKeys.includes(entry.key));
    const logs = data.logs.filter(matchesReport);
    const from = local(start);
    const inPeriod = (entry: Log) => entry.start >= from && entry.start < endExclusive;
    const periodLogs = logs.filter(inPeriod);
    const localDrafts = user
      ? drafts.filter((entry) => !entry.synced && inPeriod(entry) && matchesReport(entry))
      : [];
    return { logs, detailLogs: periodLogs.concat(localDrafts), scopedPrevious: previousLogs.filter(matchesReport) };
  }, [data.logs, filter, sprintKeys, user, drafts, start, endExclusive, previousLogs]);
  const reportIssues = data.issues.filter((issue) => !sprintKeys || sprintKeys.includes(issue.key));
  const ticketCandidates = useMemo(() => (user
    ? [...data.logs, ...drafts.filter((entry) => !entry.synced && entry.start >= local(start) && entry.start < endExclusive)]
    : data.logs)
    .filter((entry) => !sprintKeys || sprintKeys.includes(entry.key))
    .sort((a, b) => b.start - a.start)
    .map(({ key, title }) => ({ key, title })), [data.logs, drafts, start, endExclusive, sprintKeys, user]);
  const totalSeconds = logs.filter((entry) => entry.synced).reduce((sum, entry) => sum + entry.seconds, 0);
  const draftCount = detailLogs.filter((entry) => !entry.synced).length;
  const byTicket = Array.from(new Set(logs.map((entry) => entry.key))).map((key) => {
    const entries = logs.filter((entry) => entry.key === key);
    const ticket = reportIssues.find((issue) => issue.key === key);
    return { key, title: entries[0].title, seconds: entries.reduce((sum, entry) => sum + (entry.synced ? entry.seconds : 0), 0), estimate: ticket?.estimate || 0, spent: ticket?.spent || 0 };
  }).sort((a, b) => b.seconds - a.seconds);
  const daily = useMemo(() => dailyTotals(logs), [logs]);
  // Daily goals are for the whole day, so they ignore the ticket and sprint filters.
  const wholeDays = useMemo(() => dailyTotals(data.logs), [data.logs]);
  const todayTarget = (targets.dailyHours[new Date(local(dateToday)).getDay()] || 0) * 3600;
  const todayMissing = ready && !loading && !reportFailed && start <= dateToday && end >= dateToday && todayTarget > 0 && (wholeDays.get(dateToday) || 0) < todayTarget;
  const weeks = new Map<string, Log[]>();
  for (const entry of logs.filter((row) => row.synced)) {
    const date = new Date(local(day(entry.start)));
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    const weekStart = day(date.getTime());
    weeks.set(weekStart, [...(weeks.get(weekStart) || []), entry]);
  }
  const weekSummaries = [...weeks.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([weekStart, entries]) => {
    const weekEndDate = new Date(local(weekStart));
    weekEndDate.setDate(weekEndDate.getDate() + 6);
    const weekEnd = day(weekEndDate.getTime());
    const byIssue = new Map<string, { seconds: number; title: string; notes: Set<string> }>();
    entries.forEach((entry) => {
      const row = byIssue.get(entry.key) || { seconds: 0, title: entry.title, notes: new Set<string>() };
      row.seconds += entry.seconds;
      if (entry.note.trim()) row.notes.add(entry.note.trim());
      byIssue.set(entry.key, row);
    });
    return {
      weekStart,
      rangeStart: weekStart > start ? weekStart : start,
      rangeEnd: weekEnd < end ? weekEnd : end,
      seconds: entries.reduce((sum, entry) => sum + entry.seconds, 0),
      entryCount: entries.length,
      issues: [...byIssue].map(([key, row]) => ({ key, ...row, notes: [...row.notes] })),
    };
  });
  const summaryDate = (value: string) => new Date(local(value)).toLocaleDateString(document.documentElement.lang, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const summaryRange = (from: string, to: string) => from === to ? summaryDate(from) : `${summaryDate(from)} – ${summaryDate(to)}`;
  const summary = weekSummaries.map((week) => [
    `${tr('report:weekOf')} ${summaryDate(week.weekStart)} (${summaryRange(week.rangeStart, week.rangeEnd)})`,
    `${tr('report:loggedTime')}: ${fmt(week.seconds)} · ${week.entryCount} ${tr(week.entryCount === 1 ? 'report:summaryEntry' : 'report:summaryEntries')} · ${week.issues.length} ${tr(week.issues.length === 1 ? 'report:summaryIssue' : 'report:summaryIssues')}`,
    ...week.issues.map((issue) => `${issue.key} · ${issue.title} - ${fmt(issue.seconds)}${issue.notes.length ? `\n  ${tr('report:summaryNotes')}: ${issue.notes.join('; ')}` : ''}`),
  ].join('\n')).join('\n\n');
  const weeklyTrend = [...weeks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([weekStart, entries]) => ({
    weekStart,
    seconds: entries.reduce((sum, entry) => sum + entry.seconds, 0),
  }));

  function exportCsv(entries: Log[], filtered = false) {
    const headings: Record<ReportColumn, string> = { date: tr('calendar:day'), issue: tr('ticket:issues'), summary: tr('ticket:summary'), duration: tr('worklog:duration'), note: tr('worklog:note'), status: tr('worklog:logged') };
    const cell: Record<ReportColumn, (entry: Log) => string> = { date: (entry) => day(entry.start), issue: (entry) => entry.key, summary: (entry) => entry.title, duration: (entry) => String(entry.seconds / 60), note: (entry) => entry.note, status: (entry) => entry.synced ? tr('worklog:logged') : tr('worklog:draft') };
    const rows = [columns.map((column) => headings[column]), ...entries.map((entry) => columns.map((column) => cell[column](entry)))];
    const csv = rows.map((row) => row.map((value) => `"${value.replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    link.download = `worklog-report-${start}-${end}${filtered ? '-filtered' : ''}.csv`;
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
    setSprintInput(preset.filters.sprint || '');
    void loadSprint(preset.filters.sprint || '');
    setColumns(preset.columns);
  }
  function resetSprint() {
    sprintRequest.current++;
    setSprintId('');
    setSprintInput('');
    setSprintKeys(null);
    setSprintScopeError('');
    setSprintLoading(false);
  }
  async function loadSprint(sprintValue = sprintInput) {
    const value = sprintValue.trim();
    if (!value) { resetSprint(); return; }
    if (!/^\d+$/.test(value) || !user) return;
    const request = ++sprintRequest.current;
    setSprintLoading(true);
    setSprintScopeError('');
    try {
      const result = await api<{ items: Issue[] }>('issues', { scope: user.scope, all: true, jql: `sprint = ${value}` });
      if (request !== sprintRequest.current) return;
      setSprintId(value);
      setSprintKeys(result.items.map((issue) => issue.key));
    } catch (reason) {
      if (request === sprintRequest.current) setSprintScopeError(errorText(reason));
    } finally {
      if (request === sprintRequest.current) setSprintLoading(false);
    }
  }
  function updateBudget(projects: Record<string, number>, issues: Record<string, number>) {
    setBudgets({ projects, issues });
  }

  const periodControls = <>
    <section className="workspace-card report-filters">
      <label className="report-filter-date">{tr('report:from')}<input type="date" value={start} max={end} onChange={(event) => setStart(event.target.value)} /></label>
      <label className="report-filter-date">{tr('report:to')}<input type="date" value={end} min={start} max={dateToday} onChange={(event) => setEnd(event.target.value)} /></label>
      <CatalogTicketInput issues={ticketCandidates} type="search" labelText={tr('report:issueFilter')} value={filter} onChange={setFilter} />
      {user && <form className="report-sprint-filter" onSubmit={(event) => { event.preventDefault(); void loadSprint(); }}><label>{tr('report:personalSprintId')}<input inputMode="numeric" pattern="[0-9]*" value={sprintInput} onChange={(event) => setSprintInput(event.target.value)} placeholder="123" /></label><div className="report-sprint-actions"><button disabled={sprintLoading || (!!sprintInput && !/^\d+$/.test(sprintInput))}>{sprintLoading ? tr('report:loading') : tr('report:applySprint')}</button>{(sprintId || sprintLoading) && <button type="button" onClick={resetSprint}>{tr('common:reset')}</button>}</div></form>}
      <div className="report-filter-actions">
        {view === 'time' && <button className="button button-secondary" onClick={() => exportCsv(logs)} disabled={!logs.length}><Download />{tr('csv:export')}</button>}
        <button className="icon" onClick={() => { setStart(dateToday.slice(0, 8) + '01'); setEnd(dateToday); }} title={tr('report:thisMonth')} aria-label={tr('report:thisMonth')}><RefreshCw /></button>
      </div>
    </section>
    <p className="report-scope muted">{tr(user ? 'report:personalScope' : 'report:offlineScope')}</p>
    {sprintId && sprintKeys && <p className="report-sprint-active">{tr('report:sprintApplied')} {sprintId} · {sprintKeys.length} {tr('report:sprintScopeIssues')}</p>}
    {sprintScopeError && <div className="warning" role="alert">{sprintScopeError}</div>}
    {error && <div className="warning" role="alert">{error} <button type="button" onClick={() => setReload((count) => count + 1)}>{tr('common:retry')}</button></div>}
    {!validPeriod && view === 'time' && <p className="report-scope muted" role="status">{tr('report:reviewChoosePeriod')}</p>}
    {loading && !ready && <p className="report-scope muted" role="status">{tr('report:loading')}</p>}
  </>;

  // Hidden rather than removed while another period loads, so table filters and open settings are kept.
  const timePanel = loaded && <div className="report-tab-panel" hidden={!ready}>
    <section className="report-metrics">
      <article className="workspace-card"><small>{tr('report:loggedTime')}</small><strong>{fmt(totalSeconds)}</strong></article>
      <article className="workspace-card"><small>{tr('report:worklogs')}</small><strong>{logs.filter((entry) => entry.synced).length}</strong></article>
      <article className="workspace-card"><small>{tr('report:tickets')}</small><strong>{byTicket.length}</strong></article>
      <article className="workspace-card"><small>{tr('report:drafts')}</small><strong>{draftCount}</strong></article>
    </section>
    <div className="report-chart-grid">
    <section className="workspace-card report-section">
      <h2>{tr('report:daily')}</h2>
      <div className="report-bars">{[...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, seconds]) => { const target = (targets.dailyHours[new Date(local(date)).getDay()] || 0) * 3600; return <div className="report-bar-row" key={date}><span>{date}</span><div><i style={{ width: `${target ? Math.min(100, seconds / target * 100) : 100}%` }} /></div><strong>{fmt(seconds)}</strong></div>; })}</div>
      <small>{tr('report:dailyTarget')} · {targets.weeklyHours}h {tr('report:weeklyTarget')}</small>
    </section>
    <section className="workspace-card report-section">
      <h2>{tr('report:weeklyTrend')}</h2>
      <div className="report-bars">{weeklyTrend.map((week) => <div className="report-bar-row" key={week.weekStart}><span>{week.weekStart}</span><div><i style={{ width: `${targets.weeklyHours ? Math.min(100, week.seconds / (targets.weeklyHours * 3600) * 100) : 0}%` }} /></div><strong>{fmt(week.seconds)}</strong></div>)}</div>
    </section>
    </div>
    <div className="report-table-grid">
    <section className="workspace-card report-section">
      <h2>{tr('report:byTicket')}</h2>
      <div className="report-table-scroll"><table><thead><tr><th>{tr('ticket:issues')}</th><th>{tr('report:personalPeriodTime')}</th><th>{tr('report:jiraIssueEstimate')}</th><th>{tr('report:jiraIssueSpent')}</th><th>{tr('report:jiraIssueProgress')}</th></tr></thead><tbody>{byTicket.map((ticket) => <tr key={ticket.key}><td><strong>{ticket.key}</strong><br />{ticket.title}</td><td>{fmt(ticket.seconds)}</td><td>{ticket.estimate ? fmt(ticket.estimate) : '-'}</td><td>{ticket.spent ? fmt(ticket.spent) : '-'}</td><td>{ticket.estimate ? `${Math.round(ticket.spent / ticket.estimate * 100)}%` : '-'}</td></tr>)}</tbody></table></div>
    </section>
    <ReportEntriesTable logs={detailLogs} columns={columns} loading={loading} failed={reportFailed}
      openIssue={openIssue} exportFiltered={(entries) => exportCsv(entries, true)} />
    </div>
    <ReportBreakdownPanel logs={logs} issues={reportIssues} locale={language} />
    <ReportInsights logs={logs} issues={reportIssues} periodStart={start} periodEnd={end} previousLogs={scopedPrevious} budgets={budgets} />
    <section className="workspace-card report-section report-weekly-summary">
      <div className="report-weekly-heading"><div><h2>{tr('report:weeklySummary')}</h2><p>{tr('report:summaryScope')}</p></div><button className="button button-secondary" onClick={() => void copySummary()} disabled={!summary}><Download />{tr('report:copySummary')}</button></div>
      {weekSummaries.length ? <div className="report-weekly-list">{weekSummaries.map((week) => <article className="report-weekly-card" key={week.weekStart}>
        <header className="report-weekly-card-head"><div><h3>{tr('report:weekOf')} {summaryDate(week.weekStart)}</h3><small>{summaryRange(week.rangeStart, week.rangeEnd)}</small></div><strong>{fmt(week.seconds)}</strong></header>
        <p className="report-weekly-meta">{week.entryCount} {tr(week.entryCount === 1 ? 'report:summaryEntry' : 'report:summaryEntries')} · {week.issues.length} {tr(week.issues.length === 1 ? 'report:summaryIssue' : 'report:summaryIssues')}</p>
        <ul className="report-weekly-issues">{week.issues.map((issue) => <li key={issue.key}><div className="report-weekly-issue-main"><div><strong>{issue.key}</strong><span>{issue.title}</span></div><b>{fmt(issue.seconds)}</b></div>{issue.notes.length > 0 && <p><span>{tr('report:summaryNotes')}:</span> {issue.notes.join('; ')}</p>}</li>)}</ul>
      </article>)}</div> : <p className="muted report-weekly-empty">{tr('report:noSummary')}</p>}
    </section>
    <details className="report-more-tools">
      <summary>{tr('report:reportSettings')}</summary>
      <div className="report-secondary-grid">
        <ReportFeatures filters={{ start, end, issue: filter, sprint: sprintId }} columns={columns} onApplyPreset={applyPreset} onChangeColumns={setColumns} onTargetsChange={setTargets} locale={language} />
        <section className="workspace-card report-section report-budget-settings">
          <h2>{tr('insights:budgets')}</h2>
          <label>{tr('report:projectBudget')}<textarea value={projectBudgetText} placeholder="PROJECT=40" onChange={(event) => { setProjectBudgetText(event.target.value); updateBudget(budgetValues(event.target.value), budgetValues(issueBudgetText)); }} /></label>
          <label>{tr('report:issueBudget')}<textarea value={issueBudgetText} placeholder="ABC-123=8" onChange={(event) => { setIssueBudgetText(event.target.value); updateBudget(budgetValues(projectBudgetText), budgetValues(event.target.value)); }} /></label>
          <small>{tr('report:budgetFormat')}</small>
        </section>
      </div>
    </details>
  </div>;

  const reviewPanel = <>
    <ReportReview logs={detailLogs} daily={wholeDays} start={start} end={end} today={dateToday}
      targets={targets} loading={loading} failed={reportFailed} openIssue={openIssue} openDay={openDay} />
    <JiraWorklogReconciliation user={user} start={start} end={end} />
    <TimesheetReview user={user} start={start} end={end} logs={logs} />
    {user && <section className="workspace-card report-section"><h2>{tr('worklogPolicy:auditTitle')}</h2>{audit.slice(0, 20).map((entry) => <div className="audit-row" key={`${entry.occurredAt}-${entry.id}`}><strong>{entry.issue}</strong><span>{tr(`worklogPolicy:${entry.action}`)}</span><small>{new Date(entry.occurredAt).toLocaleString(document.documentElement.lang)}</small></div>)}{!audit.length && <p className="muted">{tr('worklogPolicy:noAudit')}</p>}</section>}
    <details className="report-more-tools">
      <summary>{tr('report:worklogTools')}</summary>
      <div className="report-secondary-grid">
    <section className="workspace-card report-section">
      <h2>{tr('report:activitySuggestions')}</h2>
      <p className="muted">{tr('report:activitySuggestionHint')}</p>
      <div className="report-suggestions">{recentIssues.filter((issue) => issue.updated && Date.now() - Date.parse(issue.updated) <= 14 * 86400000).sort((a, b) => Date.parse(b.updated || '') - Date.parse(a.updated || '')).slice(0, 6).map((issue) => <article key={issue.key}><div><strong>{issue.key} · {issue.title}</strong><small>{issue.status} · {new Date(issue.updated!).toLocaleDateString(document.documentElement.lang)}</small></div><button onClick={() => createDraft(issue)}>{tr('report:createDraft')}</button></article>)}</div>
      {!recentIssues.some((issue) => issue.updated && Date.now() - Date.parse(issue.updated) <= 14 * 86400000) && <p className="muted">{tr('report:noRecentIssues')}</p>}
    </section>
    <CalendarDraftImport issues={[...new Map([...recentIssues, ...data.issues].map((issue) => [issue.key, issue])).values()]} createDraft={(issue, eventStart, seconds, note) => createDraft(issue, eventStart, seconds, note)} />
    <WorklogReminders missingWorklog={todayMissing} unsubmittedDrafts={draftCount} />
    <WorklogPolicySettings />
      </div>
    </details>
  </>;

  return <div className="report-page">
    <ReportTabs<ReportView> label={tr('report:reportViews')} active={view}
      onChange={(next) => { setView(next); if (next === 'jira') setJiraVisited(true); }}
      controls={view !== 'jira' ? periodControls : undefined} tabs={[
        { id: 'time', label: tr('report:timeView'), content: timePanel },
        { id: 'review', label: tr('report:reviewView'), content: reviewPanel },
        { id: 'jira', label: tr('report:jiraProgress'), content: jiraVisited && <ReportJiraProgress
          user={user} suggestedIssues={recentIssues} openIssue={openIssue} openCapacityComparison={openCapacityComparison} /> },
      ]}
    />
  </div>;
}
