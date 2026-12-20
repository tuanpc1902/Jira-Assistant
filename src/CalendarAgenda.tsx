import type { ReactNode } from 'react';
import { clock, day, fmt, label } from './model';
import type { Log } from './model';
import { tr } from './i18n';

export function CalendarAgenda({ days, logs, conflicts, summaries, edit }: {
  days: string[];
  logs: Log[];
  conflicts: Set<string>;
  summaries: ReactNode[];
  edit: (log: Log) => void;
}) {
  return <div className="cal-agenda">
    {days.map((date, index) => {
      const entries = logs.filter((log) => day(log.start) === date);
      return <section key={date}>
        <header className="cal-agenda-heading"><h3>{date}</h3>{summaries[index]}</header>
        {!entries.length && <p className="muted">{tr('calendar:noEntries')}</p>}
        {entries.map((log) => <button key={log.id} type="button" className="cal-agenda-entry" onClick={() => edit(log)}>
          <span>{clock(log.start)}–{clock(log.start + log.seconds * 1000)} · {fmt(log.seconds)}</span>
          <strong>{[label(log.key), log.title].filter(Boolean).join(' · ')}</strong>
          {log.note && <span className="muted">{log.note}</span>}
          <small>{tr(log.synced ? 'worklog:logged' : 'worklog:draft')}{conflicts.has(log.id) && ` · ⚠ ${tr('worklog:conflict')}`}</small>
        </button>)}
      </section>;
    })}
  </div>;
}
