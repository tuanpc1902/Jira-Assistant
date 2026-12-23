import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultWeek, dates, type CapacityIssue, type Member, type Plan } from '../shared/capacity.ts';
import { allocationStart, dayLoad, issueAttention, planningRange, selectCapacityData } from '../src/capacitySelectors.ts';

function issue(key: string, project: string, assignee?: string): CapacityIssue {
  return {
    key, title: key, project, status: 'Open', category: 'new', parent: '', versions: [],
    due: '', start: '', estimate: 120, remaining: 120, updated: '',
    assignee: assignee ? { id: assignee, name: assignee } : undefined,
  };
}

const person = (id: string, group = 'Core', exceptions: Member['exceptions'] = {}): Member =>
  ({ id, name: id.toUpperCase(), group, week: [...defaultWeek], exceptions });

test('Capacity selectors keep full member load separate from filtered issue rows', () => {
  const plan: Plan = {
    version: 1, revision: 'r1',
    members: [{ id: 'a', name: 'A', group: 'Core', week: [...defaultWeek], exceptions: {} }],
    allocations: [
      { id: '1', issue: 'TEST-1', member: 'a', date: '2026-12-14', minutes: 60, note: '' },
      { id: '2', issue: 'OTHER-1', member: 'a', date: '2026-12-14', minutes: 120, note: '' },
    ], milestones: [], remote: {}, dirty: [],
  };
  const input = {
    plan, issues: [issue('TEST-1', 'TEST', 'a'), issue('TEST-2', 'TEST'), issue('OTHER-1', 'OTHER', 'a')],
    week: '2026-12-14', weekDays: dates('2026-12-14', '2026-12-20'), loadedQuery: 'jira',
    group: 'Core', search: '', overOnly: false, includeUnassigned: false,
    project: 'TEST', version: '', parent: '', statusMode: 'open' as const,
    deliveredOnly: false, query: '', actualComparison: null,
  };
  const filtered = selectCapacityData(input);
  assert.deepEqual(filtered.visibleIssues.map(row => row.key), ['TEST-1']);
  assert.deepEqual(filtered.actualKeys, ['TEST-1']);
  assert.equal(filtered.totalBooked, 180);
  assert.equal(filtered.visibleBooked, 60);
  assert.deepEqual(selectCapacityData({ ...input, includeUnassigned: true }).visibleIssues.map(row => row.key), ['TEST-1', 'TEST-2']);
});

test('Planning starts today in the current week and never before it', () => {
  assert.deepEqual(planningRange('2026-12-21', '2026-12-23'), { from: '2026-12-23', to: '2026-12-25' });
  assert.deepEqual(planningRange('2026-12-21', '2026-12-26'), { from: '2026-12-26', to: '2026-12-26' });
  assert.deepEqual(planningRange('2026-12-28', '2026-12-23'), { from: '2026-12-28', to: '2027-01-01' });
  assert.deepEqual(planningRange('2026-12-14', '2026-12-23'), { from: '2026-12-14', to: '2026-12-18' });
});

test('A new allocation starts on the first remaining day the person works', () => {
  const week = '2026-12-21';
  assert.equal(allocationStart(person('a'), week, '2026-12-23'), '2026-12-23');
  assert.equal(allocationStart(person('a'), '2026-12-28', '2026-12-23'), '2026-12-28');
  const away = person('a', 'Core', { '2026-12-23': { minutes: 0, reason: 'Leave' }, '2026-12-24': { minutes: 120, reason: '' } });
  assert.equal(allocationStart(away, week, '2026-12-23'), '2026-12-24');
  // Nothing left to work in the week, or nobody chosen yet: keep the first remaining day.
  assert.equal(allocationStart(person('a'), week, '2026-12-26'), '2026-12-26');
  assert.equal(allocationStart(undefined, week, '2026-12-23'), '2026-12-23');
});

test('A day off is labelled as leave unless work is planned on it', () => {
  const member = person('a', 'Core', { '2026-12-24': { minutes: 0, reason: 'Leave' }, '2026-12-25': { minutes: 240, reason: '' } });
  const [monday, dayOff, halfDay, saturday] = ['2026-12-21', '2026-12-24', '2026-12-25', '2026-12-26'];
  assert.deepEqual(dayLoad(member, monday, 480), { capacity: 480, reduced: false, state: 'full' });
  assert.deepEqual(dayLoad(member, dayOff, 0), { capacity: 0, reduced: true, state: 'leave' });
  assert.deepEqual(dayLoad(member, dayOff, 60), { capacity: 0, reduced: true, state: 'over' });
  assert.deepEqual(dayLoad(member, halfDay, 300), { capacity: 240, reduced: true, state: 'over' });
  assert.deepEqual(dayLoad(member, saturday, 0), { capacity: 0, reduced: false, state: 'off' });
});

test('Issue attention lists every open reason, most urgent first', () => {
  const row = (date: string, minutes: number) => ({ id: date, issue: 'TEST-1', member: 'a', date, minutes, note: '' });
  const open = { ...issue('TEST-1', 'TEST', 'a'), due: '2026-12-22' };
  assert.deepEqual(issueAttention(open, [row('2026-12-22', 120)], false), []);
  assert.deepEqual(issueAttention(open, [row('2026-12-23', 60)], true), ['plannedLate', 'overDay', 'needsAllocation']);
  assert.deepEqual(issueAttention({ ...issue('TEST-1', 'TEST'), remaining: null }, [], false), ['unknown', 'unassigned']);
  assert.deepEqual(issueAttention({ ...open, category: 'done' }, [row('2026-12-23', 60)], true), []);
});

test('Overload, risk, idle days and hidden unassigned issues follow the people shown', () => {
  const row = (id: string, member: string, date: string, minutes: number) => ({ id, issue: id, member, date, minutes, note: '' });
  const plan: Plan = {
    version: 1, revision: 'r1', members: [person('a'), person('b', 'Other')],
    allocations: [
      row('TEST-1', 'a', '2026-12-14', 600),
      row('TEST-2', 'a', '2026-12-16', 60),
      row('TEST-3', 'b', '2026-12-19', 60),
    ], milestones: [], remote: {}, dirty: [],
  };
  const input = {
    plan, week: '2026-12-14', weekDays: dates('2026-12-14', '2026-12-20'), loadedQuery: 'jira',
    issues: [
      issue('TEST-1', 'TEST', 'a'), { ...issue('TEST-2', 'TEST', 'a'), due: '2026-12-15' },
      issue('TEST-3', 'TEST', 'b'), issue('TEST-4', 'TEST'),
    ],
    group: '', search: '', overOnly: false, includeUnassigned: false,
    project: '', version: '', parent: '', statusMode: 'all' as const,
    deliveredOnly: false, query: '', actualComparison: null,
  };
  const everyone = selectCapacityData(input);
  // TEST-3 is planned on a Saturday, when its owner has no hours.
  assert.deepEqual([...everyone.overloaded].sort(), ['TEST-1', 'TEST-3']);
  assert.deepEqual([...everyone.risks].sort(), ['TEST-1', 'TEST-2', 'TEST-3']);
  assert.deepEqual([...everyone.idleDays], ['2026-12-20']);
  assert.equal(everyone.unassignedOutside, 0);

  const core = selectCapacityData({ ...input, group: 'Core' });
  assert.deepEqual([...core.overloaded], ['TEST-1']);
  assert.deepEqual([...core.idleDays], ['2026-12-19', '2026-12-20']);
  assert.equal(core.unassignedOutside, 1);
  // The count describes what the filter leaves out, so including those issues does not change it.
  assert.equal(selectCapacityData({ ...input, group: 'Core', includeUnassigned: true }).unassignedOutside, 1);
});
