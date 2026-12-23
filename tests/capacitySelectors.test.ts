import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultWeek, dates, type CapacityIssue, type Plan } from '../shared/capacity.ts';
import { planningRange, selectCapacityData } from '../src/capacitySelectors.ts';

function issue(key: string, project: string, assignee?: string): CapacityIssue {
  return {
    key, title: key, project, status: 'Open', category: 'new', parent: '', versions: [],
    due: '', start: '', estimate: 120, remaining: 120, updated: '',
    assignee: assignee ? { id: assignee, name: assignee } : undefined,
  };
}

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
