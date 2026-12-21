import assert from 'node:assert/strict';
import test from 'node:test';
import { aiProviderStatus, testAiProvider } from '../server/aiProviders.ts';
import { listAiModels } from '../shared/aiProviderProbe.ts';

test('provider checks use fixed endpoints and never return credentials', async (t) => {
  const fixtures = [
    ['gemini', 'GEMINI_API_KEY', 'GEMINI_MODEL', 'models/gemini-sample', 'https://generativelanguage.googleapis.com/v1beta/models/gemini-sample', 'x-goog-api-key'],
    ['claude', 'ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'claude-sample', 'https://api.anthropic.com/v1/models/claude-sample', 'x-api-key'],
    ['codex', 'OPENAI_API_KEY', 'CODEX_MODEL', 'gpt-sample-codex', 'https://api.openai.com/v1/models/gpt-sample-codex', 'authorization'],
  ] as const;
  let status = 200;
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: RequestInfo | URL, _init?: RequestInit) =>
    new Response('{}', { status }));
  for (const [id, key, model, modelId, endpoint, header] of fixtures) {
    const oldKey = process.env[key];
    const oldModel = process.env[model];
    t.after(() => {
      if (oldKey === undefined) delete process.env[key]; else process.env[key] = oldKey;
      if (oldModel === undefined) delete process.env[model]; else process.env[model] = oldModel;
    });
    delete process.env[key];
    await assert.rejects(testAiProvider(id), { message: 'aiProvider:notConfigured' });
    process.env[key] = 'test-credential';
    const count = fetch.mock.callCount();
    process.env[model] = id === 'claude' ? 'gpt-sample' : 'claude-sample';
    assert.equal(aiProviderStatus().find((entry) => entry.id === id)?.configured, false);
    await assert.rejects(testAiProvider(id), { message: `aiProvider:modelFormat_${id}` });
    process.env[model] = modelId;
    process.env[key] = 'invalid key';
    await assert.rejects(testAiProvider(id), { message: 'aiProvider:invalidKey' });
    assert.equal(fetch.mock.callCount(), count);
    process.env[key] = 'test-credential';
    assert.deepEqual(await testAiProvider(id), { ok: true });
    const [url, init] = fetch.mock.calls.at(-1)!.arguments;
    assert.equal(url, endpoint);
    assert.equal(new Headers(init?.headers).get(header), id === 'codex' ? 'Bearer test-credential' : 'test-credential');
    assert.equal(init?.body, undefined);
    assert.equal(init?.credentials, 'omit');
  }
  assert.ok(aiProviderStatus().every((entry) => entry.configured));
  assert.ok(!JSON.stringify(aiProviderStatus()).includes('test-credential'));
  const count = fetch.mock.callCount();
  await assert.rejects(testAiProvider('https://example.test'), { message: 'aiProvider:invalidProvider' });
  assert.equal(fetch.mock.callCount(), count);
  for (const [code, message] of [[401, 'denied'], [404, 'modelMissing'], [429, 'rateLimited'], [500, 'serviceError']] as const) {
    status = code;
    await assert.rejects(testAiProvider('codex'), { message: 'aiProvider:' + message });
  }
});

test('model discovery maps each provider response and only makes one request per approval', async (t) => {
  const fixtures = [
    ['gemini', 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
      { models: [{ name: 'models/gemini-example' }, { name: 'models/gemini-example' }, { name: 'models/../invalid' }], nextPageToken: 'next' },
      { models: ['gemini-example'], partial: true }],
    ['claude', 'https://api.anthropic.com/v1/models?limit=1000',
      { data: [{ id: 'claude-example' }], has_more: true }, { models: ['claude-example'], partial: true }],
    ['codex', 'https://api.openai.com/v1/models',
      { data: [{ id: 'gpt-example' }, { id: 'whisper-example' }] }, { models: ['gpt-example'], partial: false }],
  ] as const;
  let payload: unknown;
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: RequestInfo | URL, _init?: RequestInit) =>
    Response.json(payload));
  for (const [index, [id, endpoint, body, expected]] of fixtures.entries()) {
    payload = body;
    assert.deepEqual(await listAiModels(id, 'mock-key'), expected);
    assert.equal(fetch.mock.callCount(), index + 1);
    const [url, init] = fetch.mock.calls[index].arguments;
    assert.equal(url, endpoint);
    assert.equal(init?.body, undefined);
    assert.equal(init?.credentials, 'omit');
  }
  assert.equal(await listAiModels('gemini', 'invalid key'), 'aiProvider:invalidKey');
  assert.equal(fetch.mock.callCount(), fixtures.length);
});

test('task model overrides use the approved model and reject changed baselines before network', async t => {
  const { generateAiConfigName } = await import('../server/aiProviders.ts');
  const oldKey = process.env.OPENAI_API_KEY, oldModel = process.env.CODEX_MODEL;
  process.env.OPENAI_API_KEY = 'mock-key'; process.env.CODEX_MODEL = 'gpt-default';
  t.after(() => {
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.CODEX_MODEL; else process.env.CODEX_MODEL = oldModel;
  });
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: RequestInfo | URL, _init?: RequestInit) => Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: 'user-login-history-filter' }] }] }));
  assert.deepEqual(await generateAiConfigName('codex', 'gpt-task', 'flag', 'Filter user login history', 'gpt-default'), { name: 'user-login-history-filter' });
  assert.equal(JSON.parse(String(fetch.mock.calls[0].arguments[1]?.body)).model, 'gpt-task');
  assert.equal(fetch.mock.callCount(), 1);
  process.env.CODEX_MODEL = 'gpt-new-default';
  await assert.rejects(generateAiConfigName('codex', 'gpt-task', 'flag', 'Filter user login history', 'gpt-default'), { message: 'aiProvider:configChanged' });
  await assert.rejects(generateAiConfigName('codex', 'invalid-model', 'flag', 'Filter user login history', 'gpt-new-default'), { message: 'aiProvider:modelFormat_codex' });
  assert.equal(fetch.mock.callCount(), 1);
});
