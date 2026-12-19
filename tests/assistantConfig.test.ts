import assert from 'node:assert/strict';
import test from 'node:test';
import {
  defaultAssistantDefaults,
  readAssistantDefaults,
  readAssistantHistory,
  scopeFromTeamValues,
} from '../src/assistantConfig.ts';

test('ships editable team-to-scope defaults and matches team values case-insensitively', () => {
  assert.equal(scopeFromTeamValues(['partner service'], defaultAssistantDefaults.teamScopes), 'partner');
  assert.equal(scopeFromTeamValues(['PAYMENT'], defaultAssistantDefaults.teamScopes), 'payment');
  assert.equal(scopeFromTeamValues(['Unknown'], defaultAssistantDefaults.teamScopes), '');
});

test('does not guess when multiple matched Dev Teams map to different scopes', () => {
  assert.equal(scopeFromTeamValues(['Partner Service', 'Payment'], defaultAssistantDefaults.teamScopes), '');
  assert.equal(scopeFromTeamValues(['Partner Service'], [
    { team: 'Partner Service', scope: 'partner' },
    { team: 'partner service', scope: 'payments' },
  ]), '');
});

test('normalizes saved defaults and keeps an unfinished team mapping editable', () => {
  const value = readAssistantDefaults(JSON.stringify({
    version: 1,
    environments: ['PSG', 'unknown'],
    procedure: 'custom.procedure',
    teamScopes: [{ team: ' New Team ', scope: ' new-scope ' }, { team: '', scope: '' }],
  }));
  assert.deepEqual(value.environments, ['PSG']);
  assert.equal(value.procedure, 'custom.procedure');
  assert.deepEqual(value.teamScopes, [{ team: 'New Team', scope: 'new-scope' }, { team: '', scope: '' }]);
});

test('ignores malformed or incomplete local history records', () => {
  assert.deepEqual(readAssistantHistory('{broken'), []);
  assert.deepEqual(readAssistantHistory(JSON.stringify([{ id: 'bad', input: {}, suggestion: {} }])), []);
});
