import assert from 'node:assert/strict';
import test from 'node:test';
import { suggestAiConfigName } from '../shared/aiConfigName.ts';
import { redactAiHostnames } from '../shared/aiContentPrivacy.ts';

test('host masking keeps ports, paths and versions while masking URL and bare hostnames', () => {
  const source = 'Use https://user:pass@qa.example.test:8443/search, //internal/path, api.corp and Host: build-host. Also 10.0.0.1, [::1] and localhost:8080. Version 4.2.';
  const masked = 'Use https://[HOST]:8443/search, //[HOST]/path, [HOST] and Host: [HOST]. Also [HOST], [HOST] and [HOST]:8080. Version 4.2.';
  assert.equal(redactAiHostnames(source), masked);
  assert.equal(redactAiHostnames(masked), masked);
});

test('AI name generation sends only approved text and extracts a short name across providers', async (t) => {
  const text = 'Search by Usercode on https://internal.example.test/search returns 400';
  let payload: unknown;
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: string, _init: RequestInit) => Response.json(payload));
  const cases = [
    ['gemini', 'gemini-example', 'https://generativelanguage.googleapis.com/v1beta/models/gemini-example:generateContent',
      { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'usercode-search' }] } }] }],
    ['claude', 'claude-example', 'https://api.anthropic.com/v1/messages',
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'usercode-search' }] }],
    ['codex', 'gpt-example-codex', 'https://api.openai.com/v1/responses',
      { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: 'usercode-search' }] }] }],
  ] as const;
  for (const [index, [provider, model, url, data]] of cases.entries()) {
    payload = data;
    assert.deepEqual(await suggestAiConfigName(provider, 'test-key', model, 'flag', text), { name: 'usercode-search' });
    const [destination, init] = fetch.mock.calls[index].arguments;
    const body = JSON.parse(String(init.body));
    const supplied = body.input ?? body.messages?.[0].content ?? body.contents?.[0].parts[0].text;
    assert.deepEqual(JSON.parse(supplied), { kind: 'flag', content: 'Search by Usercode on https://[HOST]/search returns 400' });
    assert.ok(!JSON.stringify(body).includes('internal.example.test'));
    assert.equal(destination, url);
    assert.equal(init.credentials, 'omit');
    assert.equal(init.redirect, 'error');
    assert.equal(body.tools, undefined);
    if (provider === 'codex') assert.equal(body.store, false);
  }
  payload = { stop_reason: 'end_turn', content: [{ type: 'text', text: 'DROP TABLE config;' }] };
  assert.deepEqual(await suggestAiConfigName('claude', 'test-key', 'claude-example', 'config', text), { error: 'aiProvider:noName' });
  const requests = fetch.mock.callCount();
  assert.deepEqual(await suggestAiConfigName('claude', 'test-key', 'claude-example', 'config', ' '), { error: 'aiProvider:invalidContent' });
  assert.equal(fetch.mock.callCount(), requests);
});
