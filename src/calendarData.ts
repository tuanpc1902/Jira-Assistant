import { validPlan } from '../shared/capacity.ts';
import type { Log } from './model';

export type CalendarStatus = 'all' | 'draft' | 'logged';
export type CalendarView = 1 | 5 | 7;
export const calendarPreferenceKey = 'ja-calendar-v1';
export const calendarDefaults = { dailyMinutes: 480, start: 480, end: 1080, compact: false, agenda: false, view: 7 as CalendarView };
export type CalendarPreferences = typeof calendarDefaults;

export function calendarPreferences(raw: string | null, defaultView: CalendarView): CalendarPreferences {
  const defaults = { ...calendarDefaults, view: defaultView };
  try {
    const saved = JSON.parse(raw || 'null');
    if (!saved) return defaults;
    const range = Number.isInteger(saved.start) && Number.isInteger(saved.end)
      && saved.start >= 0 && saved.end <= 1440 && saved.start + 15 <= saved.end
      && saved.start % 15 === 0 && saved.end % 15 === 0;
    return {
      dailyMinutes: Number.isInteger(saved.dailyMinutes) && saved.dailyMinutes >= 0 && saved.dailyMinutes <= 1440 ? saved.dailyMinutes : defaults.dailyMinutes,
      start: range ? saved.start : defaults.start,
      end: range ? saved.end : defaults.end,
      compact: saved.compact === true,
      agenda: saved.agenda === true,
      view: [1, 5, 7].includes(saved.view) ? saved.view : defaultView,
    };
  } catch {
    return defaults;
  }
}

// The page language is set by i18n before any screen is shown.
export const calendarDayName = (date: string) =>
  new Date(`${date}T00:00`).toLocaleDateString(document.documentElement.lang, { weekday: 'long', day: '2-digit', month: '2-digit' });

export function calendarFilter(logs: Log[], query: string, status: CalendarStatus, exactTicket = false) {
  const term = query.trim().toLowerCase();
  return logs.filter((log) => {
    if (status !== 'all' && log.synced !== (status === 'logged')) return false;
    if (exactTicket) return log.key.toLowerCase() === term;
    return !term || [log.key, log.title, log.note].some((value) => value.toLowerCase().includes(term));
  });
}

export function calendarTotals(logs: Log[]) {
  return logs.reduce((totals, log) => {
    totals[log.synced ? 'logged' : 'draft'] += log.seconds;
    return totals;
  }, { logged: 0, draft: 0 });
}

export function freeCalendarRanges(logs: Log[], start: number, end: number) {
  const step = 15 * 60_000;
  const ranges: { start: number; end: number }[] = [];
  const addRange = (from: number, to: number) => {
    const roundedStart = start + Math.ceil((from - start) / step) * step;
    const roundedEnd = start + Math.floor((to - start) / step) * step;
    if (roundedEnd > roundedStart) ranges.push({ start: roundedStart, end: roundedEnd });
  };
  let cursor = start;
  for (const log of [...logs].sort((a, b) => a.start - b.start)) {
    const finish = log.start + log.seconds * 1000;
    if (finish <= cursor || log.seconds <= 0) continue;
    if (log.start >= end) break;
    if (log.start > cursor) addRange(cursor, log.start);
    cursor = Math.max(cursor, finish);
    if (cursor >= end) return ranges;
  }
  addRange(cursor, end);
  return ranges;
}

export function calendarCapacity(raw: string | null, memberId: string, date: string) {
  if (raw === null) return { status: 'missing' as const };
  try {
    const plan: unknown = JSON.parse(raw);
    if (!validPlan(plan)) return { status: 'invalid' as const };
    if (!plan.members.some((member) => member.id === memberId)) return { status: 'unmatched' as const };
    const seconds = plan.allocations.filter((row) => row.member === memberId && row.date === date)
      .reduce((sum, row) => sum + row.minutes * 60, 0);
    return { status: 'ready' as const, seconds };
  } catch {
    return { status: 'invalid' as const };
  }
}
