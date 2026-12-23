import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { tr } from './i18n';
import { add, clock, day, fmt, local, overlaps, type Log } from './model';
import { CalendarTimeline } from './CalendarTimeline';
import { CalendarAgenda } from './CalendarAgenda';
import { CalendarSettings, calendarTime } from './CalendarSettings';
import { TicketSearchInput, ticketSuggestions } from './IssuePicker';
import { calendarCapacity, calendarDayName, calendarFilter, calendarPreferenceKey, calendarPreferences, calendarTotals, freeCalendarRanges, type CalendarPreferences, type CalendarStatus, type CalendarView } from './calendarData';
import './calendar.css';

type Props = {
  date: string;
  days: string[];
  logs: Log[];
  now: number;
  select: (date: string) => void;
  create: (date: string, start: number, seconds: number) => void;
  edit: (log: Log) => void;
  zoom?: number;
  children: ReactNode;
  ready: boolean;
  capacityKey?: string;
  memberId?: string;
};

function readStorage(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

const totalsText = ({ logged, draft }: ReturnType<typeof calendarTotals>) =>
  `${tr('worklog:logged')} ${fmt(logged)} · ${tr('worklog:draft')} ${fmt(draft)}`;

export function Calendar({ date, days, logs, now, select, create, edit, children, zoom, ready, capacityKey, memberId }: Props) {
  const controlsId = useId();
  const filterBar = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefs, setPrefs] = useState(() => calendarPreferences(readStorage(calendarPreferenceKey), matchMedia('(max-width:630px)').matches ? 1 : 7));
  const [search, setSearch] = useState({ query: '', exactTicket: false });
  const [status, setStatus] = useState<CalendarStatus>('all');
  useEffect(() => {
    try { localStorage.setItem(calendarPreferenceKey, JSON.stringify(prefs)); } catch { /* The current view still works. */ }
  }, [prefs]);
  const update = (patch: Partial<CalendarPreferences>) => setPrefs((current) => ({ ...current, ...patch }));
  const today = day(now);
  const view = prefs.view === 5 && days.indexOf(date) > 4 ? 7 : prefs.view;
  const visible = view === 1 ? [date] : days.slice(0, view);
  const filtered = useMemo(() => calendarFilter(logs, search.query, status, search.exactTicket), [logs, search, status]);
  const filtering = Boolean(search.query.trim()) || status !== 'all';
  const tickets = useMemo(() => {
    const byKey = new Map<string, { key: string; title: string; prefix: string }>();
    for (const log of calendarFilter(logs, '', status).sort((a, b) => b.start - a.start)) {
      if (log.key && !byKey.has(log.key)) byKey.set(log.key, { key: log.key, title: log.title, prefix: log.key });
    }
    return [...byKey.values()];
  }, [logs, status]);
  const suggestions = ticketSuggestions(tickets, search.query);
  const conflicts = useMemo(() => {
    const ids = new Set<string>();
    let latest: Log | undefined;
    for (const log of [...logs].sort((a, b) => a.start - b.start)) {
      if (log.seconds <= 0) continue;
      if (latest && overlaps(log, latest)) {
        ids.add(log.id);
        ids.add(latest.id);
      }
      if (!latest || log.start + log.seconds * 1000 > latest.start + latest.seconds * 1000) latest = log;
    }
    return ids;
  }, [logs]);
  const capacityRaw = capacityKey ? readStorage(capacityKey) : null;
  const capacity = useMemo(() => memberId ? calendarCapacity(capacityRaw, memberId, date) : null, [capacityRaw, memberId, date]);
  const workingStart = local(date, calendarTime(prefs.start));
  const workingEnd = prefs.end === 1440 ? local(add(date, 1)) : local(date, calendarTime(prefs.end));
  const gaps = ready ? freeCalendarRanges(logs, workingStart, workingEnd) : [];
  const target = (value: string) => days.slice(0, 5).includes(value) ? prefs.dailyMinutes * 60 : 0;

  function jump(next: string) {
    if (!next) return;
    if (prefs.view === 5 && [0, 6].includes(new Date(local(next)).getDay())) update({ view: 7 });
    select(next);
  }
  function setView(view: CalendarView) {
    if (view === 5 && days.indexOf(date) > 4) select(days[0]);
    update({ view });
  }
  function addWorklog(date: string, start: number, seconds: number) {
    select(date);
    create(date, start, seconds);
  }
  const summaries = visible.map((date) => {
    if (!ready) return <span className="cal-day-totals">-</span>;
    const { logged, draft } = calendarTotals(logs.filter((log) => day(log.start) === date));
    // Hours are only missing once the day has come.
    const missing = date <= today ? Math.max(0, target(date) - logged) : 0;
    return <span className="cal-day-totals">
      <span><span className="cal-hidden-text">{tr('worklog:logged')} </span><strong>{fmt(logged)}</strong>{target(date) > 0 && ` / ${fmt(target(date))}`}</span>
      {draft > 0 && <span className="cal-total-draft">{tr('worklog:draft')} {fmt(draft)}</span>}
      {missing > 0 && <span>{tr('calendar:remaining')} {fmt(missing)}</span>}
    </span>;
  });
  const shown = filtered.filter((log) => visible.includes(day(log.start)));
  return <section className="workspace-card calendar">
    <div className="between cal-tools">
      <div className="cal-date-nav">
        <button type="button" onClick={() => jump(today)}>{tr('calendar:today')}</button>
        <button type="button" className="icon" aria-label={tr('calendar:previous')} onClick={() => jump(add(date, view === 1 ? -1 : -7))}><ChevronLeft /></button>
        <button type="button" className="icon" aria-label={tr('calendar:next')} onClick={() => jump(add(date, view === 1 ? 1 : 7))}><ChevronRight /></button>
        <input type="date" aria-label={tr('calendar:chooseDate')} value={date} onChange={(event) => jump(event.target.value)} />
      </div>
      <div className="cal-view-nav" role="group" aria-label={tr('calendar:range')}>
        {([1, 5, 7] as const).map((option, index) => <button type="button" key={option} aria-pressed={option === view} onClick={() => setView(option)}>
          {tr(['calendar:day', 'calendar:workWeek', 'calendar:week'][index])}
        </button>)}
      </div>
    </div>
    <div className="cal-controls">
      <div className="cal-filter-bar" ref={filterBar}>
        <div className="cal-view-nav cal-mode-nav" role="group" aria-label={tr('calendar:display')}>
          {[false, true].map((agenda) => <button type="button" key={String(agenda)} aria-pressed={prefs.agenda === agenda} onClick={() => update({ agenda })}>
            {tr(agenda ? 'calendar:agenda' : 'calendar:timeline')}
          </button>)}
        </div>
        <TicketSearchInput
          type="search"
          labelText={tr('calendar:filter')}
          placeholder={tr('calendar:filter')}
          value={search.query}
          help=""
          suggestions={suggestions}
          onChange={(query) => setSearch({ query, exactTicket: false })}
          onSelect={(query) => setSearch({ query, exactTicket: true })}
        />
        <select aria-label={tr('calendar:status')} value={status} onChange={(event) => setStatus(event.target.value as CalendarStatus)}>
          <option value="all">{tr('calendar:all')}</option>
          <option value="draft">{tr('worklog:draft')}</option>
          <option value="logged">{tr('worklog:logged')}</option>
        </select>
        {!prefs.agenda && <label className="cal-check">
          <input type="checkbox" checked={prefs.compact} onChange={(event) => update({ compact: event.target.checked })} />{tr('calendar:workingOnly')}
        </label>}
        <button type="button" className="cal-settings-toggle" aria-expanded={settingsOpen} aria-controls={`${controlsId}-settings`}
          title={tr('calendar:settings')} aria-label={tr('calendar:settings')} onClick={() => setSettingsOpen(!settingsOpen)}>
          <SlidersHorizontal aria-hidden="true" /><span>{tr('calendar:settings')}</span>
        </button>
      </div>
      {filtering && <div className="cal-filter-summary">
        <small role="status">{!ready ? '-' : shown.length ? `${tr('calendar:filtered')}: ${totalsText(calendarTotals(shown))}` : tr('calendar:noEntries')}</small>
        <button type="button" className="plain" onClick={() => {
          setSearch({ query: '', exactTicket: false });
          setStatus('all');
          // Not the search box: focusing it would open its suggestions over the calendar.
          filterBar.current?.querySelector('select')?.focus();
        }}>{tr('calendar:clearFilters')}</button>
      </div>}
      <div className="cal-control-panel cal-settings" id={`${controlsId}-settings`} hidden={!settingsOpen}>
        <CalendarSettings settings={prefs} onSave={update} />
      </div>
    </div>
    {prefs.agenda ? <CalendarAgenda days={visible} logs={filtered} conflicts={conflicts} summaries={summaries} edit={edit} /> :
      <CalendarTimeline date={date} days={days} visible={visible} logs={filtered} now={now} zoom={zoom} create={addWorklog} edit={edit}
        select={(next) => { select(next); update({ view: 1 }); }}
        conflicts={conflicts} summaries={summaries} workingStart={prefs.start} workingEnd={prefs.end}
        start={prefs.compact ? prefs.start : 0} end={prefs.compact ? prefs.end : 1440} />}
    <div className="cal-foot">
      <strong>{calendarDayName(date)}</strong>
      {capacity && <span>{tr('calendar:capacity')}: {capacity.status === 'ready'
        ? fmt(capacity.seconds)
        : tr(`calendar:capacity_${capacity.status}`)}</span>}
      {ready && <details className="cal-gaps">
        <summary>{tr('calendar:gaps')} ({gaps.length})</summary>
        {gaps.length ? <div className="cal-actions">{gaps.map((gap) => <button type="button" key={gap.start} onClick={() => addWorklog(date, gap.start, (gap.end - gap.start) / 1000)}>
          {clock(gap.start)}–{gap.end === local(add(date, 1)) ? '24:00' : clock(gap.end)}
        </button>)}</div> : <p className="muted">{tr('calendar:noGaps')}</p>}
      </details>}
      <span className="cal-week-total">{tr('worklog:loggedWeek')}: <strong>{ready ? fmt(calendarTotals(logs).logged) : '-'}</strong>{prefs.dailyMinutes > 0 && ` / ${fmt(prefs.dailyMinutes * 5 * 60)}`}</span>
      {children}
      <div className="row legend"><i />{tr('worklog:logged')} <i />{tr('worklog:draft')}</div>
      <small className="muted">{Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
    </div>
  </section>;
}
