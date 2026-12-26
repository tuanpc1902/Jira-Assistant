import { useMemo, useState, type FormEvent } from 'react';
import { CalendarCheck2, Check, ClipboardList, Download, Plus, Save, Users, X } from 'lucide-react';
import { capturePlanSnapshot, meetingMarkdown, meetingStorageKey, readCapacityPlan, readMeetingData, shiftDate, summarizeMeeting, type AgendaItem, type MeetingAction, type PlanSnapshot, type Standup } from '../shared/meeting';
import { validPlan, type Allocation } from '../shared/capacity';
import { api, day, errorText, fmt, monday, type Issue, type Log, type User } from './model';
import { tr } from './i18n';
import { FilterSelect } from './FilterSelect';
import './meeting.css';

type Props = { user: User | null; issues: Issue[]; logs: Log[]; openIssue: (key: string) => void };
const t = (key: string) => tr('meeting:' + key);
const uid = () => crypto.randomUUID();

export function MeetingHub({ user, issues, logs, openIssue }: Props) {
  const [data, setData] = useState(() => readMeetingData(localStorage.getItem(meetingStorageKey(user))));
  const [period, setPeriod] = useState<'day' | 'week'>('week');
  const [selectedDate, setSelectedDate] = useState(day(Date.now()));
  const [section, setSection] = useState<'review' | 'standup' | 'actions' | 'plan'>('review');
  const [reportLogs, setReportLogs] = useState<Log[] | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState('');
  const [storageRevision, setStorageRevision] = useState(0);
  const [baselineId, setBaselineId] = useState('');
  const [confirmPlan, setConfirmPlan] = useState(false);
  const [standupForm, setStandupForm] = useState({ person: user?.name || '', yesterday: '', today: '', blockers: '' });
  const [actionForm, setActionForm] = useState({ title: '', owner: '', due: '', issue: '', planDate: day(Date.now()), hours: '' });
  const [agendaForm, setAgendaForm] = useState({ title: '', issue: '', owner: '', minutes: '10' });
  const [searchDate, setSearchDate] = useState('');

  const start = period === 'week' ? monday(selectedDate) : selectedDate;
  const end = shiftDate(start, period === 'week' ? 7 : 1);
  const meetingId = `${period}:${start}`;
  const planWeek = monday(selectedDate);
  const selectedLogs = reportLogs ?? logs;
  const summary = useMemo(() => summarizeMeeting(issues, selectedLogs, start, end), [issues, selectedLogs, start, end]);
  const standups = data.standups.filter((entry) => entry.date === selectedDate);
  const agendaItems = data.agenda.filter((item) => item.meeting === meetingId);
  const openActions = data.actions.filter((item) => !item.done);
  const unplannedActions = openActions.filter((item) => !item.planned);
  const filteredActions = data.actions.filter((item) => !searchDate || item.due === searchDate || item.planDate === searchDate);
  const plan = useMemo(() => {
    void storageRevision;
    return readCapacityPlan(user);
  }, [user, storageRevision]);
  const snapshots = data.snapshots.filter((snapshot) => snapshot.week === planWeek).sort((a, b) => b.capturedAt - a.capturedAt);
  const baseline = snapshots.find((snapshot) => snapshot.id === baselineId) || snapshots[0];
  const currentSnapshot = plan ? capturePlanSnapshot(plan, planWeek) : null;
  const ownerMatch = (owner: string) => {
    if (!plan) return undefined;
    const byId = plan.members.find((member) => member.id === owner);
    if (byId) return byId;
    const byName = plan.members.filter((member) => member.name === owner);
    return byName.length === 1 ? byName[0] : undefined;
  };
  const readyToApply = unplannedActions.filter((item) => item.issue && item.planDate >= planWeek && item.planDate < shiftDate(planWeek, 7) && item.plannedMinutes > 0 && ownerMatch(item.owner));
  const skippedActions = unplannedActions.length - readyToApply.length;

  function persist(next: typeof data) {
    try {
      localStorage.setItem(meetingStorageKey(user), JSON.stringify(next));
      setData(next);
      setError('');
    } catch {
      setError(t('storageError'));
    }
  }
  async function refreshReport() {
    if (!user) {
      setReportLogs(logs);
      return;
    }
    setLoadingReport(true);
    setError('');
    try {
      const from = new Date(`${start}T00:00:00`).getTime();
      const until = new Date(`${end}T00:00:00`).getTime();
      const result = await api<{ logs: Log[] }>('report', { scope: user.scope, start: from, end: until });
      setReportLogs(result.logs);
    } catch (cause) {
      setError(cause instanceof Error ? errorText(cause) : t('reportError'));
    } finally {
      setLoadingReport(false);
    }
  }
  function addAgenda(issue?: Issue) {
    const title = issue?.title || agendaForm.title.trim();
    if (!title) return;
    const issueKey = issue?.key || agendaForm.issue.trim().toUpperCase();
    if (issueKey && !/^[A-Z][A-Z0-9_]*-\d+$/.test(issueKey)) { setError(t('invalidIssue')); return; }
    const item: AgendaItem = { id: uid(), meeting: meetingId, title, issue: issueKey, owner: agendaForm.owner.trim(), minutes: Math.max(5, Math.min(240, Number(agendaForm.minutes) || 10)), done: false };
    persist({ ...data, agenda: [...data.agenda, item] });
    setAgendaForm({ title: '', issue: '', owner: '', minutes: '10' });
  }
  function addAction(event: FormEvent) {
    event.preventDefault();
    if (!actionForm.title.trim()) return;
    const issueKey = actionForm.issue.trim().toUpperCase();
    if (issueKey && !/^[A-Z][A-Z0-9_]*-\d+$/.test(issueKey)) { setError(t('invalidIssue')); return; }
    const item: MeetingAction = { id: uid(), title: actionForm.title.trim(), owner: actionForm.owner.trim(), due: actionForm.due, issue: issueKey, planDate: actionForm.planDate, plannedMinutes: Math.max(0, Math.round((Number(actionForm.hours) || 0) * 60)), done: false, createdAt: Date.now() };
    persist({ ...data, actions: [item, ...data.actions] });
    setActionForm({ ...actionForm, title: '', issue: '', hours: '' });
  }
  function addStandup(event: FormEvent) {
    event.preventDefault();
    if (!standupForm.person.trim() || ![standupForm.yesterday, standupForm.today, standupForm.blockers].some((value) => value.trim())) return;
    const item: Standup = { id: uid(), date: selectedDate, ...standupForm };
    persist({ ...data, standups: [...data.standups.filter((row) => row.date !== selectedDate || row.person !== item.person), item] });
    setStandupForm({ ...standupForm, yesterday: '', today: '', blockers: '' });
  }
  function captureSnapshot() {
    if (!plan || !currentSnapshot) return;
    const snapshot: PlanSnapshot = { ...currentSnapshot, id: uid(), capturedAt: Date.now() };
    const next = { ...data, snapshots: [...data.snapshots, snapshot].slice(-100) };
    persist(next);
    setBaselineId(snapshot.id);
  }
  function applyActionsToPlan() {
    const latestPlan = readCapacityPlan(user);
    if (!latestPlan || !validPlan(latestPlan)) {
      setError(t('planUnavailable'));
      setConfirmPlan(false);
      return;
    }
    const chosen = readyToApply.flatMap((item) => {
      const byId = latestPlan.members.find((member) => member.id === item.owner);
      const byName = latestPlan.members.filter((member) => member.name === item.owner);
      const member = byId || (byName.length === 1 ? byName[0] : undefined);
      const weekStart = monday(item.planDate);
      return member && weekStart === planWeek
        ? [{ actionId: item.id, allocation: { id: uid(), issue: item.issue, member: member.id, date: item.planDate, minutes: item.plannedMinutes, note: `${t('fromMeeting')}: ${item.title}` } }]
        : [];
    });
    const added = chosen.map((item) => item.allocation);
    if (!added.length) {
      setError(t('planChanged'));
      setConfirmPlan(false);
      return;
    }
    const keys = [...new Set(added.map((allocation) => allocation.issue))];
    const nextPlan = { ...latestPlan, revision: uid(), allocations: [...latestPlan.allocations, ...added], dirty: [...new Set([...latestPlan.dirty, ...keys])] };
    try {
      localStorage.setItem(`ja-capacity-v1:${user?.site || 'offline'}:${user?.id || 'local'}`, JSON.stringify(nextPlan));
      const appliedIds = new Set(chosen.map((item) => item.actionId));
      persist({ ...data, actions: data.actions.map((item) => appliedIds.has(item.id) ? { ...item, planned: true } : item) });
      setStorageRevision((value) => value + 1);
      setConfirmPlan(false);
      setError('');
    } catch {
      setError(t('storageError'));
    }
  }
  function exportMinutes() {
    const markdown = meetingMarkdown(data, summary, { key: meetingId, start, end, title: period === 'week' ? t('weeklyTitle') : t('dailyTitle') }, {
      summary: t('summary'), completed: t('completed'), active: t('activeIssues'), attention: t('attention'), worklog: t('actualWork'), blockers: t('blockers'), standup: t('standup'), yesterday: t('yesterday'), today: t('todayWork'), blockersLabel: t('blockersLabel'), noBlockers: t('noBlockers'), noStandup: t('noStandup'), agenda: t('agenda'), minutes: t('minutes'), decisions: t('decisions'), noDecisions: t('noDecisions'), actions: t('actions'), due: t('due'), noActions: t('noActions'), disclaimer: t('disclaimer'), blocked: t('blocked'), overdue: t('overdue'), stale: t('stale'), unassigned: t('unassigned'),
    });
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `meeting-${start}.md`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function addIssueToAgenda(issue: Issue) { addAgenda(issue); }

  return <section className="meeting-hub">
    <header className="meeting-heading workspace-card">
      <div><span className="meeting-eyebrow"><CalendarCheck2 size={16} /> {t('eyebrow')}</span><h1>{t('title')}</h1><p>{t('subtitle')}</p></div>
      <div className="meeting-heading-actions">
        <button type="button" onClick={() => void refreshReport()} disabled={loadingReport}><Users size={16} />{loadingReport ? t('loading') : t('refreshJira')}</button>
        <button type="button" className="button-primary" onClick={exportMinutes}><Download size={16} />{t('export')}</button>
      </div>
    </header>
    {error && <div className="warning" role="alert">{error}</div>}
    <div className="meeting-period workspace-card">
      <div className="meeting-segment" role="group" aria-label={t('period')}>
        <button type="button" aria-pressed={period === 'day'} onClick={() => setPeriod('day')}>{t('daily')}</button>
        <button type="button" aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>{t('weekly')}</button>
      </div>
      <label>{t('date')}<input type="date" value={selectedDate} onChange={(event) => { setSelectedDate(event.target.value); setReportLogs(null); }} /></label>
      <span className="meeting-range">{start} — {shiftDate(end, -1)}</span>
      <small>{user ? t('jiraScope') : t('localScope')}</small>
    </div>
    <nav className="meeting-tabs" aria-label={t('sections')}>
      {(['review', 'standup', 'actions', 'plan'] as const).map((value) => <button key={value} type="button" className={section === value ? 'active' : ''} aria-current={section === value ? 'page' : undefined} onClick={() => setSection(value)}>{t(value)}</button>)}
    </nav>

    {section === 'review' && <>
      <div className="meeting-metrics">
        <article className="workspace-card"><small>{t('completed')}</small><strong>{summary.done.length}</strong><span>{t('inPeriod')}</span></article>
        <article className="workspace-card"><small>{t('activeIssues')}</small><strong>{summary.active.length}</strong><span>{t('currentBacklog')}</span></article>
        <article className="workspace-card"><small>{t('attention')}</small><strong>{summary.blockers.length}</strong><span>{t('blockerSubtitle')}</span></article>
        <article className="workspace-card"><small>{t('actualWork')}</small><strong>{(summary.loggedSeconds / 3600).toFixed(1)}h</strong><span>{t('worklogOnly')}</span></article>
      </div>
      <div className="meeting-columns">
        <section className="workspace-card meeting-panel"><div className="meeting-panel-title"><div><h2>{t('blockers')}</h2><p>{t('blockerRules')}</p></div><b>{summary.blockers.length}</b></div>
          {summary.blockers.length ? <div className="meeting-issue-list">{summary.blockers.map(({ issue, reasons }) => <article key={issue.key}><div className="meeting-issue-main"><button type="button" className="meeting-issue-key" onClick={() => openIssue(issue.key)}>{issue.key}</button><strong>{issue.title}</strong><small>{issue.status} · {reasons.map((reason) => t(reason)).join(' · ')}</small></div><button type="button" onClick={() => addIssueToAgenda(issue)}><Plus size={15}/>{t('addAgenda')}</button></article>)}</div> : <p className="meeting-empty">{t('noBlockers')}</p>}
        </section>
        <section className="workspace-card meeting-panel"><div className="meeting-panel-title"><div><h2>{t('completedWork')}</h2><p>{t('completedWorkHint')}</p></div><b>{summary.done.length}</b></div>
          {summary.done.length ? <div className="meeting-issue-list">{summary.done.slice(0, 12).map((issue) => <article key={issue.key}><div className="meeting-issue-main"><button type="button" className="meeting-issue-key" onClick={() => openIssue(issue.key)}>{issue.key}</button><strong>{issue.title}</strong><small>{issue.assigneeInfo?.name || t('unknownOwner')} · {issue.updated?.slice(0, 10)}</small></div><button type="button" onClick={() => addIssueToAgenda(issue)}><Plus size={15}/>{t('addAgenda')}</button></article>)}</div> : <p className="meeting-empty">{t('noCompleted')}</p>}
        </section>
      </div>
      <section className="workspace-card meeting-panel"><div className="meeting-panel-title"><div><h2>{t('agenda')}</h2><p>{t('agendaHint')}</p></div><b>{agendaItems.filter((item) => !item.done).length} · {agendaItems.filter((item) => !item.done).reduce((sum, item) => sum + item.minutes, 0)} {t('minutes')}</b></div>
        <form className="meeting-inline-form" onSubmit={(event) => { event.preventDefault(); addAgenda(); }}><label>{t('agendaTopic')}<input value={agendaForm.title} onChange={(event) => setAgendaForm({ ...agendaForm, title: event.target.value })} maxLength={300} /></label><label>{t('issueKey')}<FilterSelect ariaLabel={t('issueKey')} options={issues.map((issue) => ({ value: issue.key, label: issue.title }))} value={agendaForm.issue} onChange={(issue) => setAgendaForm({ ...agendaForm, issue })} placeholder="PROJ-123" /></label><label>{t('owner')}<FilterSelect ariaLabel={t('owner')} options={plan?.members.map((member) => ({ value: member.name, label: member.id })) || []} value={agendaForm.owner} maxLength={120} onChange={(owner) => setAgendaForm({ ...agendaForm, owner })} /></label><label>{t('minutes')}<input type="number" min="5" max="240" step="5" value={agendaForm.minutes} onChange={(event) => setAgendaForm({ ...agendaForm, minutes: event.target.value })} /></label><button className="button-primary" type="submit"><Plus size={15}/>{t('add')}</button></form>
        <div className="meeting-check-list">{agendaItems.map((item) => <article key={item.id} className={item.done ? 'is-done' : ''}><input type="checkbox" aria-label={`${t('agenda')}: ${item.title}`} checked={item.done} onChange={(event) => persist({ ...data, agenda: data.agenda.map((row) => row.id === item.id ? { ...row, done: event.target.checked } : row) })} /><div className="meeting-agenda-copy"><div>{item.issue && <button type="button" className="meeting-issue-key" onClick={() => openIssue(item.issue)}>{item.issue}</button>}<strong>{item.title}</strong></div><small>{item.minutes} {t('minutes')}{item.owner ? ` · ${item.owner}` : ''}</small></div><button type="button" aria-label={t('remove')} onClick={() => persist({ ...data, agenda: data.agenda.filter((row) => row.id !== item.id) })}><X size={16}/></button></article>)}{!agendaItems.length && <p className="meeting-empty">{t('emptyAgenda')}</p>}</div>
      </section>
    </>}

    {section === 'standup' && <div className="meeting-columns meeting-standup-layout">
      <section className="workspace-card meeting-panel"><div className="meeting-panel-title"><div><h2>{t('standup')}</h2><p>{t('standupHint')}</p></div><b>{standups.length}</b></div>
        <form className="meeting-form" onSubmit={addStandup}><label>{t('person')}<input value={standupForm.person} onChange={(event) => setStandupForm({ ...standupForm, person: event.target.value })} maxLength={120} required /></label><label>{t('yesterday')}<textarea value={standupForm.yesterday} onChange={(event) => setStandupForm({ ...standupForm, yesterday: event.target.value })} rows={3} maxLength={2000} /></label><label>{t('todayWork')}<textarea value={standupForm.today} onChange={(event) => setStandupForm({ ...standupForm, today: event.target.value })} rows={3} maxLength={2000} /></label><label>{t('blockersLabel')}<textarea value={standupForm.blockers} onChange={(event) => setStandupForm({ ...standupForm, blockers: event.target.value })} rows={3} maxLength={2000} /></label><button className="button-primary" type="submit"><Save size={15}/>{t('saveStandup')}</button></form>
      </section>
      <section className="workspace-card meeting-panel"><div className="meeting-panel-title"><div><h2>{t('dailyUpdates')}</h2><p>{selectedDate}</p></div></div>
        <div className="meeting-standup-list">{standups.map((entry) => <article key={entry.id}><div className="meeting-panel-title"><strong>{entry.person}</strong><button type="button" onClick={() => persist({ ...data, standups: data.standups.filter((row) => row.id !== entry.id) })} aria-label={t('remove')}><X size={16}/></button></div><dl><dt>{t('yesterday')}</dt><dd>{entry.yesterday || '—'}</dd><dt>{t('todayWork')}</dt><dd>{entry.today || '—'}</dd><dt>{t('blockersLabel')}</dt><dd>{entry.blockers || '—'}</dd></dl></article>)}{!standups.length && <p className="meeting-empty">{t('noStandup')}</p>}</div>
      </section>
      <section className="workspace-card meeting-panel meeting-decisions"><div className="meeting-panel-title"><div><h2>{t('decisions')}</h2><p>{t('decisionsHint')}</p></div><ClipboardList size={18}/></div><label>{t('decisionNotes')}<textarea value={data.decisions[meetingId] || ''} onChange={(event) => persist({ ...data, decisions: { ...data.decisions, [meetingId]: event.target.value } })} rows={7} maxLength={10000} /></label></section>
    </div>}

    {section === 'actions' && <>
      <section className="workspace-card meeting-panel"><div className="meeting-panel-title"><div><h2>{t('actionTracker')}</h2><p>{t('actionHint')}</p></div><b>{openActions.length} {t('openActions')}</b></div>
        <form className="meeting-inline-form meeting-action-form" onSubmit={addAction}><label>{t('actionTitle')}<input value={actionForm.title} onChange={(event) => setActionForm({ ...actionForm, title: event.target.value })} maxLength={500} required /></label><label>{t('owner')}<FilterSelect ariaLabel={t('owner')} options={plan?.members.map((member) => ({ value: member.name, label: member.id })) || []} value={actionForm.owner} maxLength={120} onChange={(owner) => setActionForm({ ...actionForm, owner })} /></label><label>{t('due')}<input type="date" value={actionForm.due} onChange={(event) => setActionForm({ ...actionForm, due: event.target.value })} /></label><label>{t('issueKey')}<FilterSelect ariaLabel={t('issueKey')} options={issues.map((issue) => ({ value: issue.key, label: issue.title }))} value={actionForm.issue} onChange={(issue) => setActionForm({ ...actionForm, issue })} placeholder="PROJ-123" /></label><label>{t('planDate')}<input type="date" value={actionForm.planDate} onChange={(event) => setActionForm({ ...actionForm, planDate: event.target.value })} /></label><label>{t('plannedHours')}<input type="number" min="0" max="24" step="0.25" value={actionForm.hours} onChange={(event) => setActionForm({ ...actionForm, hours: event.target.value })} /></label><button className="button-primary" type="submit"><Plus size={15}/>{t('addAction')}</button></form>
        <div className="meeting-action-toolbar"><label>{t('filterDate')}<input type="date" value={searchDate} onChange={(event) => setSearchDate(event.target.value)} /></label><button type="button" onClick={() => setSearchDate('')}>{t('clearFilter')}</button></div>
        <div className="meeting-check-list">{filteredActions.map((item) => <article key={item.id} className={item.done ? 'is-done' : ''}><label><input type="checkbox" checked={item.done} onChange={(event) => persist({ ...data, actions: data.actions.map((row) => row.id === item.id ? { ...row, done: event.target.checked } : row) })} /><span><strong>{item.title}</strong><small>{item.owner || t('unassigned')} · {item.due ? `${t('due')} ${item.due}` : t('noDue')}{item.plannedMinutes ? ` · ${fmt(item.plannedMinutes * 60)} ${t('planned')}` : ''}{item.planned ? ` · ${t('addedToCapacity')}` : ''}</small></span></label><div className="meeting-action-meta">{item.issue && <button type="button" className="meeting-issue-key" onClick={() => openIssue(item.issue)}>{item.issue}</button>}<button type="button" aria-label={t('remove')} onClick={() => persist({ ...data, actions: data.actions.filter((row) => row.id !== item.id) })}><X size={16}/></button></div></article>)}{!filteredActions.length && <p className="meeting-empty">{t('noActions')}</p>}</div>
      </section>
      <section className="workspace-card meeting-panel"><div className="meeting-panel-title"><div><h2>{t('applyToCapacity')}</h2><p>{t('applyHint')}</p></div><b>{readyToApply.length}</b></div>
        <div className="meeting-plan-review"><span>{t('willBeAdded')}: <strong>{readyToApply.length}</strong></span><span>{t('notEligible')}: <strong>{skippedActions}</strong></span><span>{t('noJiraWrite')}</span></div>
        {confirmPlan ? <div className="meeting-confirm"><p>{t('confirmApply').replace('{count}', String(readyToApply.length))}</p><ul>{readyToApply.map((item) => <li key={item.id}>{item.planDate} · {item.issue} · {item.owner} · {fmt(item.plannedMinutes * 60)} · {item.title}</li>)}</ul><button className="button-primary" type="button" onClick={applyActionsToPlan}><Check size={15}/>{t('confirm')}</button><button type="button" onClick={() => setConfirmPlan(false)}><X size={15}/>{t('cancel')}</button></div> : <button type="button" className="button-primary" disabled={!readyToApply.length || !plan} onClick={() => setConfirmPlan(true)}><CalendarCheck2 size={16}/>{t('previewApply')}</button>}
      </section>
    </>}

    {section === 'plan' && <>
      <section className="workspace-card meeting-panel"><div className="meeting-panel-title"><div><h2>{t('meetingLoad')}</h2><p>{t('meetingLoadHint')}</p></div><b>{plan?.members.length || 0}</b></div>
        {!plan ? <p className="meeting-empty">{t('planUnavailable')}</p> : <div className="meeting-capacity-list">{plan.members.map((member) => {
          const capacity = [...Array(7)].reduce((sum, _, index) => { const date = shiftDate(planWeek, index); return sum + (member.exceptions[date]?.minutes ?? member.week[new Date(`${date}T12:00:00Z`).getUTCDay()] ?? 0); }, 0);
          const planned = plan.allocations.filter((allocation) => allocation.member === member.id && allocation.date >= planWeek && allocation.date < shiftDate(planWeek, 7)).reduce((sum, allocation) => sum + allocation.minutes, 0);
          const meetingKey = `${planWeek}:${member.id}`;
          const hours = data.meetingHours[meetingKey] ?? 1;
          const after = capacity - planned - Math.round(hours * 60);
          return <article key={member.id}><strong>{member.name}</strong><span>{t('capacity')}: {fmt(capacity * 60)}</span><span>{t('planned')}: {fmt(planned * 60)}</span><label>{t('meetingHours')}<input type="number" min="0" max="40" step="0.25" value={hours} onChange={(event) => persist({ ...data, meetingHours: { ...data.meetingHours, [meetingKey]: Math.max(0, Math.min(40, Number(event.target.value) || 0)) } })} /></label><strong className={after < 0 ? 'is-over' : ''}>{t('remainingAfterMeeting')}: {fmt(after * 60)}</strong></article>;
        })}</div>}
        <small className="meeting-note">{t('meetingLoadDisclaimer')}</small>
      </section>
      <section className="workspace-card meeting-panel"><div className="meeting-panel-title"><div><h2>{t('snapshots')}</h2><p>{t('snapshotHint')}</p></div><b>{snapshots.length}</b></div>
        {!plan ? <p className="meeting-empty">{t('planUnavailable')}</p> : <div className="meeting-snapshot-controls"><button type="button" className="button-primary" onClick={captureSnapshot}><Save size={15}/>{t('captureSnapshot')}</button>{snapshots.length > 0 && <label>{t('compareWith')}<select value={baseline?.id || ''} onChange={(event) => setBaselineId(event.target.value)}>{snapshots.map((snapshot) => <option key={snapshot.id} value={snapshot.id}>{new Date(snapshot.capturedAt).toLocaleString()} · {snapshot.allocations.length} {t('allocations')}</option>)}</select></label>}</div>}
        {baseline && currentSnapshot && <div className="meeting-snapshot-list">{currentSnapshot.members.map((member) => { const before = baseline.members.find((value) => value.id === member.id); return <article key={member.id}><strong>{member.name}</strong><span>{t('planned')}: {fmt(member.planned * 60)}</span><span>{t('changeFromSnapshot')}: {fmt((member.planned - (before?.planned || 0)) * 60)}</span><span>{t('tickets')}: {currentSnapshot.allocations.filter((allocation) => allocation.member === member.id).length}</span></article>; })}<p>{t('snapshotBaseline').replace('{date}', new Date(baseline.capturedAt).toLocaleString())}</p></div>}
      </section>
    </>}
  </section>;
}
