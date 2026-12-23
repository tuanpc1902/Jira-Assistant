import { tr } from './i18n';
import { useRef, useState, useLayoutEffect } from 'react';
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
  visible: string[];
  start: number;
  end: number;
  workingStart: number;
  workingEnd: number;
  conflicts: Set<string>;
  summaries: React.ReactNode[];
  logs: Log[];
  now: number;
  select: (d: string) => void;
  create: (d: string, start: number, seconds: number) => void;
  edit: (l: Log) => void;
  zoom?: number;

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
    // A block is never drawn shorter than one 15-minute slot, so only what it covers needs a lane.
    lanes[lane] = Math.max(start + step, end);
    last = Math.max(...lanes);
    groups.at(-1)!.push({ log, start, end, lane });
  }
  return groups.flatMap((group) => {
    const count = Math.max(...group.map((e) => e.lane)) + 1;
    return group.map((e) => ({ ...e, count }));
  });
}
export function CalendarTimeline({ date, days, visible, logs, now, select, create, edit, zoom = 100, start, end, workingStart, workingEnd, conflicts, summaries }: Props) {
  const [selection, preview] = useState<Range | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const drag = useRef<{ date: string; anchor: number; id: number } | null>(null);
  const edge = useRef(0);
  function cancelDrag() {
    cancelAnimationFrame(edge.current);
    drag.current = null;
    preview(null);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- compares the shown days by value
  useLayoutEffect(() => { cancelDrag(); }, [zoom, start, end, visible.join()]);
  function pointerY(element: HTMLDivElement, clientY: number) {
    const box = element.getBoundingClientRect();
    return box.height > 0 ? (clientY - box.top) * (vertical(end - start) / box.height) : 0;
  }
  function autoScroll(el: HTMLDivElement, y: number) {
    cancelAnimationFrame(edge.current);
    const area = scroll.current;
    if (!area || !drag.current) return;
    const box = area.getBoundingClientRect();
    const speed = y < box.top + (area.firstElementChild?.getBoundingClientRect().height ?? 54) + 18 ? -5 : y > box.bottom - 22 ? 5 : 0;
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
  const today = day(now);
  useLayoutEffect(() => {
    const area = scroll.current;
    const row = header.current;
    if (!area || !row) return;
    const updateHeaderHeight = () => {
      area.style.setProperty('--cal-header-height', `${row.offsetHeight}px`);
    };
    updateHeaderHeight();
    area.scrollTop = Math.max(0, vertical(workingStart - start) - 16);
    const observer = new ResizeObserver(updateHeaderHeight);
    observer.observe(row);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(edge.current);
    };
  }, [start, end, workingStart]);
  function range(e: { currentTarget: HTMLDivElement; clientY: number }) {
    const current = drag.current!;
    const y = pointerY(e.currentTarget, e.clientY);
    const point = Math.max(start, Math.min(end - step, start + Math.floor(y / vertical(step)) * step));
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
      create(date, start, (end - start) / 1000);
    }
  }
  const layout = {
    gridTemplateColumns: '61px repeat(' + visible.length + ',minmax(0,1fr))',
    minWidth: 61 + visible.length * 96,
  };
  return (
      <div className="cal-scroll" ref={scroll}>
        <div className="cal-header" ref={header} style={layout}>
          <small>{start === 0 && end === 1440 ? '24h' : tr('calendar:workingOnly')}</small>
          {visible.map((d, index) => (
            <button
              key={d}
              type="button"
              aria-current={date === d ? 'date' : undefined}
              title={tr('calendar:openDay')}
              onClick={() => select(d)}
            >
              <span>{weekdays()[days.indexOf(d)]}</span>
              <b className={d === today ? 'today-dot' : ''}>{+d.slice(-2)}</b>
              {summaries[index]}
            </button>
          ))}
        </div>
        <div className="cal-grid" style={layout}>
          <div className="time-axis">
            {Array.from({ length: Math.ceil((end - start) / 60) }, (_, i) => (
              <small key={i} style={{ height: vertical(Math.min(60, end - start - i * 60)) }}>
                {minuteLabel(start + i * 60)}
              </small>
            ))}
          </div>
          {visible.map((d) => (
            <div
              key={d}
              className={'cal-day ' + (d === today ? 'is-today' : '')}
              style={{ height: vertical(end - start) }}
              onPointerDown={(e) => {
                if (e.button !== 0 || !e.isPrimary || drag.current) return;
                const anchor = Math.min(end - step, Math.max(start,
                  start + Math.floor(pointerY(e.currentTarget, e.clientY) / vertical(step)) * step));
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
              {Array.from({ length: (end - start) / step }, (_, i) => (
                <button
                  type="button"
                  key={i}
                  className={'cal-slot' + (start + i * step < workingStart || start + i * step >= workingEnd ? ' cal-outside-hours' : '')}
                  style={{ height: vertical(step) }}
                  aria-label={d + ' ' + minuteLabel(start + i * step)}
                  tabIndex={i === Math.max(0, (workingStart - start) / step) ? 0 : -1}
                  onClick={(e) => {
                    if (e.detail === 0) choose({ date: d, from: start + i * step, to: start + (i + 1) * step });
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
              {blocks(d, logs).filter((block) => block.start < end && block.end > start).map(({ log, start: eventStart, end: eventEnd, lane, count }) => {
                const time = minuteLabel(eventStart) + ' - ' + minuteLabel(eventEnd);
                return (
                  <button
                    key={log.id}
                    type="button"
                    className={'cal-event ' + (log.synced ? '' : 'unsent') + (conflicts.has(log.id) ? ' cal-conflict' : '')}
                    style={{
                      top: vertical(Math.max(start, eventStart) - start),
                      height: Math.max(vertical(step) - 1, vertical(Math.min(end, eventEnd) - Math.max(start, eventStart)) - 2),
                      left: 'calc(' + (100 * lane) / count + '% + 2px)',
                      width: 'calc(' + 100 / count + '% - 4px)',
                    }}
                    aria-label={[conflicts.has(log.id) && tr('worklog:conflict'), label(log.key), log.title, time, tr(log.synced ? 'worklog:logged' : 'worklog:draft')].filter(Boolean).join(' · ')}
                    title={[
                      conflicts.has(log.id) && tr('worklog:conflict'),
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
                    <b>{conflicts.has(log.id) && <span className="cal-conflict-mark" aria-label={tr('worklog:conflict')}>⚠</span>}{eventEnd - eventStart < 30 ? [label(log.key), log.title].filter(Boolean).join(' · ') : label(log.key) || log.title}</b>
                    <span>{time}</span>
                    {label(log.key) && <span>{log.title}</span>}
                    {eventEnd - eventStart >= 75 && log.note && <span className="cal-note">{log.note}</span>}
                  </button>
                );
              })}
              {d === today && minutes(now) >= start && minutes(now) < end && (
                <div className="cal-now" title={clock(now)} style={{ top: vertical(minutes(now) - start) }} />
              )}
              {selection?.date === d && (
                <div
                  className="cal-selection"
                  style={{
                    top: vertical(selection.from - start),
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
  );
}
