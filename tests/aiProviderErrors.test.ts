import assert from 'node:assert/strict';
import test from 'node:test';
import { aiTransportError, isAiModelList, requestAiProvider } from '../shared/aiProviderProbe.ts';
import { generateAiText } from '../shared/aiTextGeneration.ts';

test('reports timeout, interruption, network and HTTP failures without leaking remote body', async t => {
  assert.equal(aiTransportError(new DOMException('private-url', 'TimeoutError')), 'aiProvider:timeout');
  assert.equal(aiTransportError(new DOMException('private-url', 'AbortError')), 'aiProvider:cancelled');
  assert.equal(aiTransportError(new TypeError('private-url')), 'aiProvider:networkError');
  assert.equal(aiTransportError(new Error(), AbortSignal.abort()), 'aiProvider:timeout');
  let status = 400;
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('secret diagnostic', { status }));
  for (const [code, error] of [[400, 'invalidRequest'], [401, 'denied'], [403, 'denied'], [404, 'modelMissing'], [413, 'inputTooLarge'], [422, 'invalidRequest'], [429, 'rateLimited'], [500, 'serviceError'], [503, 'serviceError']] as const) {
    status = code;
    assert.equal(await requestAiProvider('codex', 'mock-key', '/v1/responses', {}), 'aiProvider:' + error);
  }
  assert.equal(fetch.mock.callCount(), 9);
  fetch.mock.mockImplementation(async () => { throw new DOMException('private-url', 'TimeoutError'); });
  assert.equal(await requestAiProvider('codex', 'mock-key', '/v1/responses', {}), 'aiProvider:timeout');
});

test('rejects partial, blocked and malformed generation across providers', async t => {
  let payload: unknown;
  t.mock.method(globalThis, 'fetch', async () => Response.json(payload));
  const fixtures = [
    ['gemini', 'gemini-example', { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'partial' }] } }] }, 'outputTruncated'],
    ['gemini', 'gemini-example', { promptFeedback: { blockReason: 'SAFETY' } }, 'responseBlocked'],
    ['claude', 'claude-example', { stop_reason: 'max_tokens', content: [{ type: 'text', text: 'partial' }] }, 'outputTruncated'],
    ['claude', 'claude-example', { stop_reason: 'refusal' }, 'responseBlocked'],
    ['codex', 'gpt-example', { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }, 'outputTruncated'],
    ['codex', 'gpt-example', { status: 'incomplete' }, 'incompleteResponse'],
    ['codex', 'gpt-example', { status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal' }] }] }, 'responseBlocked'],
    ['codex', 'gpt-example', { status: 'completed', output: 'not an array' }, 'invalidResponse'],
    ['codex', 'gpt-example', null, 'invalidResponse'],
  ] as const;
  for (const [id, model, body, error] of fixtures) {
    payload = body;
    assert.deepEqual(await generateAiText(id, 'mock-key', model, 'instruction', 'approved input', 100), { error: 'aiProvider:' + error });
  }
});

test('rejects unsafe model list shapes before UI rendering', () => {
  assert.ok(isAiModelList({ models: ['gpt-example'], partial: false }));
  for (const value of [null, {}, { models: [null], partial: false }, { models: ['gpt-example'], partial: 'yes' }, { models: Array(1001).fill('x'), partial: true }]) assert.equal(isAiModelList(value), false);
});
