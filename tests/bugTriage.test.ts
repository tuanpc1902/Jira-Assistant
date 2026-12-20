import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeBug, bugCauses, bugRootCauseField, causeFromJiraOption, containsFsLink, fsLink, fsRequired } from '../src/bugTriage.ts';

const ticket = { key: 'APP-12', title: 'Checkout issue' };
const lines = [
  'QA confirmed duplicate of APP-10.',
  'Figma is missing this state.',
  'Payment gateway status page confirms an ongoing outage.',
  'Deployment step was skipped.',
  'Issue reproduced before this change.',
  'Worked on the previous build; fails after our refactor.',
  'FS requires a warning, but it was not implemented.',
  'FS states 2%; implementation uses the wrong calculation.',
  'The UI does not match Figma.',
  'The crash was traced to a race condition.',
  'The frontend expects a string; backend returns a number.',
];

test('classifies documented evidence against all 11 rules with the agreed owner and order', () => {
  assert.deepEqual(bugCauses.map(cause => cause.owner), ['QA', 'SA', 'External', 'Infra', 'Legacy', 'DEV', 'DEV', 'DEV', 'DEV', 'DEV', 'DEV']);
  for (const [index, line] of lines.entries()) {
    assert.deepEqual(analyzeBug(ticket, line), {
      kind: 'suggested', key: bugCauses[index].key, source: 'extra', evidence: line,
    });
  }
  assert.equal(analyzeBug(ticket, [...lines].reverse().join('\n')).key, 'notBug');
  assert.equal(analyzeBug(ticket, [lines[8], lines[5]].join('\n')).key, 'regression');
  assert.equal(analyzeBug(ticket, 'FS states a 2% fee. It was not implemented correctly.').key, 'wrong');
});

test('does not assume intent, chronology, or test results when evidence is missing or conflicting', () => {
  assert.equal(analyzeBug(ticket, 'Cannot reproduce. Broken after deploy. Crash at checkout.').kind, 'uncertain');
  const evidence = `Maybe confirmed duplicate of APP-10?\n${lines[9]}`;
  assert.equal(analyzeBug(ticket, evidence).kind, 'uncertain');
  assert.equal(analyzeBug(ticket, evidence, { notBug: 'no' }).key, 'technical');
  assert.equal(analyzeBug(ticket, evidence, { notBug: 'yes' }).key, 'notBug');
  assert.equal(analyzeBug(ticket, evidence, { notBug: 'unknown' }).kind, 'uncertain');
  assert.equal(analyzeBug(ticket, [lines[4], lines[5]].join('\n')).kind, 'uncertain');
  assert.equal(analyzeBug(ticket, [lines[4], lines[5]].join('\n'), { legacy: 'no' }).key, 'regression');
});

test('reads Vietnamese and ADF evidence without losing paragraph boundaries', () => {
  const description = { type: 'doc', content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Kiểm tra giao diện.' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Xác nhận trùng ticket APP-10.' }] },
  ] };
  assert.deepEqual(analyzeBug({ ...ticket, description }, ''), {
    key: 'notBug', kind: 'suggested', source: 'ticket', evidence: 'Xác nhận trùng ticket APP-10.',
  });
});

test('recognizes the correct Jira field only for Bug to Code Review and maps the actual option labels', () => {
  const field = { id: 'customfield_10801', name: 'Bug Root Cause', kind: 'option' };
  const move = { to: 'Code Review', fields: [field] };
  assert.equal(bugRootCauseField({ kind: 'Bug' }, move), field);
  assert.equal(bugRootCauseField({ kind: 'Task' }, move), undefined);
  assert.equal(bugRootCauseField({ kind: 'Bug' }, { ...move, to: 'Done' }), undefined);
  assert.equal(bugRootCauseField({ kind: 'Bug' }, { ...move, fields: [field, { ...field, id: 'customfield_10802' }] }), undefined);
  assert.equal(causeFromJiraOption('  Wrong Implementation '), 'wrong');
  assert.equal(causeFromJiraOption('Wrong'), undefined);
  assert.deepEqual(bugCauses.filter(cause => fsRequired(cause.key)).map(cause => cause.key), ['missed', 'wrong']);
});

test('reuses an existing comment only when it references the same safe FS link', () => {
  const link = 'https://spec.example/checkout#fee';
  assert.equal(fsLink('javascript:alert(1)'), '');
  assert.equal(fsLink('https://user:pass@spec.example/checkout#fee'), '');
  assert.equal(containsFsLink(`FS: (${link}).`, link), true);
  assert.equal(containsFsLink(`${link}-other`, link), false);
  assert.equal(containsFsLink({ type: 'doc', content: [
    { type: 'text', text: 'FS section: fee', marks: [{ type: 'link', attrs: { href: link } }] },
  ] }, link), true);
});

test('does not suggest a technical cause from negated evidence', () => {
  assert.equal(analyzeBug(ticket, 'The crash was not caused by a race condition.').kind, 'uncertain');
});
