import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, ListFilter, Plus, SlidersHorizontal } from 'lucide-react';
import { tr } from './i18n';
import { add, clock, day, fmt, local, overlaps, type Log } from './model';
import { CalendarTimeline } from './CalendarTimeline';
import { CalendarAgenda } from './CalendarAgenda';
import { CalendarSettings, calendarTime } from './CalendarSettings';
import { TicketSearchInput, ticketSuggestions } from './IssuePicker';
import { calendarCapacity, calendarFilter, calendarPreferenceKey, calendarPreferences, calendarTotals, freeCalendarRanges, type CalendarPreferences, type CalendarStatus, type CalendarView } from './calendarData';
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
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const [openPanel, setOpenPanel] = useState<'filters' | 'settings' | null>(null);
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
  const filterCount = Number(Boolean(search.query.trim())) + Number(status !== 'all');
  const filtersOpen = openPanel === 'filters';
  const settingsOpen = openPanel === 'settings';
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
  const daily = calendarTotals(logs.filter((log) => day(log.start) === date));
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
    const total = calendarTotals(logs.filter((log) => day(log.start) === date));
    return <span className="cal-day-totals">
      {ready ? totalsText(total) : '-'}
      {ready && target(date) > 0 && <span>{tr('calendar:remaining')} {fmt(Math.max(0, target(date) - total.logged))}</span>}
    </span>;
  });
  const filteredTotals = calendarTotals(filtered.filter((log) => visible.includes(day(log.start))));
  return <section className="workspace-card calendar">
    <div className="between cal-tools">
      <div className="cal-date-nav">
        <button type="button" onClick={() => jump(today)}>{tr('calendar:today')}</button>
        <button type="button" className="icon" aria-label={tr('calendar:previous')} onClick={() => jump(add(date, view === 1 ? -1 : -7))}><ChevronLeft /></button>
        <button type="button" className="icon" aria-label={tr('calendar:next')} onClick={() => jump(add(date, view === 1 ? 1 : 7))}><ChevronRight /></button>
        <input type="date" aria-label={tr('calendar:chooseDate')} value={date} onChange={(event) => jump(event.target.value)} />
      </div>
      <div className="cal-view-nav">
        {([1, 5, 7] as const).map((option, index) => <button type="button" key={option} aria-pressed={option === view} onClick={() => setView(option)}>
          {tr(['calendar:day', 'calendar:workWeek', 'calendar:week'][index])}
        </button>)}
      </div>
    </div>
    <div className="cal-controls">
      <div className="cal-actions cal-command-bar">
        <button type="button" className="button button-primary" onClick={() => addWorklog(date, workingStart, 900)}><Plus aria-hidden="true" />{tr('calendar:addWorklog')}</button>
        <button ref={filterButtonRef} type="button" aria-expanded={filtersOpen} aria-controls={`${controlsId}-filters`}
          className={filterCount ? 'cal-filters-active' : undefined}
          onClick={() => setOpenPanel(filtersOpen ? null : 'filters')}>
          <ListFilter aria-hidden="true" />{tr('calendar:filters')}{filterCount > 0 && ` (${filterCount})`}
        </button>
        <button type="button" aria-pressed={prefs.agenda} onClick={() => update({ agenda: !prefs.agenda })}>{tr('calendar:agenda')}</button>
        {!prefs.agenda && <button type="button" aria-pressed={prefs.compact} onClick={() => update({ compact: !prefs.compact })}>{tr('calendar:workingOnly')}</button>}
        <button type="button" aria-expanded={settingsOpen} aria-controls={`${controlsId}-settings`}
          onClick={() => setOpenPanel(settingsOpen ? null : 'settings')}>
          <SlidersHorizontal aria-hidden="true" />{tr('calendar:settings')}
        </button>
      </div>
      <div className="cal-control-panel cal-filters-panel" id={`${controlsId}-filters`} hidden={!filtersOpen}>
        <div className="cal-filter-row">
          <TicketSearchInput
            type="search"
            labelText={tr('calendar:filter')}
            value={search.query}
            help={tr('calendar:filterHint')}
            suggestions={suggestions}
            onChange={(query) => setSearch({ query, exactTicket: false })}
            onSelect={(query) => setSearch({ query, exactTicket: true })}
          />
          <label>{tr('calendar:status')}<select value={status} onChange={(event) => setStatus(event.target.value as CalendarStatus)}>
            <option value="all">{tr('calendar:all')}</option>
            <option value="draft">{tr('worklog:draft')}</option>
            <option value="logged">{tr('worklog:logged')}</option>
          </select></label>
        </div>
        {filterCount > 0 && <div className="cal-actions cal-filter-summary">
          <small role="status">{tr('calendar:filtered')} · {ready ? totalsText(filteredTotals) : '-'}</small>
          <button type="button" onClick={() => {
            setSearch({ query: '', exactTicket: false });
            setStatus('all');
            filterButtonRef.current?.focus();
          }}>{tr('calendar:clearFilters')}</button>
        </div>}
      </div>
      <div className="cal-control-panel cal-settings" id={`${controlsId}-settings`} hidden={!settingsOpen}>
        <CalendarSettings settings={prefs} onSave={update} />
      </div>
    </div>
    {prefs.agenda ? <CalendarAgenda days={visible} logs={filtered} conflicts={conflicts} summaries={summaries} edit={edit} /> :
      <CalendarTimeline date={date} days={days} visible={visible} logs={filtered} now={now} zoom={zoom} create={addWorklog} edit={edit}
        select={(next) => { select(next); update({ view: 1 }); }}
        conflicts={conflicts} summaries={summaries} workingStart={prefs.start} workingEnd={prefs.end}
        start={prefs.compact ? prefs.start : 0} end={prefs.compact ? prefs.end : 1440} />}
    <div className="cal-options">
      <div className="cal-day-review">
        <strong>{date}</strong>
        <span>{ready ? totalsText(daily) : '-'}{ready && target(date) > 0 && ` · ${tr('calendar:remaining')} ${fmt(Math.max(0, target(date) - daily.logged))}`}</span>
        {capacity && <span>{tr('calendar:capacity')} · {capacity.status === 'ready'
          ? `${tr('calendar:planned')} ${fmt(capacity.seconds)} · ${tr('worklog:logged')} ${ready ? fmt(daily.logged) : '-'}`
          : tr(`calendar:capacity_${capacity.status}`)}</span>}
      </div>
      {ready && <details className="cal-settings">
        <summary>{tr('calendar:gaps')}</summary>
        {gaps.length ? <div className="cal-actions">{gaps.map((gap) => <button type="button" key={gap.start} onClick={() => addWorklog(date, gap.start, (gap.end - gap.start) / 1000)}>
          {clock(gap.start)}–{gap.end === local(add(date, 1)) ? '24:00' : clock(gap.end)}
        </button>)}</div> : <p className="muted">{tr('calendar:noGaps')}</p>}
      </details>}
    </div>
    <div className="between cal-foot">
      <small>{Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
      <small>{tr('worklog:loggedWeek')} · {ready ? fmt(calendarTotals(logs).logged) : '-'}{prefs.dailyMinutes > 0 && ` / ${fmt(prefs.dailyMinutes * 5 * 60)}`}</small>
      {children}
      <div className="row legend"><i />{tr('worklog:logged')} <i />{tr('worklog:draft')}</div>
    </div>
  </section>;
}
