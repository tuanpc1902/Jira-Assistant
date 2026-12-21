import assert from 'node:assert/strict';
import test from 'node:test';
import { applicationLogPayload, parseApplicationLogDraft, redactApplicationLog } from '../shared/aiApplicationLog.ts';
import { generateAiTextWorkspace } from '../shared/aiTextWorkspace.ts';

test('masks common log secrets before serialization and keeps citation line offsets', () => {
  const log = [
    '2026-12-21T10:30:00Z ERROR HTTP 503 requestId=req-042',
    'proxy-authorization: Digest token=secret-digest, username=private-user',
    '  continuation-secret',
    'transport Authorization: Bearer inline-secret',
    'X-API-Key: header-key DB_PASSWORD=db-secret full_name=Jane Doe',
    'Cookie: session=secret-cookie; tracking=secret-tracking',
    '{"password":"a space and \\"quote", "apiKey":"secret-key", "phoneNumber":"+66 123 456", "status":503}',
    'POST https://login:secr3t@private.example.net/api?%61pi_key=encoded-secret&mode=test',
    'email=person@example.net ip=192.168.0.50 id_token=eyJhead.payload.sig',
    '-----BEGIN PRIVATE KEY-----',
    'secret-pem-body',
    '-----END PRIVATE KEY-----',
    'at handler (app.ts:24:5)',
  ].join('\r\n');
  const masked = redactApplicationLog(log);
  for (const secret of ['secret-digest', 'private-user', 'continuation-secret', 'inline-secret', 'secret-cookie',
    'secret-tracking', 'header-key', 'db-secret', 'Jane Doe', 'a space', 'secret-key', '+66 123 456', 'secr3t', 'private.example.net',
    'encoded-secret', 'person@example.net', '192.168.0.50', 'eyJhead.payload.sig', 'secret-pem-body']) {
    assert.ok(!masked.includes(secret), secret);
  }
  assert.equal(masked.split('\r\n').length, log.split('\r\n').length);
  assert.ok(masked.includes('ERROR HTTP 503 requestId=req-042'));
  assert.ok(masked.includes('at handler (app.ts:24:5)'));
  assert.equal(redactApplicationLog(masked), masked);
});

test('withholds structured or escaped credentials, including values in context', () => {
  const log = 'ERROR first line\n"credentials": {\n  "other": "structured-secret"\n}\nERROR last line';
  const context = String.raw`embedded "{\"password\":\"escaped-secret\"}"`;
  const payload = applicationLogPayload({ log, context, language: 'vi' });
  assert.doesNotMatch(payload, /structured-secret|escaped-secret/);
  assert.equal(JSON.parse(payload).log.split('\n').length, log.split('\n').length);
  assert.equal(applicationLogPayload(JSON.parse(payload)), payload);
});

test('observations and hypotheses require evidence in the excerpt', () => {
  const input = { log: 'ERROR first\n\nstack line', context: '', language: 'en' } as const;
  const output = (lines: unknown) => JSON.stringify({ observations: [{ text: 'First error', lines }] });
  assert.ok(parseApplicationLogDraft(output([1]), input));
  for (const lines of [[], [0], [2], [4], ['1']]) assert.equal(parseApplicationLogDraft(output(lines), input), null);
});

test('shared provider transport masks the complete reviewed log payload and validates citations', async t => {
  const log = 'ERROR failed\npassword:\n  never-send-me\ncredentials={"session":"synthetic-secret"}\nCaused by: timeout';
  const content = JSON.stringify({ log, context: 'api_key=context-secret', language: 'vi',
    extra: 'must-not-be-included' });
  let output = { observations: [{ text: 'ERROR failed', lines: [1] }] };
  const fetch = t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const { source } = JSON.parse(JSON.parse(String(init?.body)).input);
    assert.equal(source, applicationLogPayload({ log, context: 'api_key=context-secret', language: 'vi' }));
    assert.doesNotMatch(source, /never-send-me|synthetic-secret|context-secret|must-not-be-included/);
    assert.match(JSON.parse(source).log, /Caused by: timeout/);
    return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(output) }] }] });
  });
  assert.ok('text' in await generateAiTextWorkspace('codex', 'mock-key', 'gpt-sample', 'application-log', content));
  output = { observations: [{ text: 'Made up', lines: [3] }] };
  assert.deepEqual(await generateAiTextWorkspace('codex', 'mock-key', 'gpt-sample', 'application-log', content),
    { error: 'aiProvider:invalidResponse' });
  assert.equal(fetch.mock.callCount(), 2);
});

test('redacts wrapped field values without changing the number of log lines', () => {
  const log = [
    '{"password":',
    '',
    '"json-sample", "status":503}',
    'password:',
    '  text value with spaces',
    'Caused by: timeout',
    'secret="multi-line',
    'quoted sample"',
    'at handler (app.ts:42)',
  ].join('\r\n');

  const masked = redactApplicationLog(log);
  assert.doesNotMatch(masked, /json-sample|text value|multi-line|quoted sample/);
  assert.match(masked, /"status":503/);
  assert.match(masked, /Caused by: timeout/);
  assert.match(masked, /at handler \(app.ts:42\)/);
  assert.equal(masked.split('\r\n').length, log.split('\r\n').length);
  assert.equal(redactApplicationLog(masked), masked);
});

test('retains adjacent diagnostics around credential arrays and nested objects', () => {
  const log = [
    'ERROR 500 credentials=',
    '{ "nested": [{ "cookie": "} bracket ] with \\"quote" }],',
    '  "sample": "mask this too" } traceId=req-42',
    'Caused by: backend timeout',
    'private_key=[{"raw":"array sample"}] at handler (app.ts:42)',
  ].join('\n');
  const masked = redactApplicationLog(log);
  assert.doesNotMatch(masked, /bracket|mask this too|array sample/);
  assert.match(masked, /^ERROR 500 credentials=\n\[REDACTED\]\n\[REDACTED\] traceId=req-42/);
  assert.match(masked, /Caused by: backend timeout/);
  assert.match(masked, /at handler \(app.ts:42\)/);
  assert.equal(masked.split('\n').length, log.split('\n').length);
  assert.equal(redactApplicationLog(masked), masked);
  assert.equal(redactApplicationLog('credentials={\n  "field":"sample"\nTAIL'), 'credentials=[REDACTED]\n[REDACTED]\n[REDACTED]');
});

test('rejects redaction-only citations and retains evidence on partially visible lines', () => {
  const input = {
    log: 'ERROR from [HOST] HTTP 503\n[REDACTED]\n"password": "[REDACTED]",\n[EMAIL] [USER]\nERROR 500 credentials=[REDACTED]',
    context: '', language: 'en',
  } as const;
  for (const lines of [[2], [3], [4], [1, 2]]) {
    assert.equal(parseApplicationLogDraft(JSON.stringify({
      observations: [{ text: 'Incident details', lines }],
    }), input), null);
  }
  assert.ok(parseApplicationLogDraft(JSON.stringify({
    hypotheses: [{ text: 'Check the first error', lines: [1, 5] }],
  }), input));
});
