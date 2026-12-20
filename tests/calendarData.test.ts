import assert from 'node:assert/strict';
import test from 'node:test';
import type { Log } from '../src/model';
import { calendarCapacity, calendarFilter, calendarPreferences, calendarTotals, freeCalendarRanges } from '../src/calendarData.ts';

const minute = 60_000;
const entry = (start: number, duration: number, synced = true): Log => ({
  id: String(start), start: start * minute, seconds: duration * 60,
  key: 'PAY-1', title: 'Checkout', note: 'Review notes', synced,
});

test('filters worklogs by status and text while keeping the original totals available', () => {
  const logs = [entry(10, 30), entry(50, 45, false)];
  assert.deepEqual(calendarTotals(calendarFilter(logs, ' REVIEW ', 'draft')), { logged: 0, draft: 2700 });
  assert.deepEqual(calendarTotals(logs), { logged: 1800, draft: 2700 });
});

test('finds only complete 15-minute gaps around overlapping logs and day boundaries', () => {
  const logs = [entry(27, 10), entry(42, 12), entry(50, 15, false), entry(0, 18), entry(85, 30)];
  assert.deepEqual(freeCalendarRanges(logs, 15 * minute, 105 * minute), []);
  assert.deepEqual(freeCalendarRanges([entry(0, 29), entry(46, 30)], 15 * minute, 90 * minute),
    [{ start: 30 * minute, end: 45 * minute }]);
});

test('validates settings independently and restores saved view and a midnight end', () => {
  const saved = { dailyMinutes: 0, start: 540, end: 1440, compact: true, agenda: true, view: 5 };
  assert.deepEqual(calendarPreferences(JSON.stringify(saved), 1), saved);
  assert.equal(calendarPreferences('{"start":600,"end":400,"view":9}', 1).view, 1);
  assert.equal(calendarPreferences('{"start":600,"end":400}', 1).start, 480);
});

test('compares only allocations for the requested Jira member and date', () => {
  const member = { id: 'me', name: 'Me', group: '', week: [480,480,480,480,480,0,0], exceptions: {} };
  const row = { id: 'a', issue: 'PAY-1', member: 'me', date: '2026-12-21', minutes: 75, note: '' };
  const plan = JSON.stringify({
    version: 1, revision: 'r1', members: [member, { ...member, id: 'other' }],
    allocations: [row, { ...row, id: 'b', member: 'other' }, { ...row, id: 'c', date: '2026-12-22' }],
    milestones: [], remote: {}, dirty: [],
  });
  assert.deepEqual(calendarCapacity(plan, 'me', row.date), { status: 'ready', seconds: 4500 });
  assert.deepEqual(calendarCapacity(plan, 'unlinked', row.date), { status: 'unmatched' });
  assert.deepEqual(calendarCapacity('{}', 'me', row.date), { status: 'invalid' });
});
