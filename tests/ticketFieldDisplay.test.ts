import assert from 'node:assert/strict';
import test from 'node:test';
import { ticketFieldDisplay } from '../src/ticketFieldDisplay.ts';
import type { Field } from '../shared/tickets.ts';

const field: Field = { id: 'customfield_1', name: 'Team', required: false, kind: 'json' };

test('shows human-readable names for structured values instead of JSON and URLs', () => {
  assert.equal(ticketFieldDisplay(field, '{"id":"12","name":"Partner Service","self":"https://jira/12"}'), 'Partner Service');
  assert.equal(ticketFieldDisplay(field, '[{"name":"Release A"},{"name":"Release B"}]'), 'Release A, Release B');
  assert.equal(ticketFieldDisplay(field, '{"child":{"value":"Team A"},"self":"https://jira/12"}'), 'child: Team A');
});
test('resolves user and multi-select display names without changing stored values', () => {
  const options = [{ id: '1', name: 'Alice' }, { id: '2', name: 'Bob' }];
  assert.equal(ticketFieldDisplay({ ...field, kind: 'user', options }, '1'), 'Alice');
  assert.equal(ticketFieldDisplay({ ...field, kind: 'multioption', options }, '["1","2"]'), 'Alice, Bob');
  assert.equal(ticketFieldDisplay({ ...field, kind: 'strings' }, '["bug","backend"]'), 'bug, backend');
});
test('handles empty and legacy malformed values without throwing during render', () => {
  assert.equal(ticketFieldDisplay(field, ''), '');
  assert.equal(ticketFieldDisplay(field, 'legacy plain value'), 'legacy plain value');
});
test('formats dates, date-times and booleans for people instead of showing raw values', () => {
  const date = ticketFieldDisplay({ ...field, kind: 'date' }, '2026-12-20', { locale: 'en-US' });
  assert.equal(date, '12/20/2026');
  const time = ticketFieldDisplay({ ...field, kind: 'datetime' }, '2026-12-20T07:30', { locale: 'en-US' });
  assert.match(time, /Dec 20, 2026/);
  assert.doesNotMatch(time, /T07/);
  assert.equal(ticketFieldDisplay({ ...field, kind: 'boolean' }, 'true', { yes: 'Yes', no: 'No' }), 'Yes');
  assert.equal(ticketFieldDisplay({ ...field, kind: 'boolean' }, '', { yes: 'Yes', no: 'No' }), '');
  assert.equal(ticketFieldDisplay({ ...field, kind: 'date' }, 'garbage'), 'garbage');
});
