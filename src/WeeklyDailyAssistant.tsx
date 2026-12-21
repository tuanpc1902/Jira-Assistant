import { useMemo, useState } from 'react';
import { dates, shift } from '../shared/capacity';
import type { CapacityIssue, Plan } from '../shared/capacity';
import { dailyWorkPlanning } from '../shared/dailyWorkPlanning';
import type { SummarySource } from '../shared/aiSummary';
import { DailyAiDraft } from './DailyAiDraft';
import { fmt } from './model';
import { tr } from './i18n';
import type { CatalogMeta } from './capacityPersistence';

export function WeeklyDailyAssistant({ plan, catalog, meta, memberId, week, today, openIssue }: {
  plan: Plan; catalog: CapacityIssue[]; meta: CatalogMeta; memberId: string;
  week: string; today: string; openIssue: (key: string) => void;
}) {
  const [date, setDate] = useState(today >= week && today <= shift(week, 6) ? today : week);
  const [backupKeys, setBackupKeys] = useState<string[]>([]);
  const [riskKeys, setRiskKeys] = useState<string[]>([]);
  const model = useMemo(() => dailyWorkPlanning(plan, catalog, memberId, week, date, today), [plan, catalog, memberId, week, date, today]);
  if (!model) return null;
  const hours = (minutes: number | null) => minutes === null ? '–' : fmt(minutes * 60);
  const snapshot = { id: 'snapshot', content: `Week: ${week}. Date: ${date}. Catalog source: ${meta.source}. Catalog timestamp: ${meta.at || 'unknown'}. Catalog truncated: ${meta.more}.` };
  const riskSources: SummarySource[] = [];
  const risks = model.risks.filter(row => row.overdue || row.late || row.shortfall !== 0);
  const reason = (row: typeof risks[number]) => {
    const reasons: string[] = [];
    if (row.overdue) reasons.push(tr('weekly:overdue'));
    if (row.late) reasons.push(tr('weekly:late'));
    if (row.shortfall === null) reasons.push(tr(row.shared ? 'dailyAi:shared' : 'dailyAi:unknown'));
    else if (row.shortfall > 0) reasons.push(tr('dailyAi:shortfall'));
    return reasons;
  };
  for (const row of risks) {
    if (!riskKeys.includes(row.issue.key)) continue;
    riskSources.push({ id: row.issue.key, content: `${row.issue.key}: ${row.issue.title}. ${tr('weekly:due')}: ${row.issue.due || '–'}. ${tr('dailyAi:remaining')}: ${hours(row.issue.remaining)}. ${tr('dailyAi:beforeDue')}: ${hours(row.planned)}. ${reason(row).join('. ')}. ${row.shortfall === null ? '' : `${tr('dailyAi:simulated')}: ${hours(row.simulated)}. ${tr('dailyAi:shortfall')}: ${hours(row.shortfall)}.`}` });
  }
  const daySources: SummarySource[] = [
    snapshot,
    { id: 'capacity', date, content: `${tr('weekly:capacity')}: ${hours(model.capacity)}. ${tr('weekly:allocated')}: ${hours(model.booked)}. ${tr('weekly:gap')}: ${hours(model.gap)}.` },
    ...model.priorities.map(row => ({ id: `planned-${row.key}`, date, content: `Scheduled: ${row.key}: ${row.issue?.title ?? ''}. ${hours(row.minutes)}. Due: ${row.issue?.due || 'unknown'}. Status: ${row.issue?.status || 'unknown'}. Snapshot risk labels: ${risks.filter(risk => risk.issue.key === row.key).flatMap(reason).join(', ') || 'none in this scope'}.` })),
    ...model.backups.filter(issue => model.gap && backupKeys.includes(issue.key)).map(issue => ({
      id: `backup-${issue.key}`, date, content: `User-selected backup: ${issue.key}: ${issue.title}. Due: ${issue.due || 'unknown'}.`,
    })),
  ];
  function toggle(keys: string[], key: string) {
    return keys.includes(key) ? keys.filter(value => value !== key) : [...keys, key];
  }
  return <>
    <section className="workspace-card ai-workspace-form">
      <h2>{tr('dailyAi:prepareTitle')}</h2>
      <label>{tr('weekly:date')}<select value={date} onChange={event => {
        setDate(event.target.value);
        setBackupKeys([]);
      }}>{dates(week, shift(week, 6)).map(value => <option key={value}>{value}</option>)}</select></label>
      <p>{tr('weekly:allocated')} {hours(model.booked)} · {tr('weekly:gap')} {hours(model.gap)}</p>
      {model.priorities.length ? <ul>{model.priorities.map(row => <li key={row.key}>
        <button type="button" className="plain" onClick={() => openIssue(row.key)}>{row.key} · {row.issue?.title || tr('daily:metadataMissing')}</button> · {hours(row.minutes)}
      </li>)}</ul> : <p>{tr('dailyAi:noPriorities')}</p>}
      {model.gap > 0 && date >= today && <details>
        <summary>{tr('dailyAi:selectBackups')}</summary>
        <p>{tr('dailyAi:backupHelp')}</p>
        {model.backups.length ? model.backups.map(issue => <label key={issue.key} className="daily-ai-check">
          <input className="ai-source-checkbox" type="checkbox" checked={backupKeys.includes(issue.key)}
            onChange={() => setBackupKeys(keys => toggle(keys, issue.key))} />{issue.key} · {issue.title}
        </label>) : <p>{tr('dailyAi:noBackups')}</p>}
      </details>}
      <DailyAiDraft task="day-prep" sources={daySources} />
    </section>
    <section className="workspace-card ai-workspace-form">
      <h2>{tr('dailyAi:deadlineTitle')}</h2>
      <p className="muted">{tr('dailyAi:deadlineHelp')}</p>
      {!risks.length && <p>{tr('dailyAi:noRisks')}</p>}
      {risks.map(row => <div key={row.issue.key} className="daily-ai-risk">
        <button type="button" className="plain" onClick={() => openIssue(row.issue.key)}>{row.issue.key} · {row.issue.title}</button>
        <span>{tr('weekly:due')} {row.issue.due || '–'} · {reason(row).join(' · ')}</span>
        <span>{tr('dailyAi:remaining')} {hours(row.issue.remaining)} · {tr('dailyAi:beforeDue')} {hours(row.planned)}
          {row.shortfall !== null && <> · {tr('dailyAi:simulated')} {hours(row.simulated)} · {tr('dailyAi:shortfall')} {hours(row.shortfall)}</>}</span>
        <label className="daily-ai-check"><input className="ai-source-checkbox" type="checkbox" checked={riskKeys.includes(row.issue.key)}
          onChange={() => setRiskKeys(keys => toggle(keys, row.issue.key))} />{tr('aiWorkspace:includeSource')}</label>
      </div>)}
      <DailyAiDraft task="deadline-review" sources={riskSources.length ? [snapshot, ...riskSources] : []} />
    </section>
  </>;
}
