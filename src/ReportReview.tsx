import { useId, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { tr } from './i18n';
import { add, clock, day, fmt, local, overlaps, type Log } from './model';
import { getDailyTargetSeconds, type WorkdayTargets } from './ReportFeatures';
import './report-review.css';

const dayMilliseconds = 86400000;

function reviewFindings(logs: Log[], daily: Map<string, number>, start: string, end: string, today: string, targets: WorkdayTargets) {
  const belowTarget = [];
  const lastDay = end < today ? end : today;
  for (let date = start; date <= lastDay; date = add(date, 1)) {
    const target = getDailyTargetSeconds(targets, date);
    const actual = daily.get(date) ?? 0;
    if (actual < target) belowTarget.push({ date, actual, target });
  }

  const ordered = [...logs].sort((a, b) => a.start - b.start);
  const overlapping = new Set<Log>();
  let latestEnd: Log | undefined;
  for (const entry of ordered) {
    if (latestEnd && overlaps(latestEnd, entry)) {
      overlapping.add(latestEnd);
      overlapping.add(entry);
    }
    if (!latestEnd || entry.start + entry.seconds * 1000 > latestEnd.start + latestEnd.seconds * 1000) {
      latestEnd = entry;
    }
  }

  const submitted = ordered.filter((entry) => entry.synced);
  const notes = new Map<string, Log[]>();
  for (const entry of submitted) {
    const note = entry.note.trim().toLowerCase();
    if (!note) continue;
    const key = JSON.stringify([day(entry.start), entry.key, note]);
    const group = notes.get(key);
    if (group) group.push(entry);
    else notes.set(key, [entry]);
  }

  return {
    belowTarget,
    drafts: ordered.filter((entry) => !entry.synced),
    overlaps: ordered.filter((entry) => overlapping.has(entry)),
    blankNotes: submitted.filter((entry) => !entry.note.trim()),
    longEntries: submitted.filter((entry) => entry.seconds >= 8 * 3600),
    longDays: [...daily].filter(([, actual]) => actual > 12 * 3600).sort(([a], [b]) => a.localeCompare(b)),
    duplicates: [...notes.values()].filter((group) => group.length > 1),
    backdated: submitted.filter((entry) => entry.created && Date.parse(entry.created) - entry.start > 7 * dayMilliseconds),
  };
}

function ReviewGroup({ label, count, children }: { label: string; count: number; children: () => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="report-review-group" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <ChevronDown aria-hidden="true" />
        <span>{label}</span>
        <strong>{count}</strong>
      </summary>
      {open && children()}
    </details>
  );
}

function EntryList({ entries, openIssue, showCreated = false }: {
  entries: Log[];
  openIssue: (key: string) => void;
  showCreated?: boolean;
}) {
  return (
    <ul className="report-review-list">
      {entries.map((entry, index) => {
        const end = entry.start + entry.seconds * 1000;
        const date = day(entry.start);
        const endDate = day(end);
        return (
          <li key={`${entry.key}-${entry.id}-${index}`}>
            <div className="report-review-entry-title">
              {entry.key && <button type="button" className="plain" onClick={() => openIssue(entry.key)}>{entry.key}</button>}
              <span>{entry.title || '-'}</span>
            </div>
            <div className="report-review-meta">
              <span>{date} · {clock(entry.start)} – {date !== endDate && `${endDate} `}{clock(end)}</span>
              <strong>{fmt(entry.seconds)}</strong>
              <span>{tr(entry.synced ? 'worklog:logged' : 'worklog:draft')}</span>
              {showCreated && entry.created && <span>{tr('report:reviewCreated')}: {day(Date.parse(entry.created))}</span>}
            </div>
            {entry.note.trim() && <p className="report-review-note">{entry.note}</p>}
          </li>
        );
      })}
    </ul>
  );
}

export function ReportReview({ logs, daily, start, end, today, targets, loading, failed, openIssue, openDay }: {
  logs: Log[];
  daily: Map<string, number>;
  start: string;
  end: string;
  today: string;
  targets: WorkdayTargets;
  loading: boolean;
  failed: boolean;
  openIssue: (key: string) => void;
  openDay: (date: string) => void;
}) {
  const heading = useId();
  const validPeriod = Number.isFinite(local(start)) && Number.isFinite(local(end)) && start <= end;
  const findings = useMemo(() => (
    validPeriod && !loading && !failed ? reviewFindings(logs, daily, start, end, today, targets) : null
  ), [logs, daily, start, end, today, targets, validPeriod, loading, failed]);
  const dayLink = (date: string) => <button type="button" className="plain"
    aria-label={`${tr('worklog:sheetOpenDay')} ${date}`} onClick={() => openDay(date)}>{date}</button>;
  const groups = findings && [
    { key: 'overlaps', count: findings.overlaps.length, render: () => <EntryList entries={findings.overlaps} openIssue={openIssue} /> },
    { key: 'unsentDrafts', count: findings.drafts.length, render: () => <EntryList entries={findings.drafts} openIssue={openIssue} /> },
    { key: 'underGoal', count: findings.belowTarget.length, render: () => (
      <ul className="report-review-list">{findings.belowTarget.map(({ date, actual, target }) => (
        <li key={date}>
          {dayLink(date)}
          <div className="report-review-meta">
            <span>{tr('worklog:logged')}: {fmt(actual)} / {fmt(target)}</span>
            <span>{tr('report:reviewShortfall')}: {fmt(target - actual)}</span>
          </div>
        </li>
      ))}</ul>
    ) },
    { key: 'blankNotes', count: findings.blankNotes.length, render: () => <EntryList entries={findings.blankNotes} openIssue={openIssue} /> },
    { key: 'longEntries', count: findings.longEntries.length, render: () => <EntryList entries={findings.longEntries} openIssue={openIssue} /> },
    { key: 'longDays', count: findings.longDays.length, render: () => (
      <ul className="report-review-list">{findings.longDays.map(([date, actual]) => (
        <li key={date}>{dayLink(date)}<div className="report-review-meta">{tr('worklog:logged')}: {fmt(actual)}</div></li>
      ))}</ul>
    ) },
    { key: 'duplicates', count: findings.duplicates.length, render: () => (
      <ol className="report-review-duplicates">{findings.duplicates.map((entries, index) => (
        <li key={index}><EntryList entries={entries} openIssue={openIssue} /></li>
      ))}</ol>
    ) },
    { key: 'backdated', count: findings.backdated.length, render: () => <EntryList entries={findings.backdated} openIssue={openIssue} showCreated /> },
  ].filter(({ count }) => count > 0);

  let status = '';
  if (!validPeriod) status = tr('report:reviewChoosePeriod');
  else if (loading) status = tr('report:loading');
  else if (failed) status = tr('worklog:failed');
  else if (!groups?.length) status = tr('report:reviewClear');

  return (
    <section className="workspace-card report-section report-review" aria-labelledby={heading}>
      <h2 id={heading}>{tr('report:alerts')}</h2>
      {status ? <p className="muted" role="status">{status}</p> : <>
        <p className="muted">{tr('report:reviewHint')}</p>
        <div className="report-review-groups">
          {groups?.map(({ key, count, render }) => (
            <ReviewGroup key={key} label={tr(`report:${key}`)} count={count}>{render}</ReviewGroup>
          ))}
        </div>
      </>}
    </section>
  );
}
