import test from 'node:test';
import assert from 'node:assert/strict';
import { ticketSuggestions } from '../src/ticketSuggestions.ts';

test('blank input shows at most six recent distinct tickets and ignores missing keys', () => {
  const issues = Array.from({ length: 8 }, (_, i) => ({
    key: `PAY-${i}`, title: `Task ${i}`, updated: `2026-12-0${i + 1}T12:00:00Z`,
  }));
  const suggestions = ticketSuggestions([...issues, { ...issues[7], key: 'pay-7', title: 'Duplicate' }, { key: '', title: 'No ticket' }], ' ');
  assert.deepEqual(suggestions.map(({ key }) => key), ['PAY-7', 'PAY-6', 'PAY-5', 'PAY-4', 'PAY-3', 'PAY-2']);
  assert.equal(suggestions[0].title, 'Task 7');
});

test('matches title or key, prioritizes an exact key, and preserves caller order without dates', () => {
  const issues = [{ key: 'PAY-10', title: 'Checkout receipt' }, { key: 'PAY-1', title: 'Checkout' }, { key: 'OPS-3', title: 'Deployment' }];
  assert.deepEqual(ticketSuggestions(issues, 'PAY-1').map(({ key }) => key), ['PAY-1', 'PAY-10']);
  assert.deepEqual(ticketSuggestions(issues, 'checkout'), issues.slice(0, 2));
  assert.deepEqual(ticketSuggestions(issues, ''), issues);
});

test('Bug Triage restricts recent, title and exact-key Jira searches to Bug', async () => {
  const { ticketSearchJql } = await import('../src/ticketSuggestions.ts');
  for (const input of ['', 'Checkout error', 'task-12']) {
    const jql = ticketSearchJql(input, true);
    assert.match(jql, /^issuetype = Bug AND /);
    assert.match(jql, /ORDER BY updated DESC$/);
  }
  assert.match(ticketSearchJql('task-12', true), /key = TASK-12/);
  assert.doesNotMatch(ticketSearchJql('task-12'), /issuetype/);
});

test('Bug ticket validation excludes Task, Story and missing types', async () => {
  const { isBugTicket } = await import('../src/ticketSuggestions.ts');
  assert.equal(isBugTicket({ kind: 'Bug' }), true);
  assert.equal(isBugTicket({ kind: ' BUG ' }), true);
  for (const kind of ['Task', 'Story', 'Sub-bug', undefined]) assert.equal(isBugTicket({ kind }), false);
});
