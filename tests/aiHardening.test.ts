import assert from 'node:assert/strict';
import { test } from 'node:test';
import { redactAiHostnames } from '../shared/aiContentPrivacy.ts';
import { parseAiTriage } from '../shared/aiBugTriage.ts';
import { bugRules } from '../shared/bugClassificationRules.ts';
import { findExcerpt, hasUncertainContext } from '../shared/bugEvidence.ts';
import { isGroundedInSources } from '../shared/aiGrounding.ts';
import { validateSummary } from '../shared/aiSummary.ts';
import { parseHandoverDraft } from '../shared/handoverDraft.ts';
import { parseAiTaskDefaults } from '../shared/aiTaskDefaults.ts';
import { generateAiText, setAiRetryDelay } from '../shared/aiTextGeneration.ts';

test('redaction keeps file names and code identifiers but masks hosts, emails and IPv6', () => {
  const code = 'See README.md, src/main.tsx, Node.js v1.2.3, item.value.toString(), a.b.run(), at 10:30:15, Foo::bar';
  assert.equal(redactAiHostnames(code), code);
  assert.equal(redactAiHostnames('api.payment.internal:8443/x'), '[HOST]:8443/x');
  assert.equal(redactAiHostnames('mail bob@corp.example.com.'), 'mail [EMAIL].');
  assert.equal(redactAiHostnames('fe80::1 and [::1] and 2001:db8::8a2e:370:7334'), '[HOST] and [HOST] and [HOST]');
  const once = redactAiHostnames('bob@corp.example.com svc.example.com 10.0.0.5');
  assert.equal(redactAiHostnames(once), once);
});

test('triage accepts re-wrapped excerpts and returns the exact source text', () => {
  const content = 'QA confirmed duplicate\nof APP-10 on staging.';
  const items = bugRules.map(rule => ({ key: rule.key, status: 'not_supported', reason: 'None.', evidence: '' }));
  items[0] = { ...items[0], status: 'supported', reason: 'Duplicate.', evidence: 'QA confirmed duplicate of APP-10' };
  const parsed = parseAiTriage(JSON.stringify({ assessments: items }), content);
  assert.equal(parsed?.assessments[0].evidence, 'QA confirmed duplicate\nof APP-10');
  items[0].evidence = 'invented quote';
  assert.equal(parseAiTriage(JSON.stringify({ assessments: items }), content), undefined);
});

test('uncertainty detection covers more English and Vietnamese hedges', () => {
  for (const line of ['Probably a race condition', 'Cause is unclear', 'Could not reproduce on QAT', 'Chưa rõ nguyên nhân', 'Không chắc do provider'])
    assert.equal(hasUncertainContext(line, line), true, line);
  assert.equal(hasUncertainContext('Crash at checkout', 'Crash at checkout'), false);
});

test('summary and handover reject invented keys, URLs, versions and dates', () => {
  const sources = [{ id: 'ticket', content: 'APP-1: login fails since v2.4.1' }];
  const draft = (text: string) => JSON.stringify({ currentState: [{ text, sources: ['ticket'] }], timeline: [], decisions: [], blockers: [], nextActions: [], unknowns: [] });
  assert.equal(validateSummary(draft('APP-1 fails since v2.4.1'), JSON.stringify(sources)), true);
  assert.equal(validateSummary(draft('APP-99 fails'), JSON.stringify(sources)), false);
  assert.equal(validateSummary(draft('Fixed in v2.5.0'), JSON.stringify(sources)), false);
  const handover = (text: string, kind = 'fact') => JSON.stringify({ sections: [{ title: 'S', items: [{ text, kind, sources: ['a'] }] }] });
  const list = [{ id: 'a', text: 'See https://wiki.example/x for APP-1' }];
  assert.ok(parseHandoverDraft(handover('Docs at https://wiki.example/x.'), list));
  assert.equal(parseHandoverDraft(handover('Docs at https://evil.example/y'), list), undefined);
  assert.ok(parseHandoverDraft(handover('Consider APP-7', 'suggestion'), list));
});

test('unknown task ids from a newer version do not invalidate saved defaults', () => {
  const result = parseAiTaskDefaults({ version: 1, tasks: { future: { id: 'claude', model: 'claude-x' }, summary: { id: 'claude', model: 'claude-x' } } });
  assert.equal(result.invalid, false);
  assert.equal(result.defaults.summary?.model, 'claude-x');
});

test('generation retries one transient failure and widens the Gemini budget for thinking models', async t => {
  setAiRetryDelay(0);
  const bodies: { generationConfig?: { maxOutputTokens: number } }[] = [];
  const statuses = [429, 200];
  t.mock.method(globalThis, 'fetch', async (_url: unknown, init: { body: string }) => {
    bodies.push(JSON.parse(init.body));
    const status = statuses.shift() ?? 200;
    return status === 200 ? Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'ok' }] } }] }) : new Response('', { status });
  });
  assert.deepEqual(await generateAiText('gemini', 'k', 'gemini-2.5-flash', 'i', 'x', 1000), { text: 'ok' });
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0].generationConfig?.maxOutputTokens, 3000);
  bodies.length = 0;
  await generateAiText('gemini', 'k', 'gemini-1.5-pro', 'i', 'x', 1000);
  assert.equal(bodies[0].generationConfig?.maxOutputTokens, 1000);
  statuses.push(503, 503);
  assert.deepEqual(await generateAiText('claude', 'k', 'claude-x', 'i', 'x', 10), { error: 'aiProvider:serviceError' });
});

test('hosts under real country TLDs are masked while two-label file names are kept', () => {
  assert.equal(redactAiHostnames('build.internal.sh, db.corp.rs and wiki.corp.md'), '[HOST], [HOST] and [HOST]');
  assert.equal(redactAiHostnames('run deploy.sh, main.py and README.md; foo.test.ts'), 'run deploy.sh, main.py and README.md; foo.test.ts');
  assert.equal(redactAiHostnames('Dead::beef and Foo::bar but fe80::1 and ::ffff'), 'Dead::beef and Foo::bar but [HOST] and [HOST]');
});

test('standards that look like ticket keys do not fail grounding, invented keys still do', () => {
  assert.equal(isGroundedInSources('switched export to UTF-8 and SHA-256, see ISO-8601', ['encoding changed']), true);
  assert.equal(isGroundedInSources('blocked by APP-99', ['APP-1 is open']), false);
});

test('a quote that spans lines cannot drop a negation on the line it starts in', () => {
  const content = 'Not confirmed: the cache\nis the cause';
  assert.equal(hasUncertainContext(findExcerpt(content, 'the cache is the cause')!, content), true);
  assert.equal(hasUncertainContext('is the cause', 'Confirmed.\nis the cause'), false);
});

test('a persistent transient failure is retried exactly once, then reported', async t => {
  setAiRetryDelay(0);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return new Response('', { status: 503 });
  });
  assert.deepEqual(await generateAiText('claude', 'k', 'claude-x', 'i', 'x', 10), { error: 'aiProvider:serviceError' });
  assert.equal(calls, 2);
});
