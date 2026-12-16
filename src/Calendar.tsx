import { tr } from './i18n';
import { useRef, useState, useLayoutEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { clock, day, add, fmt, label, local, pad, weekdays, type Log } from './model';

const hour = 72,
  step = 15;
const minuteLabel = (m: number) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const vertical = (m: number) => (m * hour) / 60;
const minutes = (t: number) => new Date(t).getHours() * 60 + new Date(t).getMinutes();
type Range = { date: string; from: number; to: number };
type Props = {
  date: string;
  days: string[];
  logs: Log[];
  now: number;
  select: (d: string) => void;
  create: (d: string, start: number, seconds: number) => void;
  edit: (l: Log) => void;
  zoom?: number;
  children: React.ReactNode;
};

function blocks(date: string, logs: Log[]) {
  const from = local(date),
    until = local(add(date, 1));
  const groups: { log: Log; start: number; end: number; lane: number }[][] = [];
  let lanes: number[] = [],
    last = 0;
  for (const log of logs) {
    const finish = log.start + log.seconds * 1000;
    if (log.start >= until || finish <= from) continue;
    const start = log.start <= from ? 0 : minutes(log.start);
    const end = finish >= until ? 1440 : Math.max(start + 1, minutes(finish));
    if (!groups.length || start >= last) {
      groups.push([]);
      lanes = [];
    }
    let lane = lanes.findIndex((m) => m <= start);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = Math.max(start + 16, end);
    last = Math.max(...lanes);
    groups.at(-1)!.push({ log, start, end, lane });
  }
  return groups.flatMap((group) => {
    const count = Math.max(...group.map((e) => e.lane)) + 1;
    return group.map((e) => ({ ...e, count }));
  });
}
export function Calendar({ date, days, logs, now, select, create, edit, children, zoom = 100 }: Props) {
  const [view, mode] = useState(() => (matchMedia('(max-width:630px)').matches ? 1 : 7));
  const [selection, preview] = useState<Range | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const drag = useRef<{ date: string; anchor: number; id: number } | null>(null);
  const edge = useRef(0);
  function cancelDrag() {
    cancelAnimationFrame(edge.current);
    drag.current = null;
    preview(null);
  }
  useLayoutEffect(() => { cancelDrag(); }, [zoom]);
  function pointerY(element: HTMLDivElement, clientY: number) {
    const box = element.getBoundingClientRect();
    return box.height > 0 ? (clientY - box.top) * (hour * 24 / box.height) : 0;
  }
  function autoScroll(el: HTMLDivElement, y: number) {
    cancelAnimationFrame(edge.current);
    const area = scroll.current;
    if (!area || !drag.current) return;
    const box = area.getBoundingClientRect();
    const speed = y < box.top + 72 ? -5 : y > box.bottom - 22 ? 5 : 0;
    if (!speed) return;
    edge.current = requestAnimationFrame(() => {
      if (!drag.current) return;
      const before = area.scrollTop;
      area.scrollTop += speed;
      if (area.scrollTop === before) return;
      preview(range({ currentTarget: el, clientY: y }));
      autoScroll(el, y);
    });
  }
  const today = day(now),
    visible = view === 1 ? [date] : days.slice(0, view);
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = hour * 7.5 - 54;
    return () => cancelAnimationFrame(edge.current);
  }, []);
  function range(e: { currentTarget: HTMLDivElement; clientY: number }) {
    const current = drag.current!;
    const y = pointerY(e.currentTarget, e.clientY);
    const point = Math.max(0, Math.min(1440 - step, Math.floor((y - 0.01) / vertical(step)) * step));
    return {
      date: current.date,
      from: Math.min(current.anchor, point),
      to: Math.max(current.anchor, point) + step,
    };
  }
  function choose({ date, from, to }: Range) {
    const start = local(date, minuteLabel(from));
    const end = to === 1440 ? local(add(date, 1)) : local(date, minuteLabel(to));
    if (end > start) {
      select(date);
      create(date, start, (end - start) / 1000);
    }
  }
  function jump(d: string) {
    if (!d) return;
    if (view === 5 && [0, 6].includes(new Date(local(d)).getDay())) mode(7);
    select(d);
  }
  const layout = {
    gridTemplateColumns: '61px repeat(' + visible.length + ',minmax(0,1fr))',
    minWidth: 61 + visible.length * 114,
  };
  return (
    <section className="workspace-card calendar">
      <div className="between cal-tools">
        <div className="row">
          <button onClick={() => jump(today)}>{tr('calendar:today')}</button>
          <button
            className="icon"
            aria-label={tr('calendar:previous')}
            onClick={() => jump(add(date, view === 1 ? -1 : -7))}
          >
            <ChevronLeft />
          </button>
          <button
            className="icon"
            aria-label={tr('calendar:next')}
            onClick={() => jump(add(date, view === 1 ? 1 : 7))}
          >
            <ChevronRight />
          </button>
          <input
            type="date"
            aria-label={tr('calendar:chooseDate')}
            value={date}
            onChange={(e) => jump(e.target.value)}
          />
        </div>
        <div className="cal-view-nav">
          {[1, 5, 7].map((n, i) => (
            <button
              key={n}
              aria-pressed={n === view}
              onClick={() => {
                if (n === 5 && days.indexOf(date) > 4) select(days[0]);
                mode(n);
              }}
            >
              {[tr('calendar:day'), tr('calendar:workWeek'), tr('calendar:week')][i]}
            </button>
          ))}
        </div>
      </div>
      <div className="cal-scroll" ref={scroll}>
        <div className="cal-header" style={layout}>
          <small>24h</small>
          {visible.map((d) => (
            <button
              key={d}
              aria-current={date === d ? 'date' : undefined}
              onClick={() => {
                select(d);
                mode(1);
              }}
            >
              <span>{weekdays()[days.indexOf(d)]}</span>
              <b className={d === today ? 'today-dot' : ''}>{+d.slice(-2)}</b>
            </button>
          ))}
        </div>
        <div className="cal-grid" style={layout}>
          <div className="time-axis">
            {Array.from({ length: 24 }, (_, i) => (
              <small key={i} style={{ height: hour }}>
                {pad(i)}:00
              </small>
            ))}
          </div>
          {visible.map((d) => (
            <div
              key={d}
              className={'cal-day ' + (d === today ? 'is-today' : '')}
              style={{ height: hour * 24 }}
              onPointerDown={(e) => {
                if (e.button !== 0 || !e.isPrimary || drag.current) return;
                const anchor = Math.min(
                  1440 - step,
                  Math.max(
                    0,
                    Math.floor(
                      pointerY(e.currentTarget, e.clientY) / vertical(step),
                    ) * step,
                  ),
                );
                drag.current = { date: d, anchor, id: e.pointerId };
                e.currentTarget.setPointerCapture(e.pointerId);
                preview(range(e));
              }}
              onPointerMove={(e) => {
                if (drag.current?.id === e.pointerId) {
                  preview(range(e));
                  autoScroll(e.currentTarget, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                if (drag.current?.id !== e.pointerId) return;
                const v = range(e);
                cancelDrag();
                choose(v);
              }}
              onLostPointerCapture={cancelDrag}
              onPointerCancel={cancelDrag}
            >
              {Array.from({ length: 96 }, (_, i) => (
                <button
                  type="button"
                  key={i}
                  className="cal-slot"
                  style={{ height: vertical(step) }}
                  aria-label={d + ' ' + minuteLabel(i * step)}
                  tabIndex={i === 36 ? 0 : -1}
                  onClick={(e) => {
                    if (e.detail === 0) choose({ date: d, from: i * step, to: (i + 1) * step });
                  }}
                  onKeyDown={(e) => {
                    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
                      e.preventDefault();
                      const el =
                        e.key === 'ArrowDown'
                          ? e.currentTarget.nextElementSibling
                          : e.currentTarget.previousElementSibling;
                      if (el instanceof HTMLButtonElement) el.focus();
                    }
                  }}
                />
              ))}
              {blocks(d, logs).map(({ log, start, end, lane, count }) => {
                const time = minuteLabel(start) + ' - ' + minuteLabel(end);
                return (
                  <button
                    key={log.id}
                    type="button"
                    className={'cal-event ' + (log.synced ? '' : 'unsent')}
                    style={{
                      top: vertical(start),
                      height: Math.max(18, vertical(end - start) - 2),
                      left: 'calc(' + (100 * lane) / count + '% + 2px)',
                      width: 'calc(' + 100 / count + '% - 4px)',
                    }}
                    title={[
                      time,
                      label(log.key),
                      log.title,
                      log.note,
                      fmt(log.seconds),
                      log.synced ? tr('worklog:logged') : tr('worklog:draft'),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => edit(log)}
                  >
                    <b>{label(log.key) || log.title}</b>
                    <span>{time}</span>
                    {label(log.key) && <span>{log.title}</span>}
                    {end - start >= 75 && log.note && <span className="cal-note">{log.note}</span>}
                  </button>
                );
              })}
              {d === today && (
                <div className="cal-now" title={clock(now)} style={{ top: vertical(minutes(now)) }} />
              )}
              {selection?.date === d && (
                <div
                  className="cal-selection"
                  style={{
                    top: vertical(selection.from),
                    height: vertical(selection.to - selection.from),
                  }}
                >
                  {minuteLabel(selection.from)} - {minuteLabel(selection.to)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="between cal-foot">
        <small>{Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
        {children}
        <div className="row legend">
          <i />
          {tr('worklog:logged')} <i />
          {tr('worklog:draft')}
        </div>
      </div>
    </section>
  );
}
