import { useRef, useState } from 'react';
import { tr } from './i18n';
import { api, errorText, type Issue, type User } from './model';
import { IssueAgingBoard, SprintHealthPanel, type SprintDetails } from './ReportAdvanced';
import { ReportTabs } from './ReportTabs';

export function ReportJiraProgress({ user, suggestedIssues, openIssue, openCapacityComparison }: {
  user: User | null;
  suggestedIssues: Issue[];
  openIssue: (key: string) => void;
  openCapacityComparison: () => void;
}) {
  const [view, setView] = useState<'sprint' | 'aging'>('sprint');
  const [input, setInput] = useState('');
  const [result, setResult] = useState<{ id: string; issues: Issue[]; sprint: SprintDetails | null; sprintError: string }>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const sprintId = input.trim();

  function resetSprint() {
    request.current++;
    setInput('');
    setResult(undefined);
    setLoading(false);
    setError('');
  }

  async function loadSprint() {
    if (!user || !/^\d+$/.test(sprintId)) return;
    const id = ++request.current;
    setLoading(true);
    setResult(undefined);
    setError('');
    try {
      const [issues, sprint] = await Promise.allSettled([
        api<{ items: Issue[] }>('issues', { scope: user.scope, all: true, jql: `sprint = ${sprintId}` }),
        api<SprintDetails>('sprint', { scope: user.scope, id: sprintId }),
      ]);
      if (request.current !== id) return;
      if (issues.status === 'rejected') throw issues.reason;
      setResult({
        id: sprintId,
        issues: issues.value.items,
        sprint: sprint.status === 'fulfilled' ? sprint.value : null,
        sprintError: sprint.status === 'rejected' ? errorText(sprint.reason) : '',
      });
    } catch (reason) {
      if (request.current === id) setError(errorText(reason));
    } finally {
      if (request.current === id) setLoading(false);
    }
  }

  const sprintPanel = <>
    <section className="workspace-card report-section">
      <p className="muted">{tr('report:sprintScopeHint')}</p>
      <form className="report-sprint-filter" onSubmit={(event) => { event.preventDefault(); void loadSprint(); }}>
        <label>{tr('report:sprintId')}<input inputMode="numeric" pattern="[0-9]*" value={input}
          onChange={(event) => setInput(event.target.value)} placeholder="123" /></label>
        <button type="submit" disabled={!user || loading || !/^\d+$/.test(sprintId)}>
          {tr(loading ? 'report:loading' : 'report:applySprint')}
        </button>
        {(input || result) && <button type="button" onClick={resetSprint}>{tr('common:reset')}</button>}
      </form>
      {!user && <p className="muted">{tr('report:connectRequired')}</p>}
      {error && <p className="warning" role="alert">{error}</p>}
    </section>
    {result && <SprintHealthPanel user={user} sprintId={result.id} sprint={result.sprint}
      issues={result.issues} sprintError={result.sprintError} />}
  </>;

  return <>
    <ReportTabs label={tr('report:jiraProgress')} active={view} onChange={setView} tabs={[
      { id: 'sprint', label: tr('report:sprintView'), content: sprintPanel },
      { id: 'aging', label: tr('report:agingView'), content: <IssueAgingBoard user={user} suggestedIssues={suggestedIssues} openIssue={openIssue} /> },
    ]} />
    <section className="workspace-card report-section">
      <h2>{tr('capacity:planActual')}</h2>
      <p className="muted">{tr('report:capacityComparisonHint')}</p>
      <button type="button" className="button button-secondary" onClick={openCapacityComparison}>
        {tr('report:openCapacityComparison')}
      </button>
    </section>
  </>;
}
