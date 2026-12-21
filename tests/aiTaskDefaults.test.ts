import assert from 'node:assert/strict';
import test from 'node:test';
import { aiChoiceModelError, parseAiTaskDefaults, resolveAiTaskChoices, aiTaskIds } from '../shared/aiTaskDefaults.ts';

const available = [{ id: 'gemini' as const, model: 'gemini-default' }, { id: 'codex' as const, model: 'gpt-default' }];

test('reads versioned non-secret defaults and rejects corrupt or unsupported data without throwing', () => {
  assert.deepEqual(parseAiTaskDefaults(null), { defaults: {}, invalid: false });
  for (const value of ['bad JSON', [], 0, { version: 2, tasks: {} }, { version: 1, tasks: [] }]) assert.equal(parseAiTaskDefaults(value).invalid, true);
  const stored = { version: 1, tasks: Object.fromEntries(aiTaskIds.map(task => [task, { id: 'codex', model: 'gpt-task', apiKey: 'must-not-persist' }])) };
  const result = parseAiTaskDefaults(stored);
  assert.equal(result.invalid, false);
  assert.equal(Object.keys(result.defaults).length, aiTaskIds.length);
  assert.equal(JSON.stringify(result).includes('must-not-persist'), false);
  assert.equal(parseAiTaskDefaults({ version: 1, tasks: { summary: { id: 'url', model: 'gpt-task' } } }).invalid, true);
  assert.equal(parseAiTaskDefaults({ version: 1, tasks: { tests: { id: 'claude', model: 'gpt-task' } } }).invalid, true);
  const mixed = parseAiTaskDefaults({ version: 1, tasks: { summary: { id: 'codex', model: 'gpt-task' }, tests: null } });
  assert.equal(mixed.invalid, true);
  assert.equal(mixed.defaults.summary?.model, 'gpt-task');
});

test('uses the task model with the configured baseline and never mutates other choices', () => {
  const result = resolveAiTaskChoices(available, { id: 'codex', model: 'gpt-task' });
  assert.equal(result.selected, 'codex');
  assert.deepEqual(result.choices[1], { id: 'codex', model: 'gpt-task', configuredModel: 'gpt-default' });
  assert.equal(available[1].model, 'gpt-default');
  assert.equal(result.choices[0].model, 'gemini-default');
});

test('missing provider or corrupt preferences require explicit choice instead of fallback', () => {
  for (const preference of [{ id: 'claude' as const, model: 'claude-task' }, { id: 'codex' as const, model: 'invalid' }]) {
    const result = resolveAiTaskChoices(available, preference);
    assert.equal(result.selected, ''); assert.equal(result.unavailable, true);
    assert.equal(result.choices.length, 2);
  }
  assert.equal(resolveAiTaskChoices(available, undefined, true).selected, '');
  assert.equal(resolveAiTaskChoices(available, undefined).selected, 'gemini');
  assert.equal(resolveAiTaskChoices([], { id: 'codex', model: 'gpt-task' }).unavailable, true);
});

test('shared baseline guard preserves existing callers and rejects stale or invalid overrides', () => {
  assert.equal(aiChoiceModelError('codex','gpt-default',undefined,'gpt-default'),undefined);
  assert.equal(aiChoiceModelError('codex','gpt-task','gpt-default','gpt-default'),undefined);
  assert.equal(aiChoiceModelError('codex','gpt-task','gpt-default','gpt-new'),'aiProvider:configChanged');
  assert.equal(aiChoiceModelError('codex','gpt-task','gpt-default',undefined),'aiProvider:configChanged');
  assert.equal(aiChoiceModelError('codex','invalid','gpt-default','gpt-default'),'aiProvider:modelFormat_codex');
});
