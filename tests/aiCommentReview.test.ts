import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewAiComment } from '../shared/aiCommentReview.ts';

test('English review uses the selected context and sends only the redacted approved draft', async (t) => {
  let message = 'I tested it on https://[HOST]/users. Please confirm.';
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: string, _init: RequestInit) =>
    Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: message }] }));
  const draft = 'I tested on https://internal.example.test/users. Please confirm.';
  const result = await reviewAiComment('claude', 'test-key', 'claude-example', 'confirmation', draft);
  assert.deepEqual(result, { text: message });
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, 'https://api.anthropic.com/v1/messages');
  assert.equal(options.credentials, 'omit');
  const body = JSON.parse(String(options.body));
  assert.match(body.system, /Preserve exactly what is or is not confirmed/);
  assert.match(body.system, /Do not add evidence, commitments, approvals/);
  assert.deepEqual(JSON.parse(body.messages[0].content), { content: 'I tested on https://[HOST]/users. Please confirm.' });
  assert.equal(body.tools, undefined);
  message = '';
  assert.deepEqual(await reviewAiComment('claude', 'test-key', 'claude-example', 'jira', draft), { error: 'aiProvider:noReview' });
  assert.deepEqual(await reviewAiComment('claude', 'test-key', 'claude-example', 'slack', '  '), { error: 'aiProvider:invalidContent' });
  assert.equal(fetch.mock.callCount(), 2);
});
