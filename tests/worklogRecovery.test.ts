import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mutate, Problem, type JiraConnection } from '../shared/jira.ts';
import { readWorkStore, submitWorklogDraft } from '../src/worklogStorage.ts';

const draft = {
  id: '12345678-1234-4321-8765-123456789abc',
  action: 'create',
  key: 'TEST-12',
  title: 'Worklog test',
  start: Date.UTC(2026, 0, 15, 9),
  seconds: 3600,
  note: '',
  synced: false,
};

function journal() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
    removeItem: (key: string) => { entries.delete(key); },
  };
}

test('damaged worklog storage does not discard valid drafts or a valid timer', () => {
  const timer = { key: draft.key, title: draft.title, start: draft.start, elapsed: 60000, running: 0 };
  assert.equal(readWorkStore(null).damaged, false);
  for (const raw of ['{incomplete', 'null', '[]', '"oops"']) {
    assert.deepEqual(readWorkStore(raw).store.logs, []);
    assert.equal(readWorkStore(raw).damaged, true);
  }
  assert.deepEqual(readWorkStore(JSON.stringify({ logs: [draft, null, { id: 7 }], timer })), {
    store: { logs: [draft], timer }, damaged: true,
  });
  assert.deepEqual(readWorkStore(JSON.stringify({ logs: {}, timer })), {
    store: { logs: [], timer }, damaged: true,
  });
  assert.equal(readWorkStore(JSON.stringify({ logs: [draft], timer })).damaged, false);
});

test('a lost Jira response resolves to the exact draft on retry after a reload, without another POST', async () => {
  let postCount = 0;
  let visible = false;
  let created: { id: string; started: string; timeSpentSeconds: number; author: { accountId: string }; properties: unknown };
  const request: JiraConnection['request'] = async (path, method, payload) => {
    if (path === '/issue/TEST-12?fields=assignee') return { fields: { assignee: { accountId: 'me' } } };
    if (method === 'POST') {
      assert.equal(path, '/issue/TEST-12/worklog?adjustEstimate=leave');
      postCount++;
      const body = payload as Pick<typeof created, 'started' | 'timeSpentSeconds' | 'properties'>;
      created = { ...body, id: '42', author: { accountId: 'me' } };
      throw new Problem(502, 'errors:offline');
    }
    assert.match(path, /^\/issue\/TEST-12\/worklog\?/);
    const params = new URLSearchParams(path.split('?')[1]);
    assert.equal(params.get('expand'), 'properties');
    assert.equal(params.get('startedAfter'), String(draft.start - 1000));
    const worklogs = [
      { ...created, id: '43', author: { accountId: 'teammate' } },
      { ...created, id: '44', properties: [] },
    ];
    assert.ok(created.properties);
    if (visible) worklogs.push(created);
    return { worklogs, total: worklogs.length };
  };
  let session: JiraConnection = { user: { id: 'me' }, sent: new Map(), request };
  const storage = journal();
  const send = (entry = draft) => submitWorklogDraft(storage, draft.id, entry,
    (attempt) => mutate(session, { ...entry, ...attempt }));
  await assert.rejects(send(), { message: 'errors:worklogUnconfirmed' });
  await assert.rejects(send(), { message: 'errors:worklogUnconfirmed' });
  session = { ...session, sent: new Map() };
  await assert.rejects(send(), { message: 'errors:worklogUnconfirmed' });
  visible = true;
  const saved = await send({ ...draft, key: 'TEST-99', start: draft.start + 60000 });
  assert.equal(saved.id, '42');
  assert.equal(saved.key, draft.key);
  assert.equal(saved.start, draft.start);
  assert.equal((await send()).id, '42');
  assert.equal(postCount, 1);
});

test('simultaneous sends share one POST; a definite rejection permits a corrected send', async () => {
  let postCount = 0;
  const session: JiraConnection = { user: { id: 'me' }, sent: new Map(), request: async (path, method) => {
    if (path === '/issue/TEST-12?fields=assignee') return { fields: { assignee: { accountId: 'me' } } };
    assert.equal(method, 'POST');
    postCount++;
    if (postCount === 1) throw new Problem(400, 'errors:worklog');
    return { id: '42', started: new Date(draft.start).toISOString(), timeSpentSeconds: draft.seconds };
  } };
  const storage = journal();
  const send = () => submitWorklogDraft(storage, draft.id, draft, (attempt) => mutate(session, { ...draft, ...attempt }));
  await assert.rejects(send(), { message: 'errors:worklog' });
  assert.equal(storage.getItem(draft.id), null);
  const [first, second] = await Promise.all([send(), mutate(session, draft)]);
  assert.equal(first.id, '42');
  assert.equal(second.id, '42');
  assert.equal(postCount, 2);
});

test('a damaged send journal never issues another create', async () => {
  const storage = journal();
  storage.setItem(draft.id, '{broken');
  await assert.rejects(submitWorklogDraft(storage, draft.id, draft, async () => {
    assert.fail('Submit must not run');
  }), { message: 'errors:worklogUnconfirmed' });
  assert.equal(storage.getItem(draft.id), '{broken');
});
