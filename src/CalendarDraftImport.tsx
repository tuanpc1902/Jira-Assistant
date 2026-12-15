import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { tr } from './i18n';
import { type Issue } from './model';

type EventDraft = { id: string; title: string; start: number; seconds: number; issue: string };

function unescapeText(value: string) {
  return value.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}

function dateValue(value: string) {
  const match = value.match(/^(\d{4})(\d\d)(\d\d)T?(\d\d)?(\d\d)?(\d\d)?(Z)?$/);
  if (!match || !match[4]) return 0;
  const [, year, month, date, hour, minute, second, utc] = match;
  return utc
    ? Date.UTC(Number(year), Number(month) - 1, Number(date), Number(hour), Number(minute || 0), Number(second || 0))
    : new Date(Number(year), Number(month) - 1, Number(date), Number(hour), Number(minute || 0), Number(second || 0)).getTime();
}

function property(lines: string[], name: string) {
  const line = lines.find((row) => row.toUpperCase().startsWith(name + ';') || row.toUpperCase().startsWith(name + ':'));
  if (!line) return '';
  const split = line.indexOf(':');
  return split < 0 ? '' : line.slice(split + 1).trim();
}

export function CalendarDraftImport({ issues, createDraft }: { issues: Issue[]; createDraft: (issue: Issue, start: number, seconds: number, note: string) => void }) {
  const [events, setEvents] = useState<EventDraft[]>([]);
  const [message, setMessage] = useState('');

  async function read(file?: File) {
    if (!file) return;
    const text = (await file.text()).replace(/\r?\n[ \t]/g, '');
    const result: EventDraft[] = [];
    for (const block of text.split(/BEGIN:VEVENT/i).slice(1)) {
      const lines = block.split(/END:VEVENT/i)[0].split(/\r?\n/);
      const title = unescapeText(property(lines, 'SUMMARY'));
      const description = unescapeText(property(lines, 'DESCRIPTION'));
      const start = dateValue(property(lines, 'DTSTART'));
      const end = dateValue(property(lines, 'DTEND'));
      const seconds = Math.floor((end - start) / 60000) * 60;
      if (!title || !start || start > Date.now() || seconds < 60 || seconds > 86400) continue;
      const key = `${title}\n${description}`.match(/\b[A-Z][A-Z0-9_]*-\d+\b/)?.[0] || '';
      result.push({ id: crypto.randomUUID(), title, start, seconds, issue: issues.some((issue) => issue.key === key) ? key : '' });
    }
    setEvents(result);
    setMessage(result.length ? '' : tr('calendarImport:noEvents'));
  }

  return <section className="workspace-card report-section calendar-import">
    <h2><CalendarDays />{tr('calendarImport:title')}</h2>
    <p className="muted">{tr('calendarImport:description')}</p>
    <label>{tr('calendarImport:file')}<input type="file" accept=".ics,text/calendar" onChange={(event) => void read(event.target.files?.[0])} /></label>
    {message && <p className="muted" role="status">{message}</p>}
    {events.map((event) => {
      const issue = issues.find((item) => item.key === event.issue);
      return <article className="calendar-import-event" key={event.id}>
        <div><strong>{event.title}</strong><small>{new Date(event.start).toLocaleString(document.documentElement.lang)} · {Math.round(event.seconds / 60)} min</small></div>
        <select aria-label={tr('calendarImport:issue')} value={event.issue} onChange={(change) => setEvents((items) => items.map((row) => row.id === event.id ? { ...row, issue: change.target.value } : row))}>
          <option value="">{tr('calendarImport:chooseIssue')}</option>
          {issues.map((item) => <option key={item.key} value={item.key}>{item.key} · {item.title}</option>)}
        </select>
        <button disabled={!issue} onClick={() => { createDraft(issue!, event.start, event.seconds, event.title); setEvents((items) => items.filter((row) => row.id !== event.id)); }}>{tr('calendarImport:createDraft')}</button>
      </article>;
    })}
  </section>;
}
