import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewComment } from '../src/assistantChecks.ts';
import { inferTicketConfig } from '../src/ticketConfig.ts';
import { defaultProcedure, scopeFromSummary, suggestConfig, type ConfigEnvironment } from '../src/configSuggestion.ts';

const flag = {
  kind: 'flag' as const,
  scope: '',
  name: 'partner-user-login-history-date-range-filter',
  value: '',
  valueType: 'string' as const,
  description: 'the date range filter for admin user login history.',
  issueKey: 'kan-1',
  issueSummary: '[PSBO] Add Date Range Filter to User Login History',
  environments: ['STG-ENV', 'DEV-ENV', 'QAT-ENV'] as ConfigEnvironment[],
  procedure: defaultProcedure,
};

test('infers the reference flag from Jira ticket information only', () => {
  const inferred = inferTicketConfig({ key: 'KAN-1', title: flag.issueSummary });
  assert.equal(inferred.type, 'flag');
  assert.equal(inferred.scope, 'partner');
  const result = suggestConfig({ ...flag, ...inferred, kind: 'flag' });
  assert.ok('suggestion' in result);
  assert.equal(result.suggestion.key, 'ff.partner.user-login-history-date-range-filter.enabled');
  assert.equal(inferTicketConfig({ key: 'KAN-4', title: '[PSBO] Fix typo in help text' }).type, '');
});

test('reads an explicit config value without making up a missing or conflicting value', () => {
  const ticket = { key: 'KAN-2', title: '[PSBO] Add request timeout config' };
  const config = inferTicketConfig({ ...ticket, description: 'Config key: config.partner.request-timeout\nDefault value: 0' });
  assert.equal(config.type, 'config');
  assert.equal(config.name, 'request-timeout');
  assert.equal(config.valueType, 'number');
  assert.equal(config.value, '0');
  assert.equal(inferTicketConfig({ ...ticket, description: 'Value: 20\nDefault: 30' }).value, '');
  assert.equal(inferTicketConfig({ ...ticket, description: 'Timeout is configurable.' }).value, '');
});

test('matches the legacy ON/OFF files, scope mapping, and six argument order', () => {
  const result = suggestConfig(flag);
  assert.ok('suggestion' in result);
  const { key, files, repositoryCommand } = result.suggestion;
  assert.equal(key, 'ff.partner.user-login-history-date-range-filter.enabled');
  assert.equal(scopeFromSummary(flag.issueSummary), 'partner');
  assert.deepEqual(files.map(({ path }) => path), ['feature-flag-on/KAN-1_feature-flag-on.sql', 'feature-flag-off/KAN-1_feature-flag-off.sql']);
  const expected = (value: string, description: string) => [
    '-- KAN-1', 'CALL up_dba_insert(', "  'FEATURE_FLAG',", `  '${key}',`, `  '${value}',`,
    `  '${description}',`, "  'DEV-ENV,QAT-ENV,STG-ENV',", "  'KAN-1'", ');', '',
  ].join('\n');
  assert.equal(files[0].contents, expected('ON', 'Enables the date range filter for admin user login history.'));
  assert.equal(files[1].contents, expected('OFF', 'Disables the date range filter for admin user login history.'));
  assert.match(repositoryCommand, /Test-Path -LiteralPath/);
  assert.match(repositoryCommand, /New-Item -ItemType File .* -ErrorAction Stop/);
});

test('builds one CONFIG file with a typed value and normalizes the version before the URL suffix', () => {
  const result = suggestConfig({
    ...flag, kind: 'config', name: 'format-api-cancel-wager-url-v4', description: 'Configure wager URL',
    value: 'https://example.test/cancel', issueKey: '', environments: ['IW', 'PSG'],
  });
  assert.ok('suggestion' in result);
  const { files, key } = result.suggestion;
  assert.equal(key, 'config.partner.format-api-cancel-wager-v4-url');
  assert.equal(files.length, 1);
  assert.equal(files[0].path, 'ticket/ISSUE-KEY_configure_wager_url.sql');
  assert.match(files[0].contents, /'CONFIG',\n  'config\./);
  assert.match(files[0].contents, /'https:\/\/example\.test\/cancel',/);
  assert.match(files[0].contents, /'IW,PSG',\n  NULL/);
});

test('escapes text values, validates descriptions and preserves boolean/numeric types', () => {
  const config = { ...flag, kind: 'config' as const, name: 'optional-limit', value: "team's setting", description: 'x'.repeat(115) };
  const result = suggestConfig(config);
  assert.ok('suggestion' in result);
  assert.match(result.suggestion.files[0].contents, /'team''s setting'/);
  assert.match(result.suggestion.files[0].contents, /'x{100}',/);
  for (const [valueType, value, expected] of [['number', '0', '0'], ['boolean', 'false', 'FALSE'], ['null', '', 'NULL']] as const) {
    const result = suggestConfig({ ...config, valueType, value });
    assert.ok('suggestion' in result);
    assert.ok(result.suggestion.files[0].contents.includes(`  ${expected},`));
  }
});

test('does not invent a scope or default config value', () => {
  assert.deepEqual(suggestConfig({ ...flag, issueSummary: 'A ticket without scope' }), { error: 'missingScope' });
  assert.deepEqual(suggestConfig({ ...flag, kind: 'config', value: '' }), { error: 'missingValue' });
  assert.deepEqual(suggestConfig({ ...flag, issueKey: 'invalid' }), { error: 'invalidTicket' });
  assert.deepEqual(suggestConfig({ ...flag, environments: [] }), { error: 'missingEnvironment' });
});
test('comment review strips surrounding blank lines without rewriting claims or Markdown', () => {
  const input = '\n\n    indented code\nĐã kiểm thử trên UAT.\nTiếp theo: nhờ QA xác minh.  \n\n';
  assert.deepEqual(reviewComment(input), {
    suggested: '    indented code\nĐã kiểm thử trên UAT.\nTiếp theo: nhờ QA xác minh.  ',
    evidence: true, environment: true, nextStep: true,
  });
  assert.deepEqual(reviewComment('Fixed.'), { suggested: 'Fixed.', evidence: false, environment: false, nextStep: false });
});
