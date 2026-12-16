import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, CircleAlert, Clock3, RefreshCw } from 'lucide-react';
import { tr } from './i18n';
import { add, api, day, errorText, fmt, local, type Issue, type Log, type User } from './model';
import './report-advanced.css';

export type SprintDetails = {
  id: number;
  name: string;
  state: string;
  startDate: string;
  endDate: string;
  completeDate: string;
  goal: string;
};

type TeamActual = { totals: Record<string, Record<string, number>>; names: Record<string, string> };

function workdaysBetween(start: string, exclusiveEnd: string) {
  let count = 0;
  for (let cursor = new Date(local(start)); cursor.getTime() < local(exclusiveEnd); cursor.setDate(cursor.getDate() + 1))
    if (cursor.getDay() !== 0 && cursor.getDay() !== 6) count++;
  return count;
}

function addWorkdays(start: string, count: number) {
  const cursor = new Date(local(start));
  let remaining = Math.max(0, count);
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + 1);
    if (cursor.getDay() !== 0 && cursor.getDay() !== 6) remaining--;
  }
  return day(cursor.getTime());
}

export function SprintHealthPanel({ user, sprintId, sprint, issues, sprintError }: {
  user: User | null;
  sprintId: string;
  sprint: SprintDetails | null;
  issues: Issue[];
  sprintError: string;
}) {
  const [actual, setActual] = useState<TeamActual | null>(null);
  const [actualLoading, setActualLoading] = useState(false);
  const [actualError, setActualError] = useState('');
  const today = day(Date.now());
  const observedThrough = sprint?.state === 'closed' && (sprint.completeDate || sprint.endDate)
    ? day(Date.parse(sprint.completeDate || sprint.endDate))
    : today;
  const observedEnd = add(observedThrough, 1);
  const recentStart = add(observedThrough, -6);
  const sprintStart = sprint?.startDate ? day(Date.parse(sprint.startDate)) : recentStart;
  const sampleStart = sprintStart > recentStart ? sprintStart : recentStart;

  useEffect(() => {
    let active = true;
    setActualLoading(false);
    setActual(null);
    setActualError('');
    if (!user || !sprintId || issues.length === 0 || issues.length > 100 || sampleStart > observedThrough) return;
    setActualLoading(true);
    api<TeamActual>('capacity', {
      scope: user.scope,
      action: 'actual',
      keys: issues.map((issue) => issue.key),
      start: local(sampleStart),
      end: local(observedEnd),
    })
      .then((result) => { if (active) setActual(result); })
      .catch((reason) => { if (active) setActualError(errorText(reason)); })
      .finally(() => { if (active) setActualLoading(false); });
    return () => { active = false; };
  }, [user?.scope, sprintId, sprint?.startDate, sprint?.endDate, sprint?.completeDate, sprint?.state, issues, sampleStart, observedThrough, observedEnd]);

  const completed = issues.filter((issue) => issue.category?.toLowerCase() === 'done').length;
  const openIssues = issues.filter((issue) => issue.category?.toLowerCase() !== 'done');
  const unestimated = openIssues.filter((issue) => issue.estimate == null && issue.remaining == null).length;
  const remainingSeconds = openIssues.reduce((sum, issue) => {
    const remaining = issue.remaining ?? (issue.estimate == null ? 0 : Math.max(0, issue.estimate - (issue.spent || 0)));
    return sum + Math.max(0, remaining);
  }, 0);
  const totalActual = Object.values(actual?.totals || {}).reduce((sum, issueTotals) =>
    sum + Object.values(issueTotals).reduce((issueSum, seconds) => issueSum + seconds, 0), 0);
  const sampleWorkdays = Math.max(1, workdaysBetween(sampleStart, observedEnd));
  const dailyPace = actual ? totalActual / sampleWorkdays : 0;
  const forecastWorkdays = sprint?.state !== 'active' ? null : unestimated > 0 ? null : remainingSeconds === 0 ? 0 : dailyPace > 0 ? Math.ceil(remainingSeconds / dailyPace) : null;
  const sprintEnd = sprint?.endDate ? day(Date.parse(sprint.endDate)) : '';
  const daysLeft = sprintEnd ? workdaysBetween(add(today, 1), add(sprintEnd, 1)) : null;
  const atRisk = !!sprintEnd && sprint?.state === 'active' && (sprintEnd < today && (remainingSeconds > 0 || unestimated > 0) ||
    (remainingSeconds > 0 && forecastWorkdays !== null && daysLeft !== null && forecastWorkdays > daysLeft));
  const projectedFinish = forecastWorkdays === null ? '' : addWorkdays(today, forecastWorkdays);
  const stateLabel = sprint?.state ? tr(`report:sprintState_${sprint.state}`) : '';
  const progress = issues.length ? Math.round(completed / issues.length * 100) : 0;

  return <section className="workspace-card report-section report-advanced-card sprint-health-panel">
    <div className="report-advanced-heading"><h2>{tr('report:sprintHealth')}</h2>{sprint && <span className={`report-sprint-state is-${sprint.state}`}>{stateLabel}</span>}</div>
    {!issues.length && <p className="muted">{tr('report:sprintNoIssues')}</p>}
    {sprint && <>
      <p className="report-sprint-name"><strong>{sprint.name}</strong>{sprint.goal && <span>{sprint.goal}</span>}</p>
      <div className="report-health-metrics">
        <article><small>{tr('report:sprintProgress')}</small><strong>{progress}%</strong><span>{completed} / {issues.length} {tr('report:sprintCompleted')}</span></article>
        <article><small>{tr('report:sprintRemaining')}</small><strong>{fmt(remainingSeconds)}</strong><span>{openIssues.length} {tr('report:sprintOpenIssues')}{unestimated ? ` · ${unestimated} ${tr('report:sprintUnestimated')}` : ''}</span></article>
        <article><small>{tr('report:sprintRecentActual')}</small><strong>{actualLoading ? '…' : actual ? fmt(totalActual) : '-'}</strong><span>{tr('report:sprintRecentWindow')}</span></article>
        <article><small>{tr('report:sprintForecast')}</small><strong>{forecastWorkdays === null ? '-' : `${forecastWorkdays} ${tr('report:workdays')}`}</strong><span>{projectedFinish ? `${tr('report:sprintProjectedFinish')}: ${projectedFinish}` : sprint?.state === 'active' ? tr('report:sprintForecastNeedsData') : tr('report:sprintForecastOnlyActive')}</span></article>
      </div>
      {sprintEnd && sprint.state === 'active' && (atRisk || forecastWorkdays !== null) && <p className={`report-health-status ${atRisk ? 'is-risk' : 'is-good'}`}>
        {atRisk ? <AlertTriangle aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
        {atRisk ? tr('report:sprintAtRisk') : tr('report:sprintOnTrack')} · {tr('report:sprintDaysLeft')}: {daysLeft}
      </p>}
      {!sprintEnd && <p className="muted report-advanced-note">{tr('report:sprintEndUnavailable')}</p>}
    </>}
    {sprintError && <p className="warning report-advanced-note"><CircleAlert aria-hidden="true" />{tr('report:sprintDatesUnavailable')} {sprintError}</p>}
    {issues.length > 100 && <p className="warning report-advanced-note"><CircleAlert aria-hidden="true" />{tr('report:sprintVelocityLimit')}</p>}
    {actualError && <p className="warning report-advanced-note">{tr('report:sprintActualUnavailable')} {actualError}</p>}
  </section>;
}

type ReconcileRecord = { id: string; key: string; start: number; seconds: number; updated: string };
type ReconcileSample = { kind: 'added' | 'removed' | 'modified'; key: string; start: number };
type ReconcileDelta = { added: number; removed: number; modified: number; samples: ReconcileSample[] };
type SavedSnapshot = { version: 1; checkedAt: number; records: ReconcileRecord[]; delta: ReconcileDelta | null };
const maxSnapshotRecords = 20000;

function reconcileKey(user: User | null, start: string, end: string) {
  return `ja-report-reconcile-v1:${encodeURIComponent(user?.site || 'offline')}:${encodeURIComponent(user?.id || 'local')}:${start}:${end}`;
}

function readSnapshot(key: string): SavedSnapshot | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    if (value?.version !== 1 || !Array.isArray(value.records) || value.records.length > maxSnapshotRecords) return null;
    if (value.records.some((record: any) => !record || typeof record.id !== 'string' || typeof record.key !== 'string' ||
      !Number.isSafeInteger(record.start) || !Number.isSafeInteger(record.seconds) || typeof record.updated !== 'string')) return null;
    if (value.delta !== null && (!value.delta || !['added', 'removed', 'modified'].every((name) => Number.isSafeInteger(value.delta[name]) && value.delta[name] >= 0) ||
      !Array.isArray(value.delta.samples) || value.delta.samples.some((sample: any) => !sample || !['added', 'removed', 'modified'].includes(sample.kind) || typeof sample.key !== 'string' || !Number.isSafeInteger(sample.start)))) return null;
    return value as SavedSnapshot;
  } catch { return null; }
}

function toSnapshot(logs: Log[]): ReconcileRecord[] {
  return logs.filter((entry) => entry.synced && entry.id).map((entry) => ({
    id: String(entry.id), key: String(entry.key), start: Number(entry.start), seconds: Number(entry.seconds), updated: String(entry.updated || ''),
  }));
}

function compareSnapshots(previous: ReconcileRecord[], current: ReconcileRecord[]): ReconcileDelta {
  const before = new Map(previous.map((record) => [`${record.key}:${record.id}`, record]));
  const after = new Map(current.map((record) => [`${record.key}:${record.id}`, record]));
  const samples: ReconcileSample[] = [];
  let added = 0, removed = 0, modified = 0;
  for (const [id, record] of after) {
    const old = before.get(id);
    if (!old) { added++; if (samples.length < 12) samples.push({ kind: 'added', key: record.key, start: record.start }); }
    else if (old.start !== record.start || old.seconds !== record.seconds || old.updated !== record.updated) {
      modified++; if (samples.length < 12) samples.push({ kind: 'modified', key: record.key, start: record.start });
    }
  }
  for (const [id, record] of before) if (!after.has(id)) {
    removed++; if (samples.length < 12) samples.push({ kind: 'removed', key: record.key, start: record.start });
  }
  return { added, removed, modified, samples };
}

export function JiraWorklogReconciliation({ user, start, end }: { user: User | null; start: string; end: string }) {
  const key = reconcileKey(user, start, end);
  const [stored, setStored] = useState<{ key: string; value: SavedSnapshot | null }>(() => ({ key, value: readSnapshot(key) }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saved = stored.key === key ? stored.value : null;
  useEffect(() => setStored({ key, value: readSnapshot(key) }), [key]);

  async function check() {
    if (!user || !start || !end || end < start) return;
    setBusy(true); setError('');
    try {
      const result = await api<{ logs: Log[] }>('report', { scope: user.scope, start: local(start), end: local(add(end, 1)) });
      const records = toSnapshot(result.logs);
      if (records.length > maxSnapshotRecords) throw new Error(tr('report:reconcileTooMany'));
      const delta = saved ? compareSnapshots(saved.records, records) : null;
      const value: SavedSnapshot = { version: 1, checkedAt: Date.now(), records, delta };
      localStorage.setItem(key, JSON.stringify(value));
      setStored({ key, value });
    } catch (reason) { setError(errorText(reason)); }
    finally { setBusy(false); }
  }

  return <section className="workspace-card report-section report-advanced-card reconcile-panel">
    <div className="report-advanced-heading"><h2>{tr('report:reconcileTitle')}</h2><Clock3 aria-hidden="true" /></div>
    <p className="muted">{tr('report:reconcileHint')}</p>
    <button type="button" className="button button-secondary" disabled={!user || busy || !start || !end || end < start} onClick={() => void check()}>
      <RefreshCw aria-hidden="true" />{busy ? tr('report:reconcileChecking') : tr('report:reconcileCheck')}
    </button>
    {!user && <p className="muted">{tr('report:connectRequired')}</p>}
    {saved && <div className="report-reconcile-result" role="status">
      {!saved.delta ? <p>{tr('report:reconcileBaseline')} · {saved.records.length} · {new Date(saved.checkedAt).toLocaleString(document.documentElement.lang)}</p> : <>
        <p>{saved.delta.added + saved.delta.removed + saved.delta.modified ? tr('report:reconcileChanges') : tr('report:reconcileNoChanges')} · {new Date(saved.checkedAt).toLocaleString(document.documentElement.lang)}</p>
        <div className="report-reconcile-counts"><span>{tr('report:reconcileAdded')}: {saved.delta.added}</span><span>{tr('report:reconcileRemoved')}: {saved.delta.removed}</span><span>{tr('report:reconcileModified')}: {saved.delta.modified}</span></div>
        {!!saved.delta.samples.length && <ul>{saved.delta.samples.map((sample, index) => <li key={`${sample.kind}-${sample.key}-${index}`}><strong>{sample.key}</strong> · {tr(`report:reconcile_${sample.kind}`)} · {new Date(sample.start).toLocaleDateString(document.documentElement.lang)}</li>)}</ul>}
      </>}
    </div>}
    {error && <p className="warning" role="alert">{error}</p>}
  </section>;
}

type AgingIssue = Issue & { attention: string[] };

export function IssueAgingBoard({ user, suggestedIssues, openIssue }: { user: User | null; suggestedIssues: Issue[]; openIssue: (key: string) => void }) {
  const [projects, setProjects] = useState('');
  const [staleDays, setStaleDays] = useState(14);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [more, setMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const suggestedProjects = useMemo(() => [...new Set(suggestedIssues.map((issue) => issue.key.split('-')[0]).filter((project) => /^[A-Z][A-Z0-9_]*$/.test(project)))].slice(0, 12), [suggestedIssues]);
  useEffect(() => { if (!projects && suggestedProjects.length) setProjects(suggestedProjects.join(', ')); }, [projects, suggestedProjects]);

  async function loadIssues() {
    if (!user) return;
    const keys = [...new Set(projects.toUpperCase().split(/[\s,;]+/).filter(Boolean))];
    if (!keys.length || keys.length > 12 || keys.some((project) => !/^[A-Z][A-Z0-9_]*$/.test(project))) {
      setError(tr('report:agingInvalidProjects')); return;
    }
    setBusy(true); setError('');
    try {
      const result = await api<{ items: Issue[]; more: boolean }>('issues', {
        scope: user.scope,
        jql: `project in (${keys.join(',')}) AND statusCategory != Done ORDER BY updated ASC`,
        all: false,
      });
      setIssues(result.items); setMore(result.more); setLoaded(true);
    } catch (reason) { setError(errorText(reason)); }
    finally { setBusy(false); }
  }

  const today = day(Date.now());
  const rows: AgingIssue[] = useMemo(() => {
    const cutoff = Date.now() - staleDays * 86400000;
    return issues.map((issue) => {
      const flags: string[] = [];
      if (issue.updated && Date.parse(issue.updated) < cutoff) flags.push('stale');
      if (issue.due && issue.due < today) flags.push('overdue');
      if (/\b(blocked|blocker|impediment|on hold|hold)\b/i.test(`${issue.status} ${(issue.labels || []).join(' ')}`)) flags.push('blocked');
      if (!issue.assigneeInfo?.id) flags.push('unassigned');
      return { ...issue, attention: flags };
    }).filter((issue) => issue.attention.length);
  }, [issues, staleDays, today]);
  const counts = useMemo(() => Object.fromEntries(['overdue', 'stale', 'blocked', 'unassigned'].map((flag) => [flag, rows.filter((issue) => issue.attention.includes(flag)).length])) as Record<string, number>, [rows]);

  return <section className="workspace-card report-section report-advanced-card issue-aging-panel">
    <div className="report-advanced-heading"><h2>{tr('report:agingTitle')}</h2><AlertTriangle aria-hidden="true" /></div>
    <p className="muted">{tr('report:agingHint')}</p>
    <form className="report-aging-controls" onSubmit={(event) => { event.preventDefault(); void loadIssues(); }}>
      <label>{tr('report:agingProjects')}<input value={projects} onChange={(event) => setProjects(event.target.value)} placeholder="PROJ, TEAM" /></label>
      <label>{tr('report:agingStaleAfter')}<select value={staleDays} onChange={(event) => setStaleDays(Number(event.target.value))}><option value={7}>7 {tr('report:days')}</option><option value={14}>14 {tr('report:days')}</option><option value={30}>30 {tr('report:days')}</option></select></label>
      <button type="submit" disabled={!user || busy}><RefreshCw aria-hidden="true" />{busy ? tr('report:loading') : tr('report:agingLoad')}</button>
    </form>
    {!user && <p className="muted">{tr('report:connectRequired')}</p>}
    {error && <p className="warning" role="alert">{error}</p>}
    {loaded && <>
      <div className="report-aging-counts">{(['overdue', 'stale', 'blocked', 'unassigned'] as const).map((flag) => <span key={flag} className={`is-${flag}`}>{tr(`report:aging_${flag}`)} <strong>{counts[flag]}</strong></span>)}</div>
      {!rows.length && <p className="muted">{tr('report:agingNone')}</p>}
      {!!rows.length && <div className="report-aging-table"><table><thead><tr><th>{tr('ticket:issues')}</th><th>{tr('ticket:status')}</th><th>{tr('report:agingAssignee')}</th><th>{tr('report:agingUpdated')}</th><th>{tr('report:agingAttention')}</th></tr></thead><tbody>
        {rows.map((issue) => <tr key={issue.key}><td><button type="button" className="plain" onClick={() => openIssue(issue.key)}>{issue.key} · {issue.title}</button></td><td>{issue.status || '-'}</td><td>{issue.assigneeInfo?.name || tr('report:agingUnassigned')}</td><td>{issue.updated ? new Date(issue.updated).toLocaleDateString(document.documentElement.lang) : '-'}</td><td>{issue.attention.map((flag) => <span className={`report-aging-badge is-${flag}`} key={flag}>{tr(`report:aging_${flag}`)}</span>)}</td></tr>)}
      </tbody></table></div>}
      {more && <p className="muted">{tr('report:agingMore')}</p>}
    </>}
  </section>;
}

export function ReportAdvanced({ user, start, end, suggestedIssues, openIssue }: {
  user: User | null;
  start: string;
  end: string;
  suggestedIssues: Issue[];
  openIssue: (key: string) => void;
}) {
  return <div className="report-advanced-grid">
    <JiraWorklogReconciliation user={user} start={start} end={end} />
    <IssueAgingBoard user={user} suggestedIssues={suggestedIssues} openIssue={openIssue} />
  </div>;
}
