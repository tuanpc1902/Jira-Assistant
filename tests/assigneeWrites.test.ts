import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mutate, type JiraConnection } from '../shared/jira.ts';
import { ticketAction } from '../shared/tickets.ts';

test('issue writes rely on Jira permissions, not current assignee', async () => {
  const writes: string[] = [];
  const session: JiraConnection = { user: { id: 'me' }, sent: new Map(), request: async (path, method = 'GET') => {
    if (method !== 'GET') { writes.push(`${method} ${path}`); return path.includes('/worklog') && method !== 'DELETE' ? { id: '43', started: new Date().toISOString(), timeSpentSeconds: 60, author: { accountId: 'me' } } : null; }
    if (path.endsWith('/editmeta')) return { fields: { summary: { name: 'Summary', schema: { type: 'string' }, operations: ['set'] } } };
    if (path.endsWith('?fields=summary')) return { fields: { summary: 'Old title' } };
    if (path.includes('/transitions')) return { transitions: [{ id: '22', name: 'Review', to: { name: 'Code Review' } }] };
    if (path.endsWith('/worklog/42')) return { author: { accountId: 'me' }, updated: 'v1' };
    assert.fail(`Unexpected Jira read: ${path}`);
  } };
  const key = 'TEST-1';
  await ticketAction(session, { key, action: 'comment', body: 'Comment', visibilityType: '' });
  await ticketAction(session, { key, action: 'fields', values: { summary: 'New title' }, original: { summary: 'Old title' } });
  await ticketAction(session, { key, action: 'move', id: '22', values: {} });
  const draft = { key, action: 'create', id: '12345678-1234-4321-8765-123456789abc', seconds: 60, start: Date.now() - 60000, note: '' };
  await mutate(session, draft);
  await mutate(session, { ...draft, id: '42', action: 'edit', updated: 'v1' });
  await mutate(session, { ...draft, id: '42', action: 'delete', updated: 'v1' });
  assert.equal(writes.length, 6);
  assert.ok(writes.some(write => write.startsWith('DELETE ')));
});
