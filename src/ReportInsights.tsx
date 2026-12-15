import { useMemo } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Minus, Wallet } from 'lucide-react';
import { tr } from './i18n';
import { day, fmt, local, type Issue, type Log } from './model';

export type ReportInsightsBudget = {
  projects?: Record<string, number>;
  issues?: Record<string, number>;
  warningRatio?: number;
  criticalRatio?: number;
};

export type ReportInsightsProps = {
  logs: Log[];
  issues: Issue[];
  periodStart: string;
  periodEnd: string;
  previousLogs?: Log[];
  budgets?: ReportInsightsBudget;
};

type BudgetRow = { id: string; label: string; seconds: number; budget: number };

function periodBounds(start: string, end: string) {
  const from = local(start);
  const through = local(end);
  const exclusiveEnd = new Date(through);
  exclusiveEnd.setDate(exclusiveEnd.getDate() + 1);
  return { from, to: exclusiveEnd.getTime(), days: Math.max(1, Math.round((exclusiveEnd.getTime() - from) / 86400000)) };
}

function getProject(key: string) {
  return key.split('-')[0] || '';
}

function localized(key: string) {
  return tr(`insights:${key}`);
}

function Delta({ current, previous }: { current: number; previous: number }) {
  if (current === previous) return <span className="report-insights-delta"><Minus size={14} />{localized('unchanged')}</span>;
  const increase = current > previous;
  const change = previous ? `${Math.round(Math.abs(current - previous) / previous * 100)}%` : localized('newPeriod');
  return <span className="report-insights-delta"><span aria-hidden="true">{increase ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}</span>{change}</span>;
}

export function ReportInsights({ logs, issues, periodStart, periodEnd, previousLogs, budgets = {} }: ReportInsightsProps) {
  const styles = {
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 },
    card: { minWidth: 0, padding: 14, border: '1px solid var(--border, #d8dce3)', borderRadius: 10 },
    row: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
    track: { height: 7, marginTop: 7, overflow: 'hidden', borderRadius: 99, background: 'var(--surface-muted, #e9ebef)' },
    bar: { display: 'block', height: '100%', background: 'var(--accent, #5265d8)' },
  } as const;
  const currentPeriod = useMemo(() => periodBounds(periodStart, periodEnd), [periodStart, periodEnd]);
  const priorPeriod = useMemo(() => {
    const priorEnd = new Date(currentPeriod.from);
    priorEnd.setDate(priorEnd.getDate() - 1);
    const priorStart = new Date(priorEnd);
    priorStart.setDate(priorStart.getDate() - currentPeriod.days + 1);
    return { start: day(priorStart.getTime()), end: day(priorEnd.getTime()) };
  }, [currentPeriod]);
  const currentSeconds = logs.filter((row) => row.synced && row.start >= currentPeriod.from && row.start < currentPeriod.to)
    .reduce((sum, row) => sum + row.seconds, 0);
  const previousSeconds = previousLogs?.filter((row) => row.synced).reduce((sum, row) => sum + row.seconds, 0);

  const budgetRows = useMemo(() => {
    const rows: BudgetRow[] = [];
    const projectTotals = new Map<string, number>();
    const issueTotals = new Map<string, number>();
    for (const row of logs) {
      if (!row.synced || row.start < currentPeriod.from || row.start >= currentPeriod.to) continue;
      const project = getProject(row.key);
      projectTotals.set(project, (projectTotals.get(project) || 0) + row.seconds);
      issueTotals.set(row.key, (issueTotals.get(row.key) || 0) + row.seconds);
    }
    for (const [project, budget] of Object.entries(budgets.projects || {})) {
      if (budget > 0) rows.push({ id: `project:${project}`, label: project, seconds: projectTotals.get(project) || 0, budget });
    }
    for (const [key, budget] of Object.entries(budgets.issues || {})) {
      if (budget > 0) rows.push({ id: `issue:${key}`, label: key, seconds: issueTotals.get(key) || 0, budget });
    }
    return rows.sort((a, b) => b.seconds / b.budget - a.seconds / a.budget);
  }, [logs, currentPeriod, budgets]);

  const estimateSignals = issues.filter((issue) => (issue.estimate || 0) > 0)
    .map((issue) => ({ ...issue, ratio: (issue.spent || 0) / (issue.estimate || 1) }))
    .filter((issue) => issue.ratio >= (budgets.warningRatio ?? 0.8))
    .sort((a, b) => b.ratio - a.ratio);
  const forecastRows = issues.map((issue) => {
    const logged = logs.filter((entry) => entry.synced && entry.key === issue.key && entry.start >= currentPeriod.from && entry.start < currentPeriod.to)
      .reduce((sum, entry) => sum + entry.seconds, 0);
    const workDays = new Set(logs.filter((entry) => entry.synced && entry.key === issue.key && entry.start >= currentPeriod.from && entry.start < currentPeriod.to)
      .map((entry) => day(entry.start))).size;
    const dailyPace = workDays ? logged / workDays : 0;
    return { ...issue, days: issue.remaining && dailyPace ? Math.ceil(issue.remaining / dailyPace) : 0 };
  }).filter((issue) => issue.days > 0).sort((a, b) => a.days - b.days).slice(0, 6);

  const warningRatio = budgets.warningRatio ?? 0.8;
  const criticalRatio = budgets.criticalRatio ?? 1;

  return <section className="workspace-card report-section report-insights" aria-labelledby="report-insights-title">
    <h2 id="report-insights-title">{localized('title')}</h2>
    <div className="report-insights-grid" style={styles.grid}>
      <article className="report-insights-card" style={styles.card}>
        <h3>{localized('periodComparison')}</h3>
        <strong>{fmt(currentSeconds)}</strong>
        {previousSeconds === undefined
          ? <p className="muted">{localized('previousUnavailable')}</p>
          : <p>{localized('previousPeriod')}: {fmt(previousSeconds)} <Delta current={currentSeconds} previous={previousSeconds} /></p>}
        <small>{priorPeriod.start} – {priorPeriod.end}</small>
      </article>
      <article className="report-insights-card" style={styles.card}>
        <h3><Wallet size={16} />{localized('budgets')}</h3>
        {!budgetRows.length && <p className="muted">{localized('noBudgets')}</p>}
        {budgetRows.map((row) => {
          const ratio = row.seconds / row.budget;
          const state = ratio >= criticalRatio ? 'critical' : ratio >= warningRatio ? 'warning' : 'normal';
          return <div className="report-insights-budget" key={row.id}>
          <div style={styles.row}><strong>{row.label}</strong><span>{fmt(row.seconds)} / {fmt(row.budget)}</span></div>
            <div className="report-insights-track" style={styles.track} role="progressbar" aria-valuenow={Math.min(100, Math.round(ratio * 100))} aria-valuemin={0} aria-valuemax={100} aria-label={`${row.label} ${localized('budgetUsed')}`}>
              <i className={`is-${state}`} style={{ ...styles.bar, width: `${Math.min(100, ratio * 100)}%`, background: state === 'critical' ? 'var(--danger, #c0392b)' : state === 'warning' ? 'var(--warning, #c77b12)' : 'var(--accent, #5265d8)' }} />
            </div>
            {state !== 'normal' && <small className={`is-${state}`}>{localized(state === 'critical' ? 'budgetExceeded' : 'budgetNear')}</small>}
          </div>;
        })}
      </article>
      <article className="report-insights-card" style={styles.card}>
        <h3><AlertTriangle size={16} />{localized('estimateRisks')}</h3>
        {!estimateSignals.length && <p className="muted">{localized('noEstimateRisks')}</p>}
        {estimateSignals.map((issue) => {
          const overrun = issue.ratio >= criticalRatio;
          return <div className={`report-insights-risk ${overrun ? 'is-critical' : 'is-warning'}`} key={issue.key}>
            <div style={styles.row}><strong>{issue.key}</strong><span>{Math.round(issue.ratio * 100)}%</span></div>
            <p>{issue.title}</p>
            <small>{overrun ? localized('estimateOverrun') : localized('estimateAtRisk')}: {fmt(issue.spent || 0)} / {fmt(issue.estimate || 0)}</small>
          </div>;
        })}
      </article>
      <article className="report-insights-card" style={styles.card}>
        <h3>{localized('forecast')}</h3>
        {!forecastRows.length && <p className="muted">{localized('noForecast')}</p>}
        {forecastRows.map((issue) => <div className="report-insights-risk" key={issue.key}><div style={styles.row}><strong>{issue.key}</strong><span>{issue.days} {localized('workdays')}</span></div><p>{issue.title}</p><small>{localized('remainingEstimate')}: {fmt(issue.remaining || 0)}</small></div>)}
      </article>
    </div>
  </section>;
}
