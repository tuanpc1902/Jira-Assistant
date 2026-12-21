import assert from 'node:assert/strict';
import test from 'node:test';
import { generateAiTextWorkspace, workspaceInputValid, workspaceResponseValid, aiWorkspaceInputLimit } from '../shared/aiTextWorkspace.ts';
import { generateAiWorkspace } from '../server/aiProviders.ts';

const summaryInput = JSON.stringify([{ id: 'ticket', content: 'APP-1 Open' }, { id: 'comment-1', content: 'Blocked', date: '2026-12-21' }]);
const summary = { currentState: [{ text: 'Open', sources: ['ticket'] }], timeline: [{ text: 'Blocked', sources: ['comment-1'], date: '2026-12-21' }], decisions: [], blockers: [], nextActions: [], unknowns: ['Owner not supplied'] };
const testsInput = JSON.stringify({ requirements: 'AC1 Save input', acceptanceCriteria: ['AC1'] });
const cases = { cases: [{ id: 'TC1', source: 'AC1', priority: 'P1', preconditions: 'Open form', steps: 'Submit input', expected: 'Input saved', category: 'happy' }], assumptions: [], questions: [] };
const handoffInput = JSON.stringify({ mode: 'handoff', audience: 'end-user', sources: [{ id: 'S1', text: 'Requested save capability' }] });
const handoff = { sections: [{ title: 'Draft', items: [{ text: 'Save capability requested', kind: 'fact', sources: ['S1'] }] }] };
const jql = { jql: 'assignee = currentUser()', conditions: ['Current user'], scope: 'Assignee', dates: 'No date constraint', sort: 'No sorting', ambiguities: [], unknownFields: [] };

test('task-specific validation rejects malformed inputs and fabricated evidence', () => {
  assert.ok(workspaceInputValid('summary', summaryInput));
  assert.equal(workspaceInputValid('summary', '[null]'), false);
  assert.equal(workspaceInputValid('jql', JSON.stringify({ request: 'x'.repeat(aiWorkspaceInputLimit) })), false);
  assert.equal(workspaceInputValid('tests', JSON.stringify({ requirements: 'x', acceptanceCriteria: [null] })), false);
  assert.equal(workspaceInputValid('handoff', handoffInput.replace('end-user', 'admin')), false);
  assert.ok(workspaceResponseValid('summary', JSON.stringify(summary), summaryInput));
  assert.equal(workspaceResponseValid('summary', JSON.stringify({ ...summary, timeline: [{ ...summary.timeline[0], date: '2026-01-01' }] }), summaryInput), false);
  assert.ok(workspaceResponseValid('tests', JSON.stringify(cases), testsInput));
  assert.equal(workspaceResponseValid('tests', JSON.stringify({ ...cases, cases: [{ ...cases.cases[0], source: 'AC10' }] }), testsInput), false);
  assert.ok(workspaceResponseValid('handoff', JSON.stringify(handoff), handoffInput));
  assert.equal(workspaceResponseValid('handoff', JSON.stringify(handoff).replace('S1', 'FAKE'), handoffInput), false);
  for (const task of ['summary', 'tests', 'jql', 'handoff', 'release'] as const) assert.equal(workspaceResponseValid(task, 'Unstructured text', summaryInput), false);
});

test('web adapter uses the shared task transport, selected audience and reviewed payload', async t => {
  const oldKey = process.env.OPENAI_API_KEY, oldModel = process.env.CODEX_MODEL;
  process.env.OPENAI_API_KEY = 'mock-key'; process.env.CODEX_MODEL = 'gpt-sample';
  t.after(() => {
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.CODEX_MODEL; else process.env.CODEX_MODEL = oldModel;
  });
  let response: unknown = summary;
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: RequestInfo | URL, _init?: RequestInit) => Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(response) }] }] }));
  const dailyInput = JSON.stringify({ objective: 'Review work', audience: 'team', language: 'vi',
    sources: [{ id: 'planned-APP-1', content: 'APP-1 scheduled' }] });
  const dailyOutput = (ids: string[]) => ({
    sections: ids.map(id => ({ id, items: [{ text: 'APP-1', kind: 'fact', sources: ['planned-APP-1'] }].filter(() => id !== 'backups') })),
  });
  const fixtures = [
    ['summary', summaryInput, summary], ['tests', testsInput, cases],
    ['jql', JSON.stringify({ request: 'My assigned issues' }), jql],
    ['handoff', handoffInput, handoff], ['release', handoffInput.replace('handoff', 'release'), handoff],
    ['day-prep', dailyInput, dailyOutput(['priorities', 'backups', 'questions'])],
    ['deadline-review', dailyInput, dailyOutput(['risks', 'steps', 'questions'])],
    ['day-update', dailyInput, dailyOutput(['activity', 'next', 'blockers'])],
  ] as const;
  for (const [task, content, output] of fixtures) {
    response = output;
    const result = await generateAiWorkspace('codex', 'gpt-sample', task, content);
    assert.ok('text' in result);
    const [url, init] = fetch.mock.calls.at(-1)!.arguments;
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(init?.credentials, 'omit');
    const body = JSON.parse(String(init?.body));
    assert.equal(JSON.parse(body.input).source, content);
    assert.equal(body.store, false);
    assert.equal(body.max_output_tokens, 8192);
    if (task === 'handoff' || task === 'release') {
      assert.match(body.instructions, /Write for end users/);
      assert.doesNotMatch(body.instructions, /Provide three clearly separated/);
    }
  }
  const before = fetch.mock.callCount();
  await assert.rejects(generateAiWorkspace('codex', 'changed-model', 'summary', summaryInput), { message: 'aiProvider:configChanged' });
  assert.equal(fetch.mock.callCount(), before);
  await assert.rejects(generateAiWorkspace('codex', 'gpt-sample', 'summary', 'bad input'), { message: 'aiProvider:invalidContent' });
  assert.equal(fetch.mock.callCount(), before);
  response = { sections: [{ title: 'Unverified', items: [{ text: 'Deployed', kind: 'fact', sources: ['FAKE'] }] }] };
  await assert.rejects(generateAiWorkspace('codex', 'gpt-sample', 'handoff', handoffInput), { message: 'aiProvider:invalidResponse' });
});

test('provider failure and incomplete generation never become usable drafts', async t => {
  let status = 429;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'incomplete', output: [] }, { status }));
  assert.deepEqual(await generateAiTextWorkspace('codex', 'mock-key', 'gpt-sample', 'summary', summaryInput), { error: 'aiProvider:rateLimited' });
  status = 200;
  assert.deepEqual(await generateAiTextWorkspace('codex', 'mock-key', 'gpt-sample', 'summary', summaryInput), { error: 'aiProvider:incompleteResponse' });
});

test('workspace generation unwraps fenced JSON and returns a canonical daily draft', async t => {
  const content = JSON.stringify({ objective: 'Prepare work', audience: 'team', language: 'en',
    sources: [{ id: 'planned-APP-1', content: 'APP-1 scheduled', date: '2026-12-21' }] });
  const priority = { id: 'priorities', items: [{ text: 'Start APP-1 on 2026-12-21', kind: 'proposal', sources: ['planned-APP-1'] }] };
  let output = '\x60\x60\x60json\n' + JSON.stringify({ sections: [{ id: 'questions', items: [] }, priority] }) + '\n\x60\x60\x60';
  t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'completed',
    output: [{ type: 'message', content: [{ type: 'output_text', text: output }] }],
  }));
  const result = await generateAiTextWorkspace('codex', 'mock-key', 'gpt-sample', 'day-prep', content);
  assert.ok('text' in result);
  assert.deepEqual(JSON.parse(result.text).sections, [priority, { id: 'backups', items: [] }, { id: 'questions', items: [] }]);
  output = output.replace('2026-12-21', '2027-01-03');
  assert.deepEqual(await generateAiTextWorkspace('codex', 'mock-key', 'gpt-sample', 'day-prep', content),
    { error: 'aiProvider:invalidResponse' });
});
