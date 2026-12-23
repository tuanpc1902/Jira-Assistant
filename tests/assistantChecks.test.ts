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

test('rejects an explicit type that conflicts with the declared Jira key', () => {
  assert.equal(
    inferTicketConfig({
      key: 'KAN-2',
      title: '[PSBO] Add request timeout config',
      description: 'Type: config\nFlag key: ff.partner.request-timeout.enabled',
    }).type,
    '',
  );
  assert.equal(
    inferTicketConfig({
      key: 'KAN-2',
      title: '[PSBO] Add request timeout config',
      description: 'Type: flag\nConfig key: config.partner.request-timeout',
    }).type,
    '',
  );
});

test('takes the short business name, not the implementation or purpose in the summary', () => {
  const checkout = inferTicketConfig({
    key: 'KAN-3', title: '[PSBO] Enable Quick Checkout via the new payment API v2 to reduce failed payments',
  });
  assert.equal(checkout.name, 'Quick Checkout');
  assert.match(checkout.description, /payment API v2/);
  const checkoutSql = suggestConfig({ ...flag, ...checkout, kind: 'flag' });
  assert.ok('suggestion' in checkoutSql);
  assert.equal(checkoutSql.suggestion.key, 'ff.partner.quick-checkout.enabled');

  const config = inferTicketConfig({
    key: 'KAN-2', title: '[PSBO] Set request timeout to 30 seconds via deployment config', description: 'Default value: 30',
  });
  assert.equal(config.name, 'request timeout');
  const configSql = suggestConfig({ ...flag, ...config, kind: 'config' });
  assert.ok('suggestion' in configSql);
  assert.equal(configSql.suggestion.key, 'config.partner.request-timeout');
  assert.equal(inferTicketConfig({ key: 'KAN-2', title: '[PSBO] Make the request timeout configurable' }).name, 'request timeout');
  assert.equal(inferTicketConfig({ key: 'KAN-2', title: '[PSBO] Feature Flag - Quick Checkout' }).name, 'Quick Checkout');
});

test('uses an explicit key or declared name, and does not truncate an ambiguous summary into a key', () => {
  const ticket = { key: 'KAN-3', title: '[PSBO] Implement various UI updates and migrate all checkout screens before release' };
  const unclear = inferTicketConfig(ticket);
  assert.equal(unclear.name, '');
  assert.deepEqual(suggestConfig({ ...flag, ...unclear, kind: 'flag' }), { error: 'invalidName' });
  const named = inferTicketConfig({ ...ticket, description: 'Feature name: Checkout Review' });
  assert.equal(named.name, 'Checkout Review');
  const keyed = inferTicketConfig({ ...ticket, description: 'Flag key: ff.partner.order-review.enabled\nFeature name: Checkout Review' });
  assert.equal(keyed.name, 'order-review');
  assert.equal(inferTicketConfig({ ...ticket, description: 'Feature name: Checkout\nFeature name: Payments' }).name, '');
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
  assert.match(files[0].contents, /'CONFIG',\n {2}'config\./);
  assert.match(files[0].contents, /'https:\/\/example\.test\/cancel',/);
  assert.match(files[0].contents, /'IW,PSG',\n {2}NULL/);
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

test('preserves explicitly named keys and rejects a conflicting kind or scope', () => {
  const existing = 'config.partner.format-api-cancel-wager-url-v4';
  const result = suggestConfig({ ...flag, kind: 'config', name: existing, value: 'test' });
  assert.ok('suggestion' in result);
  assert.equal(result.suggestion.key, existing);
  assert.deepEqual(suggestConfig({ ...flag, name: existing }), { error: 'invalidName' });
  assert.deepEqual(suggestConfig({ ...flag, kind: 'config', name: existing, scope: 'payment', value: 'test' }),
    { error: 'keyScopeMismatch' });
  assert.deepEqual(suggestConfig({ ...flag, kind: 'config', name: 'config.partner.checkout.enabled', value: 'test' }),
    { error: 'invalidName' });
});

test('new names do not repeat the scope or flag suffix, and versions precede config resources', () => {
  const result = suggestConfig({ ...flag, name: 'psbo-partner-user-login-history-date-range-filter-v4-enabled' });
  assert.ok('suggestion' in result);
  assert.equal(result.suggestion.key, 'ff.partner.user-login-history-date-range-filter.enabled');
  const config = suggestConfig({ ...flag, kind: 'config', name: 'partner-wager-cancel-endpoint-v4', value: 'test' });
  assert.ok('suggestion' in config);
  assert.equal(config.suggestion.key, 'config.partner.wager-cancel-v4-endpoint');
});
test('comment review strips surrounding blank lines without rewriting claims or Markdown', () => {
  const input = '\n\n    indented code\nĐã kiểm thử trên UAT.\nTiếp theo: nhờ QA xác minh.  \n\n';
  assert.deepEqual(reviewComment(input), {
    suggested: '    indented code\nĐã kiểm thử trên UAT.\nTiếp theo: nhờ QA xác minh.  ',
    evidence: true, environment: true, nextStep: true,
  });
  assert.deepEqual(reviewComment('Fixed.'), { suggested: 'Fixed.', evidence: false, environment: false, nextStep: false });
});
