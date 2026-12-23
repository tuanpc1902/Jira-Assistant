import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultWeek, dates, type CapacityIssue, type Member } from '../shared/capacity.ts';
import { buildTimeline, placeIssue, timelinePhase } from '../src/capacityTimeline.ts';

function issue(key: string, status: string, fields: Partial<CapacityIssue> = {}): CapacityIssue {
  return {
    key, title: key, project: 'PSD', status, category: 'indeterminate', parent: '', versions: [],
    due: '', start: '', estimate: 0, remaining: null, updated: '',
    assignee: { id: 'a', name: 'A' }, ...fields,
  };
}

const person = (exceptions: Member['exceptions'] = {}): Member =>
  ({ id: 'a', name: 'A', group: 'Core', week: [...defaultWeek], exceptions });
const week = dates('2026-12-14', '2026-12-20');

test('Timeline phase follows the status: development before review, Dev Due Date from Code Review on', () => {
  assert.equal(timelinePhase({ status: 'Open', category: 'new' }), 'development');
  assert.equal(timelinePhase({ status: 'Dev To Do', category: 'indeterminate' }), 'development');
  assert.equal(timelinePhase({ status: 'In-Progress', category: 'indeterminate' }), 'development');
  assert.equal(timelinePhase({ status: 'Backlog', category: 'new' }), 'development');
  assert.equal(timelinePhase({ status: 'Code Review', category: 'indeterminate' }), 'review');
  assert.equal(timelinePhase({ status: 'QA', category: 'indeterminate' }), 'review');
  assert.equal(timelinePhase({ status: 'Done', category: 'done' }), 'review');
});

test('Development work spans its man days over working days from Start date', () => {
  // Starts on Friday: the weekend is skipped and half a man day ends on Tuesday.
  const placed = placeIssue(issue('PSD-1', 'In Progress', { start: '2026-12-11', manDays: 2.5 }), person());
  assert.ok('bar' in placed);
  assert.equal(placed.bar.from, '2026-12-11');
  assert.equal(placed.bar.to, '2026-12-15');
  assert.deepEqual([...placed.bar.days], [['2026-12-11', 480], ['2026-12-14', 480], ['2026-12-15', 240]]);
  assert.equal(placed.bar.minutes, 1200);
  // A day off moves the work on, and a start on Saturday begins on Monday.
  const leave = placeIssue(issue('PSD-2', 'Open', { start: '2026-12-12', manDays: 2 }), person({ '2026-12-14': { minutes: 0, reason: 'Leave' } }));
  assert.ok('bar' in leave);
  assert.deepEqual([...leave.bar.days.keys()], ['2026-12-15', '2026-12-16']);
  assert.equal(leave.bar.from, '2026-12-15');
});

test('Review work sits on Dev Due Date with its remaining estimate', () => {
  const placed = placeIssue(issue('PSD-3', 'Code Review', { start: '2026-12-01', manDays: 3, devDue: '2026-12-16', remaining: 96 }), person());
  assert.ok('bar' in placed);
  assert.equal(placed.bar.phase, 'review');
  assert.equal(placed.bar.from, '2026-12-16');
  assert.equal(placed.bar.to, '2026-12-16');
  assert.equal(placed.bar.minutes, 96);
  const done = placeIssue(issue('PSD-4', 'Done', { category: 'done', devDue: '2026-12-16', remaining: null }), person());
  assert.ok('bar' in done);
  assert.equal(done.bar.minutes, 0);
});

test('Tickets without the fields their phase needs are reported, not guessed', () => {
  assert.deepEqual(placeIssue(issue('PSD-5', 'In Progress', { manDays: 2 }), person()), { missing: 'start' });
  assert.deepEqual(placeIssue(issue('PSD-6', 'In Progress', { start: '2026-12-14' }), person()), { missing: 'manDays' });
  assert.deepEqual(placeIssue(issue('PSD-7', 'In Progress', { start: '2026-12-14', manDays: 0 }), person()), { missing: 'manDays' });
  assert.deepEqual(placeIssue(issue('PSD-8', 'Code Review', { start: '2026-12-14', manDays: 2 }), person()), { missing: 'devDue' });
});

test('Timeline load and lanes match a week with overlapping work', () => {
  const issues = [
    issue('PSD-51055', 'In Progress', { start: '2026-12-10', manDays: 5 }),
    issue('PSD-51060', 'In Progress', { start: '2026-12-11', manDays: 5 }),
    issue('PSD-51253', 'Code Review', { devDue: '2026-12-16', remaining: 96 }),
    issue('PSD-9', 'Code Review'),
    issue('PSD-10', 'Open', { start: '2026-12-28', manDays: 1 }),
    issue('OTHER-1', 'Open', { start: '2026-12-14', manDays: 1, assignee: { id: 'b', name: 'B' } }),
  ];
  const shown = new Set(['PSD-51055', 'PSD-51253', 'PSD-9', 'PSD-10', 'OTHER-1']);
  const { byMember, missing } = buildTimeline(issues, shown, [person()], week);
  const row = byMember.get('a')!;
  // Hidden PSD-51060 still counts towards the day totals, as in the plan view.
  assert.deepEqual(Object.fromEntries(row.load), {
    '2026-12-14': 960, '2026-12-15': 960, '2026-12-16': 1056, '2026-12-17': 480,
  });
  assert.equal(row.lanes.length, 2);
  assert.deepEqual(row.lanes.map((lane) => lane.map((item) => [item.bar.issue.key, item.first, item.span, item.before, item.after])), [
    [['PSD-51055', 0, 3, true, false]],
    [['PSD-51253', 2, 1, false, false]],
  ]);
  assert.deepEqual(missing.map((item) => [item.issue.key, item.missing]), [['PSD-9', 'devDue']]);
  assert.equal(byMember.has('b'), false);
});
