import test from 'node:test';
import assert from 'node:assert/strict';
import {
  available,
  booked,
  dates,
  defaultWeek,
  fit,
  level,
  percent,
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
test('finds Dev Team on the current user’s open tickets and never defaults to an ambiguous team', async () => {
  const field = { id: 'customfield_10001', name: 'Dev Team', searchable: true, schema: { type: 'option' } };
  let rows: unknown[] = [{ id: '42', value: 'Platform' }, { id: '42', value: 'Platform' }, null];
  let nextPageToken: string | undefined;
  const s = session(async (path, method, payload) => {
    if (path === '/field') return [field];
    assert.equal(path, '/search/jql');
    assert.equal(method, 'POST');
    assert.equal((payload as { jql: string }).jql, 'assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC');
    return { issues: rows.map(value => ({ fields: { [field.id]: value } })), nextPageToken };
  });
  const lookup = () => capacityAction(s, { action: 'myDevTeams' });
  assert.deepEqual(await lookup(), { fieldId: '10001', operator: '=', teams: [{ value: '42', label: 'Platform' }], defaultValue: '42' });
  nextPageToken = 'more';
  assert.equal((await lookup()).defaultValue, '');
  nextPageToken = undefined;
  rows = [...rows, { id: '43', value: 'Payments' }];
  assert.equal((await lookup()).defaultValue, '');
  assert.equal(await capacityAction(session(async () => [field, { ...field, id: 'customfield_10002' }]), { action: 'myDevTeams' }), null);
});

test('only the current assignee can publish Capacity data to Jira', async () => {
  const denied = session(async (path, method = 'GET') => {
    assert.equal(method, 'GET');
    return path.endsWith('?fields=assignee') ? { fields: { assignee: { accountId: 'other' } } } : null;
  });
  await assert.rejects(capacityAction(denied, { action: 'sync', key: 'TEST-1', expected: null, value: { version: 1, revision: 'new', allocations: [row] } }), /errors:assigneeOnly/);
  await assert.rejects(capacityAction(denied, { action: 'calendar-sync', key: 'TEST-1', expected: null, value: { version: 1, revision: 'new', members: [], milestones: [], deliveredStatuses: [] } }), /errors:assigneeOnly/);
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
  assert.deepEqual(calls, ['GET', 'GET', 'PUT', 'GET']);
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
