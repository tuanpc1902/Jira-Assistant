import test from 'node:test';
import assert from 'node:assert/strict';
import {
  available,
  booked,
  bookedLookup,
  dates,
  defaultWeek,
  fit,
  issueInMemberScope,
  level,
  percent,
  suggestSchedule,
  validPlan,
  validRemote,
  type Plan,
  type Allocation,
} from '../shared/capacity.ts';
import { capacityAction } from '../shared/capacityJira.ts';
import { Problem, type JiraConnection } from '../shared/jira.ts';

const row: Allocation = {
  id: 'a',
  issue: 'TEST-1',
  member: 'u1',
  date: '2026-12-14',
  minutes: 600,
  note: '',
};
function plan(): Plan {
  return {
    version: 1,
    revision: 'local',
    members: [
      {
        id: 'u1',
        name: 'A',
        group: 'Team',
        week: [...defaultWeek],
        exceptions: {
          '2026-12-15': { minutes: 0, reason: 'Leave' },
          '2026-12-16': { minutes: 240, reason: 'Half day' },
        },
      },
    ],
    allocations: [row],
    milestones: [],
    remote: {},
    dirty: [],
  };
}

test('daily load preserves overbooking and zero-capacity allocations', () => {
  const m = plan().members[0];
  assert.equal(available(m, '2026-12-15'), 0);
  assert.equal(available(m, '2026-12-16'), 240);
  assert.equal(available(m, '2026-12-19'), 0);
  assert.equal(booked([row], 'u1'), 600);
  assert.equal(percent(600, 480), '125%');
  assert.equal(percent(60, 0), '∞');
  assert.equal(level(60, 0), 'over');
  assert.equal(level(0, 0), 'off');
});

test('the booked lookup gives the same week and day totals as booked for every member and day', () => {
  const rows: Allocation[] = [
    { id: '1', issue: 'TEST-1', member: 'u1', date: '2026-12-15', minutes: 120, note: '' },
    { id: '2', issue: 'TEST-2', member: 'u1', date: '2026-12-15', minutes: 45, note: '' },
    { id: '3', issue: 'TEST-1', member: 'u2', date: '2026-12-16', minutes: 300, note: '' },
    { id: '4', issue: 'TEST-3', member: 'u1', date: '2026-12-17', minutes: 60, note: '' },
  ];
  const lookup = bookedLookup(rows);
  for (const member of ['u1', 'u2', 'nobody']) {
    assert.equal(lookup(member), booked(rows, member));
    assert.equal(lookup(member, ''), booked(rows, member, ''));
    for (const date of ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'])
      assert.equal(lookup(member, date), booked(rows, member, date));
  }
  assert.equal(lookup('u1'), 225);
  assert.equal(lookup('u1', '2026-12-15'), 165);
  assert.equal(bookedLookup([])('u1'), 0);
});
test('member scope includes assigned and planned issues, with explicit unassigned inclusion', () => {
  const person = new Set(['u1']);
  const base = { key: 'TEST-2', title: 'Task', project: 'TEST', status: 'Open', category: 'new', parent: '', versions: [], due: '', start: '', estimate: 0, remaining: 60, updated: '' };
  assert.equal(issueInMemberScope({ ...base, assignee: { id: 'u1', name: 'A' } }, person, [], true, false), true);
  assert.equal(issueInMemberScope({ ...base, assignee: { id: 'u2', name: 'B' } }, person, [], true, false), false);
  assert.equal(issueInMemberScope({ ...base, assignee: { id: 'u2', name: 'B' } }, person, [{ ...row, issue: 'TEST-2' }], true, false), true);
  assert.equal(issueInMemberScope(base, person, [], true, false), false);
  assert.equal(issueInMemberScope(base, person, [], true, true), true);
  assert.equal(issueInMemberScope(base, person, [], false, false), true);
});
test('fit skips leave/weekends, considers half days and existing allocations', () => {
  const result = fit(plan(), 'u1', '2026-12-14', '2026-12-20', 780);
  assert.deepEqual(result.slots, [
    { date: '2026-12-16', minutes: 240 },
    { date: '2026-12-17', minutes: 480 },
    { date: '2026-12-18', minutes: 60 },
  ]);
  assert.equal(result.left, 0);
  assert.equal(fit(plan(), 'u1', '2026-12-14', '2026-12-16', 300).left, 60);
});
test('schedule suggestions keep the Jira assignee unless reassignment is enabled', () => {
  const value = plan();
  value.allocations = [];
  value.members.push({ ...value.members[0], id: 'u2', name: 'B', exceptions: {} });
  const issue = [{ key: 'TEST-2', remaining: 120, assignee: { id: 'u1' } }];
  const kept = suggestSchedule(value, issue, ['u1', 'u2'], '2026-12-17', '2026-12-17');
  assert.equal(kept.suggestions.length, 1);
  assert.equal(kept.suggestions[0].member, 'u1');
  value.members[0].exceptions['2026-12-17'] = { minutes: 0, reason: 'Leave' };
  assert.equal(suggestSchedule(value, issue, ['u1', 'u2'], '2026-12-17', '2026-12-17').unfilled[0].minutes, 120);
  assert.equal(suggestSchedule(value, issue, ['u1', 'u2'], '2026-12-17', '2026-12-17', true).suggestions[0].member, 'u2');
});
test('dates remain calendar dates across leap days and DST boundaries', () => {
  assert.deepEqual(dates('2024-02-28', '2024-03-01'), [
    '2024-02-28',
    '2024-02-29',
    '2024-03-01',
  ]);
  assert.equal(dates('2026-03-07', '2026-03-10').length, 4);
  assert.throws(() => dates('2026-02-30', '2026-03-01'));
  assert.throws(() => dates('2026-12-15', '2026-12-14'));
  assert.throws(() => dates('2024-01-01', '2026-12-14'));
});
test('backup validation rejects dangling members, duplicate ids and invalid hours', () => {
  assert.equal(validPlan(plan()), true);
  assert.equal(validPlan({ ...plan(), members: [] }), false);
  assert.equal(validPlan({ ...plan(), allocations: [row, row] }), false);
  assert.equal(
    validPlan({ ...plan(), allocations: [{ ...row, minutes: -5 }] }),
    false,
  );
  assert.equal(
    validRemote({ version: 1, revision: 'r', allocations: [row] }, 'OTHER-1'),
    false,
  );
});
const session = (request: JiraConnection['request']): JiraConnection => ({
  user: { id: 'u1' },
  sent: new Map(),
  request,
});
test('shared calendar loads and publishes only after a matching revision', async () => {
  let remote: unknown = null;
  let writes = 0;
  const s = session(async (path, method = 'GET', payload) => {
    assert.match(path, /jira-assistant\.capacity-calendar\.v1$/);
    if (method === 'PUT') { remote = payload; writes++; return null; }
    return remote === null ? null : { value: remote };
  });
  const value = { version: 1, revision: 'r1', members: plan().members, milestones: [], deliveredStatuses: [] };
  assert.equal(await capacityAction(s, { action: 'calendar-load', key: 'TEST-1' }), null);
  assert.equal(writes, 0);
  assert.deepEqual(await capacityAction(s, { action: 'calendar-sync', key: 'TEST-1', expected: null, value }), value);
  assert.equal(writes, 1);
  assert.deepEqual(await capacityAction(s, { action: 'calendar-load', key: 'TEST-1' }), value);
  await assert.rejects(capacityAction(s, { action: 'calendar-sync', key: 'TEST-1', expected: null,
    value: { ...value, revision: 'r2' } }), /calendarConflict/);
  assert.equal(writes, 1);
});
test('finds Dev Team on assigned tickets and never defaults to an ambiguous team', async () => {
  const field = { id: 'customfield_10001', name: 'Dev Team', searchable: true, schema: { type: 'option' } };
  let rows: unknown[] = [{ id: '42', value: 'Platform' }, { id: '42', value: 'Platform' }, null];
  let nextPageToken: string | undefined;
  const s = session(async (path, method, payload) => {
    if (path === '/field') return [field];
    assert.equal(path, '/search/jql');
    assert.equal(method, 'POST');
    assert.equal((payload as { jql: string }).jql, 'assignee = currentUser() ORDER BY updated DESC');
    return { issues: rows.map(value => ({ fields: { [field.id]: value } })), nextPageToken };
  });
  const lookup = () => capacityAction(s, { action: 'myDevTeams' });
  assert.deepEqual(await lookup(), { fieldId: '10001', operator: '=', teams: [{ value: '42', label: 'Platform' }], defaultValue: '42', fields: [{ fieldId: '10001', name: 'Dev Team', operator: '=', teams: [{ value: '42', label: 'Platform' }] }], truncated: false });
  nextPageToken = 'more';
  assert.equal((await lookup()).defaultValue, '');
  nextPageToken = undefined;
  rows = [...rows, { id: '43', value: 'Payments' }];
  assert.equal((await lookup()).defaultValue, '');
  const duplicate = await capacityAction(session(async (path) => path === '/field' ? [field, { ...field, id: 'customfield_10002' }] : { issues: [{ fields: { [field.id]: { id: '42', value: 'Platform' } } }] }), { action: 'myDevTeams' });
  assert.equal(duplicate.fieldId, '10001');
  assert.equal(duplicate.defaultValue, '42');
  assert.equal(duplicate.fields.length, 2);
});
test('Dev Team detection scans completed assigned tickets across pages', async () => {
  const field = { id: 'customfield_10001', name: 'Dev Team', schema: { type: 'option' } };
  const s = session(async (path, method, body) => {
    if (path === '/field') return [field];
    assert.equal(method, 'POST');
    const request = body as { jql: string; nextPageToken?: string };
    assert.equal(request.jql, 'assignee = currentUser() ORDER BY updated DESC');
    if (!request.nextPageToken) return { issues: [{ fields: { [field.id]: null } }], nextPageToken: 'next' };
    return { issues: [{ fields: { [field.id]: { id: '42', value: 'Platform' } } }], isLast: true };
  });
  const result = await capacityAction(s, { action: 'myDevTeams' });
  assert.equal(result.defaultValue, '42');
  assert.equal(result.truncated, false);
});

test('Capacity sync uses Jira property permissions without an assignee check', async () => {
  let remote: any = null;
  const s = session(async (_path, method = 'GET', payload) => {
    if (method === 'PUT') { remote = payload; return null; }
    return remote ? { value: remote } : null;
  });
  const value = { version: 1, revision: 'new', allocations: [row] };
  assert.deepEqual(await capacityAction(s, { action: 'sync', key: 'TEST-1', expected: null, value }), value);
});
test('sync detects remote changes and never sends a PUT on conflict', async () => {
  const calls: string[] = [];
  const value = { version: 1, revision: 'new', allocations: [row] };
  const s = session(async (_path, method = 'GET') => {
    calls.push(method);
    return { value: { ...value, revision: 'other' } };
  });
  await assert.rejects(
    capacityAction(s, {
      action: 'sync',
      key: 'TEST-1',
      expected: 'old',
      value,
    }),
    /capacity:remoteConflict/,
  );
  assert.deepEqual(calls, ['GET']);
});
test('sync creates a property, verifies it and accepts idempotent retries', async () => {
  const calls: string[] = [];
  let stored: any = null;
  const value = { version: 1, revision: 'new', allocations: [row] };
  const s = session(async (path, method = 'GET', data) => {
    calls.push(method);
    if (path.endsWith('?fields=assignee')) return { fields: { assignee: { accountId: 'u1' } } };
    if (method === 'PUT') {
      stored = data;
      return null;
    }
    if (!stored) throw new Problem(404, 'missing');
    return { value: stored };
  });
  assert.deepEqual(
    await capacityAction(s, {
      action: 'sync',
      key: 'TEST-1',
      expected: null,
      value,
    }),
    value,
  );
  assert.deepEqual(calls, ['GET', 'PUT', 'GET']);
  calls.length = 0;
  await capacityAction(s, {
    action: 'sync',
    key: 'TEST-1',
    expected: null,
    value,
  });
  assert.deepEqual(calls, ['GET']);
});
test('malformed plans and property size limits stop writes', async () => {
  const calls: string[] = [];
  const s = session(async (_path, method = 'GET') => {
    calls.push(method);
    return null;
  });
  await assert.rejects(
    capacityAction(s, {
      action: 'sync',
      key: 'TEST-1',
      expected: null,
      value: {
        version: 1,
        revision: 'r',
        allocations: [{ ...row, member: '' }],
      },
    }),
  );
  const value = {
    version: 1,
    revision: 'r',
    allocations: Array.from({ length: 40 }, (_, n) => ({
      ...row,
      id: 'a' + n,
      note: 'x'.repeat(1000),
    })),
  };
  await assert.rejects(
    capacityAction(s, { action: 'sync', key: 'TEST-1', expected: null, value }),
    /capacity:tooLarge/,
  );
  assert.deepEqual(calls, []);
});
test('Jira load pages results, maps account IDs and refuses malformed remote properties', async () => {
  let page = 0;
  const s = session(async (path) =>
    path === '/field'
      ? [
          {
            id: 'customfield_123',
            name: 'Start date',
            schema: { type: 'date' },
          },
        ]
      : {
          issues: [
            {
              key: `TEST-${++page}`,
              fields: {
                summary: 'Task',
                assignee: { accountId: 'u1', displayName: 'A' },
                status: { name: 'Open', statusCategory: { key: 'new' } },
                customfield_123: '2026-12-14',
                timeestimate: 3600,
                project: { key: 'TEST' },
                fixVersions: [{ name: 'v1' }],
              },
              properties: {
                'jira-assistant.capacity.v1':
                  page === 1 ? { version: 2 } : null,
              },
            },
          ],
          nextPageToken: page === 1 ? 'next' : undefined,
        },
  );
  const result = await capacityAction(s, {
    action: 'load',
    jql: 'project = TEST',
  });
  assert.equal(result.issues.length, 2);
  assert.equal(result.issues[0].remaining, 60);
  assert.equal(result.issues[0].start, '2026-12-14');
  assert.equal(result.issues[0].assignee.id, 'u1');
  assert.equal(Object.hasOwn(result.plans, 'TEST-1'), false);
  assert.equal(result.plans['TEST-2'], null);
  assert.deepEqual(result.warnings, ['capacity:propertyWarning']);
});
