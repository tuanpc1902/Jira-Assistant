import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { mapWithConcurrency } from '../shared/concurrency';
import { Problem } from '../shared/jira';
import { tr } from './i18n';
import { add, api, clock, day, errorText, fmt, local, total, type Issue, type Log, type User } from './model';
import { addQuickLogLine, alreadyLogged, planQuickLog, quickLogLimit, quickLogTickets } from './quickLog';
import { Modal } from './uiPrimitives';
import { validateWorklogPolicy } from './worklogPolicy';
import './quick-log.css';

type Ticket = { key: string; title: string };
type Lookup = Ticket | { missing: true } | { error: string };

async function findTicket(key: string, scope: string): Promise<Lookup> {
  try {
    const { items: [issue] } = await api<{ items: Issue[] }>('issues', { scope, jql: `key = ${key}` });
    // A moved ticket answers under its new key, which is the one to log on.
    return issue ? { key: issue.key, title: issue.title } : { missing: true };
  } catch (error) {
    return error instanceof Problem && error.status === 400 ? { missing: true } : { error: errorText(error) };
  }
}

/** Turns lines of text into draft worklogs for one day. Drafts stay on this device until they are reviewed and sent. */
export function QuickLogDialog({ user, date, changeDate, workStart, text, setText, logs, hoursLoaded, issues, busy, error, save, close }: {
  user: User | null;
  date: string;
  changeDate: (date: string) => void;
  workStart: string;
  /** Kept by the caller, so closing the dialog by accident loses nothing. */
  text: string;
  setText: (text: string) => void;
  logs: Log[];
  hoursLoaded: boolean;
  issues: Issue[];
  busy: boolean;
  error: string;
  save: (entries: Log[]) => void;
  close: () => void;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [from, setFrom] = useState(workStart);
  const [lookups, setLookups] = useState<Record<string, Lookup>>({});
  const requested = useRef(new Set<string>());
  useEffect(() => {
    const field = area.current!;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, []);

  const known = new Map<string, Ticket>([...issues, ...logs].map(({ key, title }) => [key, { key, title }]));
  const taken = logs.filter((log) => day(log.start) === date);
  const rows = planQuickLog(text, taken, local(date, from || workStart), local(add(date, 1))).map((row) => {
    const ticket: Lookup | undefined = known.get(row.key) ?? lookups[row.key] ?? (user ? undefined : { missing: true });
    const problem = row.error === 'key' ? tr('quickLog:needKey')
      : row.error === 'duration' ? tr('quickLog:needDuration')
      : row.error === 'day' ? tr('quickLog:dayFull')
      : row.error === 'note' ? tr('quickLog:noteLong')
      : !ticket ? tr('quickLog:checking')
      : 'missing' in ticket ? tr(user ? 'quickLog:missing' : 'quickLog:missingCsv')
      : 'error' in ticket ? ticket.error : '';
    const entry: Log = {
      id: `line-${row.line}`, synced: false, start: row.start, seconds: row.seconds, note: row.note,
      ...(ticket && 'key' in ticket ? ticket : { key: row.key, title: '' }),
    };
    return { ...row, entry, problem, failed: !row.error && !!ticket && 'error' in ticket };
  });
  const entries = rows.map(({ entry }) => entry);
  const unfinished = rows.filter(({ problem }) => problem).length;
  const ready = rows.length > 0 && !unfinished && rows.length <= quickLogLimit && !busy;

  const unknown = [...new Set(rows.filter((row) => !row.error && !known.has(row.key) && !lookups[row.key]).map((row) => row.key))].join(' ');
  const scope = user?.scope;
  useEffect(() => {
    if (!unknown || !scope) return;
    const timer = setTimeout(() => {
      const keys = unknown.split(' ').filter((key) => !requested.current.has(key)).slice(0, quickLogLimit);
      keys.forEach((key) => requested.current.add(key));
      void mapWithConcurrency(keys, 4, async (key) => {
        const found = await findTicket(key, scope);
        requested.current.delete(key);
        setLookups((current) => ({ ...current, [key]: found }));
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [unknown, scope]);

  function insert(key: string) {
    const next = addQuickLogLine(text, `${key} `);
    setText(next);
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(next.length, next.length);
    });
  }
  function submit() {
    if (ready) save(entries.map((entry) => ({ ...entry, id: crypto.randomUUID() })));
  }
  const timeline = [
    ...taken.map((log) => ({ start: log.start, log, row: undefined })),
    ...rows.map((row) => ({ start: row.start, log: undefined, row })),
  ].sort((a, b) => a.start - b.start);
  const range = (entry: Log) => `${clock(entry.start)} - ${clock(entry.start + entry.seconds * 1000)}`;

  return (
    <Modal title={tr('quickLog:title')} close={close}>
      <form className="quick-log" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <div className="modal-scroll-body">
          <div className="quick-log-input">
            <div className="fields">
              <label>
                {tr('calendar:day')}
                <input type="date" required value={date} onChange={(event) => event.target.value && changeDate(event.target.value)} />
              </label>
              <label>
                {tr('quickLog:from')}
                <input type="time" value={from} onChange={(event) => setFrom(event.target.value)} />
              </label>
            </div>
            <label>
              {tr('quickLog:lines')}
              <textarea ref={area} rows={5} maxLength={8000} value={text} placeholder={tr('quickLog:example')} spellCheck={false}
                aria-describedby="quick-log-help"
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    submit();
                  }
                }} />
            </label>
            <small id="quick-log-help">{tr('quickLog:help')}</small>
            <div className="quick-log-tickets" role="group" aria-label={tr('quickLog:addTicket')}>
              {quickLogTickets(logs, issues).map(({ key, title }) => (
                <button key={key} type="button" title={title} onClick={() => insert(key)}><b>{key}</b><span>{title}</span></button>
              ))}
            </div>
            {!hoursLoaded && <p className="warn">{tr('quickLog:hoursUnknown')}</p>}
            {rows.length > quickLogLimit && <p className="warn" role="alert">{tr('quickLog:tooMany').replace('{limit}', String(quickLogLimit))}</p>}
            {error && <p className="warn" role="alert">{error}</p>}
          </div>
          {timeline.length === 0 ? <p className="quick-log-empty muted">{tr('quickLog:dayEmpty')}</p> : (
            <ol className="quick-log-day" aria-label={tr('quickLog:day')}>
              {timeline.map(({ log, row }) => log ? (
                <li key={log.id} className="is-taken">
                  <span className="quick-log-time">{range(log)}</span>
                  <span className="quick-log-work">{log.key} {log.title}</span>
                  <span>{tr(log.synced ? 'worklog:logged' : 'worklog:draft')}</span>
                </li>
              ) : (
                <li key={row.entry.id} className={row.problem ? 'is-unfinished' : undefined}>
                  <span className="quick-log-time">{row.error ? tr('quickLog:line').replace('{line}', String(row.line)) : range(row.entry)}</span>
                  <span className="quick-log-work">
                    {row.entry.key && <strong>{row.entry.key} {row.entry.title}</strong>}
                    {row.note && <span>{row.note}</span>}
                    {row.problem && <small>{row.problem}</small>}
                    {row.failed && <button type="button" onClick={() => setLookups(({ [row.key]: _, ...others }) => others)}>{tr('common:retry')}</button>}
                    {!row.problem && [
                      validateWorklogPolicy(row.entry),
                      user && row.start > Date.now() && tr('calendar:future'),
                      alreadyLogged(row.entry, taken) && tr('quickLog:duplicate'),
                    ].filter(Boolean).map((warning) => <small key={String(warning)} className="warn">{warning}</small>)}
                  </span>
                  <b>{row.seconds > 0 && fmt(row.seconds)}</b>
                </li>
              ))}
            </ol>
          )}
        </div>
        <footer>
          <p className="quick-log-summary" role="status">
            {unfinished > 0 ? tr('quickLog:unfinished').replace('{count}', String(unfinished))
              : rows.length > 0 && tr('quickLog:summary').replace('{time}', fmt(total(entries))).replace('{total}', fmt(total(entries) + total(taken)))}
          </p>
          <button type="button" onClick={close}>{tr('common:cancel')}</button>
          <button className="button button-primary" disabled={!ready} title={tr('quickLog:shortcut')}>
            <Check aria-hidden="true" />
            {rows.length ? tr('quickLog:save').replace('{count}', String(rows.length)) : tr('quickLog:saveEmpty')}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
