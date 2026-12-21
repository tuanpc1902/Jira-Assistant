import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyWorkPlanning } from '../shared/dailyWorkPlanning.ts';
import { defaultWeek, type CapacityIssue, type Plan } from '../shared/capacity.ts';
import { loadWorklogRange, week, type JiraConnection } from '../shared/jira.ts';
import { workspaceInputValid, workspaceResponseValid } from '../shared/aiTextWorkspace.ts';

const monday = '2026-12-21';
const tuesday = '2026-12-22';
const issue = (key: string, patch: Partial<CapacityIssue> = {}): CapacityIssue => ({
  key, title: key, category: 'new', project: 'APP', assignee: { id: 'a', name: 'A' },
  status: 'Open', parent: '', versions: [], start: '', due: monday, remaining: 300, estimate: 300, updated: '', ...patch,
});
function plan(): Plan {
  return {
    version: 1, revision: '1', members: ['a', 'b'].map(id => ({
      id, name: id, week: [...defaultWeek], exceptions: {}, group: '',
    })), allocations: [], milestones: [], remote: {}, dirty: [],
  };
}
test('deadline simulation shares free capacity and ignores allocations after due when covering effort', () => {
  const value = plan();
  value.allocations.push({ id: 'late', issue: 'APP-2', member: 'a', date: tuesday, minutes: 180, note: '' });
  const model = dailyWorkPlanning(value, [issue('APP-1'), issue('APP-2')], 'a', monday, monday, monday)!;
  assert.deepEqual(model.risks.map(row => [row.planned, row.simulated, row.shortfall, row.late]),
    [[0, 300, 0, false], [0, 180, 120, true]]);
  assert.equal(model.gap, 480);
});
test('unknown effort, shared work, day off and dates beyond the week remain distinct', () => {
  const value = plan();
  value.members[0].exceptions[monday] = { minutes: 0, reason: 'Holiday' };
  value.allocations.push({ id: 'shared', issue: 'APP-2', member: 'b', date: monday, minutes: 60, note: '' });
  const model = dailyWorkPlanning(value, [
    issue('APP-1', { remaining: null }), issue('APP-2'), issue('APP-3'),
    issue('APP-4', { due: '2026-12-28' }), issue('APP-5', { due: '2026-12-20' }),
    issue('APP-6', { start: tuesday }),
  ], 'a', monday, monday, monday)!;
  assert.equal(model.capacity, 0);
  assert.deepEqual(Object.fromEntries(model.risks.map(row => [row.issue.key, row.shortfall])),
    { 'APP-1': null, 'APP-2': null, 'APP-3': 300, 'APP-4': null, 'APP-5': null, 'APP-6': 300 });
  assert.equal(model.risks.find(row => row.issue.key === 'APP-2')?.shared, true);
  assert.equal(model.risks.find(row => row.issue.key === 'APP-5')?.overdue, true);
});
test('worklog coverage distinguishes empty results and incomplete pagination while keeping the legacy array', async () => {
  const start = Date.UTC(2026, 11, 21), end = start + 86_400_000;
  let calls = 0;
  const session = { user: { id: 'a' }, sent: new Map(), request: async (path: string) => {
    if (path === '/search/jql') return { issues: [{ key: 'APP-1', fields: { summary: 'Work' } }] };
    calls++;
    return { total: 2, worklogs: path.includes('startAt=0') ? [
      { id: '1', author: { accountId: 'a' }, started: new Date(start).toISOString(), timeSpentSeconds: 3600 },
    ] : [] };
  } } as JiraConnection;
  const result = await loadWorklogRange(session, start, end);
  assert.equal(result.limited, true);
  assert.equal(result.logs[0].seconds, 3600);
  assert.equal((await week(session, start, end)).length, 1);
  assert.equal(calls, 4);
  session.request = async () => ({ issues: [] });
  assert.deepEqual(await loadWorklogRange(session, start, end), { logs: [], limited: false });
});
test('daily AI only accepts the workflow sections and source-grounded references', () => {
  const input = JSON.stringify({ objective: 'Prepare work', audience: 'team', language: 'vi',
    sources: [{ id: 'planned-APP-1', content: 'APP-1 planned for 2026-12-21' }] });
  assert.ok(workspaceInputValid('day-prep', input));
  const item = { text: 'Start APP-1', kind: 'proposal', sources: ['planned-APP-1'] };
  const draft = (items: unknown[]) => JSON.stringify({ sections: [
    { id: 'priorities', items }, { id: 'backups', items: [] }, { id: 'questions', items: [] },
  ] });
  assert.ok(workspaceResponseValid('day-prep', draft([item]), input));
  assert.equal(workspaceResponseValid('day-prep', draft([{ ...item, text: 'Start APP-2' }]), input), false);
  assert.equal(workspaceResponseValid('day-prep', draft([item, item, item, item]), input), false);
  assert.equal(workspaceResponseValid('day-update', draft([item]), input), false);
});

test('daily drafts restore absent sections in display order without dropping bad evidence', () => {
  const input = JSON.stringify({ objective: 'Prepare work', audience: 'team', language: 'vi',
    sources: [{ id: 'planned-APP-1', content: 'APP-1 scheduled', date: '2026-12-21' }] });
  const priority = { id: 'priorities', items: [
    { text: 'Start APP-1 on 2026-12-21', kind: 'proposal', sources: ['planned-APP-1'] },
  ] };
  const question = { id: 'questions', items: [] };
  const output = (sections: unknown[]) => JSON.stringify({ sections });
  assert.ok(workspaceResponseValid('day-prep', output([question, priority]), input));
  assert.equal(workspaceResponseValid('day-prep', output([priority, priority]), input), false);
  assert.equal(workspaceResponseValid('day-prep', output([priority, { ...question, id: 'unknown' }]), input), false);
  assert.equal(workspaceResponseValid('day-prep', output([{ ...priority, id: 'backups' }]), input), false);
});
