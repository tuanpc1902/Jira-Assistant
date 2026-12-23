import { useMemo, useState } from 'react';
import type { CapacityIssue, Plan } from '../shared/capacity';
import { dailyWorkPlanning } from '../shared/dailyWorkPlanning';
import type { SummarySource } from '../shared/aiSummary';
import { DailyAiDraft } from './DailyAiDraft';
import { tr } from './i18n';
import type { CatalogMeta } from './capacityPersistence';
import { dateLabel } from './capacityUi';
import { hours, WeeklyIssue, useWeeklyPage } from './weeklyUi';

type Model = NonNullable<ReturnType<typeof dailyWorkPlanning>>;
type Risk = Model['risks'][number];
const time = (minutes: number | null) => minutes === null ? '–' : hours(minutes);
const toggle = (keys: string[], key: string) => keys.includes(key) ? keys.filter(value => value !== key) : [...keys, key];

function reasons(row: Risk) {
  const labels: string[] = [];
  if (row.overdue) labels.push(tr('weekly:overdue'));
  if (row.late) labels.push(tr('weekly:late'));
  if (row.shortfall === null) labels.push(tr(row.shared ? 'dailyAi:shared' : 'dailyAi:unknown'));
  else if (row.shortfall > 0) labels.push(tr('dailyAi:shortfall'));
  return labels;
}

export function WeeklyDailyAssistant({ plan, catalog, meta, memberId, week, today, openIssue, date, mode }: {
  plan: Plan; catalog: CapacityIssue[]; meta: CatalogMeta; memberId: string;
  week: string; today: string; openIssue: (key: string) => void;
  date?: string; mode?: 'day' | 'risks';
}) {
  const selected = date ?? week;
  const model = useMemo(() => dailyWorkPlanning(plan, catalog, memberId, week, selected, today),
    [plan, catalog, memberId, week, selected, today]);
  if (!model) return null;
  const snapshot = { id: 'snapshot', content: `Week: ${week}. Date: ${selected}. Catalog source: ${meta.source}. Catalog timestamp: ${meta.at || 'unknown'}. Catalog truncated: ${meta.more}.` };
  const risks = model.risks.filter(row => row.overdue || row.late || row.shortfall !== 0);
  return mode === 'day'
    ? <DayBrief key={selected} date={selected} model={model} snapshot={snapshot} risks={risks} />
    : <DeadlineReview week={week} risks={risks} snapshot={snapshot} openIssue={openIssue} />;
}

function DayBrief({ date, model, snapshot, risks }: {
  date: string; model: Model; snapshot: SummarySource; risks: Risk[];
}) {
  const [backupKeys, setBackupKeys] = useState<string[]>([]);
  const { shown, pages } = useWeeklyPage(model.backups, date, 6);
  const riskLabels = new Map(risks.map(row => [row.issue.key, reasons(row).join(', ')]));
  const selected = model.backups.filter(issue => model.gap && backupKeys.includes(issue.key));
  const sources: SummarySource[] = [
    snapshot,
    { id: 'capacity', date, content: `${tr('weekly:capacity')}: ${time(model.capacity)}. ${tr('weekly:allocated')}: ${time(model.booked)}. ${tr('weekly:gap')}: ${time(model.gap)}.` },
    ...model.priorities.map(row => ({ id: `planned-${row.key}`, date, content: `Scheduled: ${row.key}: ${row.issue?.title ?? ''}. ${time(row.minutes)}. Due: ${row.issue?.due || 'unknown'}. Status: ${row.issue?.status || 'unknown'}. Snapshot risk labels: ${riskLabels.get(row.key) || 'none in this scope'}.` })),
    ...selected.map(issue => ({
      id: `backup-${issue.key}`, date, content: `User-selected backup: ${issue.key}: ${issue.title}. Due: ${issue.due || 'unknown'}.`,
    })),
  ];
  return (
    <details className="weekly-day-ai">
      <summary>{tr('dailyAi:prepareTitle')} · AI</summary>
      {!model.priorities.length && <p>{tr('dailyAi:noPriorities')}</p>}
      {model.gap > 0 && <div>
        <h3>{tr('dailyAi:selectBackups')} ({selected.length})</h3>
        <p className="muted">{tr('dailyAi:backupHelp')}</p>
        {shown.length ? shown.map(issue => <label key={issue.key} className="weekly-check">
          <input type="checkbox" checked={backupKeys.includes(issue.key)}
            onChange={() => setBackupKeys(keys => toggle(keys, issue.key))} />{issue.key} · {issue.title}
        </label>) : <p>{tr('dailyAi:noBackups')}</p>}
        {pages}
      </div>}
      <DailyAiDraft task="day-prep" sources={sources} />
    </details>
  );
}

function DeadlineReview({ week, risks, snapshot, openIssue }: {
  week: string; risks: Risk[]; snapshot: SummarySource; openIssue: (key: string) => void;
}) {
  const [riskKeys, setRiskKeys] = useState<string[]>([]);
  const flagged = risks.filter(row => row.overdue || row.late || row.shortfall);
  const uncertain = risks.filter(row => !row.overdue && !row.late && row.shortfall === null);
  const { shown, pages } = useWeeklyPage([...flagged, ...uncertain], week);
  const sources: SummarySource[] = [];
  for (const row of risks) {
    if (!riskKeys.includes(row.issue.key)) continue;
    sources.push({ id: row.issue.key, content: `${row.issue.key}: ${row.issue.title}. ${tr('weekly:due')}: ${row.issue.due || '–'}. ${tr('dailyAi:remaining')}: ${time(row.issue.remaining)}. ${tr('dailyAi:beforeDue')}: ${time(row.planned)}. ${reasons(row).join('. ')}. ${row.shortfall === null ? '' : `${tr('dailyAi:simulated')}: ${time(row.simulated)}. ${tr('dailyAi:shortfall')}: ${time(row.shortfall)}.`}` });
  }
  return (
    <section className="weekly-risks">
      <h3>{tr('dailyAi:deadlineTitle')}</h3>
      <p className="muted weekly-hint">{tr('dailyAi:deadlineHelp')}</p>
      {!risks.length ? <p className="weekly-empty">{tr('dailyAi:noRisks')}</p> : <>
        <p>{tr('weekly:flagged')} <b>{flagged.length}</b> · {tr('weekly:uncertain')} <b>{uncertain.length}</b></p>
        <ul className="weekly-tickets">
          {shown.map(row => <li key={row.issue.key}>
            <div className="weekly-ticket-main">
              <WeeklyIssue issueKey={row.issue.key} title={row.issue.title} openIssue={openIssue} />
              <small>{tr('weekly:due')} {row.issue.due ? dateLabel(row.issue.due, week) : '–'} · {reasons(row).join(' · ')}</small>
              <small>{tr('dailyAi:remaining')} {time(row.issue.remaining)} · {tr('dailyAi:beforeDue')} {time(row.planned)}
                {row.shortfall !== null && <> · {tr('dailyAi:simulated')} {time(row.simulated)} · {tr('dailyAi:shortfall')} {time(row.shortfall)}</>}</small>
            </div>
            <label className="weekly-check"><input type="checkbox" checked={riskKeys.includes(row.issue.key)}
              aria-label={tr('aiWorkspace:includeSource') + ' ' + row.issue.key}
              onChange={() => setRiskKeys(keys => toggle(keys, row.issue.key))} />{tr('aiWorkspace:includeSource')}</label>
          </li>)}
        </ul>
        {pages}
        <span role="status">{tr('weekly:selectedCount')} {sources.length}</span>
        <DailyAiDraft task="deadline-review" sources={sources.length ? [snapshot, ...sources] : []} />
      </>}
    </section>
  );
}
