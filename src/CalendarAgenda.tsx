import type { ReactNode } from 'react';
import { clock, day, fmt, label } from './model';
import type { Log } from './model';
import { calendarDayName } from './calendarData';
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
        <header className="cal-agenda-heading"><h3>{calendarDayName(date)}</h3>{summaries[index]}</header>
        {!entries.length && <p className="muted">{tr('calendar:noEntries')}</p>}
        {entries.map((log) => <button key={log.id} type="button" className={'cal-agenda-entry' + (log.synced ? '' : ' unsent')} onClick={() => edit(log)}>
          <span className="cal-agenda-time">{clock(log.start)}–{clock(log.start + log.seconds * 1000)}</span>
          <span className="cal-agenda-main">
            <strong>{[label(log.key), log.title].filter(Boolean).join(' · ')}</strong>
            {log.note && <span className="muted">{log.note}</span>}
            {conflicts.has(log.id) && <span className="cal-agenda-conflict">⚠ {tr('worklog:conflict')}</span>}
          </span>
          <b>{fmt(log.seconds)}</b>
          <small>{tr(log.synced ? 'worklog:logged' : 'worklog:draft')}</small>
        </button>)}
      </section>;
    })}
  </div>;
}
