import test from 'node:test';
import assert from 'node:assert/strict';
import { newConfigDraft, changeConfigKind, resolveConfigDraft, inferConfigDraft } from '../src/assistantConfigDraft.ts';
import { defaultAssistantDefaults } from '../src/assistantConfig.ts';
import { suggestConfig } from '../src/configSuggestion.ts';

const ticket = { key: 'PAY-2', title: 'Configure request timeout', description: 'Type: config\nConfig key: config.payment.request-timeout\nDefault value: 30' };
const defaults = defaultAssistantDefaults;
function resolve(draft: ReturnType<typeof newConfigDraft>) {
  const result = resolveConfigDraft(draft, defaults, ticket);
  assert.ok('input' in result);
  return result.input;
}

test('switching from explicit NULL to Auto restores the ticket value and type', () => {
  const previous = { ...newConfigDraft(defaults, ticket.key), kind: 'config' as const, valueType: 'null' as const };
  const input = resolve(changeConfigKind(previous, ''));
  assert.equal(input.value, '30');
  assert.equal(input.valueType, 'number');
  const result = suggestConfig(input);
  assert.ok('suggestion' in result);
  assert.match(result.suggestion.files[0].contents, /\n  30,/);
});
test('explicit string type applies to an inferred value without a manual value', () => {
  const input = resolve({ ...newConfigDraft(defaults, ticket.key), valueType: 'string' });
  assert.equal(input.valueType, 'string');
  const result = suggestConfig(input);
  assert.ok('suggestion' in result);
  assert.match(result.suggestion.files[0].contents, /\n  '30',/);
});
test('explicit NULL remains supported in an effective Config', () => {
  assert.equal(resolve({ ...newConfigDraft(defaults, ticket.key), valueType: 'null' }).valueType, 'null');
});
test('Auto identifies Config before generation and missing values remain errors', () => {
  const noValue = { ...ticket, description: 'Type: config\nConfig key: config.payment.request-timeout' };
  const draft = newConfigDraft(defaults, ticket.key);
  assert.equal(inferConfigDraft(draft, noValue).type, 'config');
  const resolved = resolveConfigDraft(draft, defaults, noValue);
  assert.ok('input' in resolved);
  assert.deepEqual(suggestConfig(resolved.input), { error: 'missingValue' });
});
test('ticket reset clears identity/value overrides and clones default environments', () => {
  const draft = newConfigDraft(defaults, 'PAY-3');
  assert.equal(draft.issueKey, 'PAY-3');
  for (const field of ['kind', 'scope', 'name', 'description', 'issueSummary', 'value', 'valueType'] as const) assert.equal(draft[field], '');
  assert.notEqual(draft.environments, defaults.environments);
});
test('manual zero, boolean false and explicit number are preserved', () => {
  assert.equal(resolve({ ...newConfigDraft(defaults, ticket.key), value: '0', valueType: 'number' }).value, '0');
  const input = resolve({ ...newConfigDraft(defaults, ticket.key), value: 'false', valueType: 'boolean' });
  const result = suggestConfig(input);
  assert.ok('suggestion' in result);
  assert.match(result.suggestion.files[0].contents, /\n  FALSE,/);
});
test('blank manual name falls back to ticket and Dev Team supplies missing scope', () => {
  assert.equal(resolve({ ...newConfigDraft(defaults, ticket.key), name: '   ' }).name, 'request-timeout');
  const result = resolveConfigDraft(newConfigDraft(defaults, ticket.key), defaults, {
    ...ticket, description: 'Type: config\nConfig name: request-timeout\nDefault value: 30', devTeams: ['Payment'],
  });
  assert.ok('input' in result);
  assert.equal(result.input.scope, 'payment');
});
