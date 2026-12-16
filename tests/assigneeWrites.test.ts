import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mutate, requireAssignedIssue, type JiraConnection } from '../shared/jira.ts';
import { ticketAction } from '../shared/tickets.ts';

test('checks live Jira assignment before changes, including comments, worklogs and transitions', async () => {
  let assignee: { accountId: string } | null = { accountId: 'other' };
  const writes: string[] = [];
  const session: JiraConnection = { user: { id: 'me' }, sent: new Map(), request: async (path, method = 'GET') => {
    if (method !== 'GET') { writes.push(method); return null; }
    if (path.endsWith('?fields=assignee')) return { fields: { assignee } };
    if (path.endsWith('/editmeta')) return { fields: { summary: { name: 'Summary', schema: { type: 'string' }, operations: ['set'] } } };
    if (path.endsWith('?fields=summary')) return { fields: { summary: 'Old title' } };
    if (path.includes('/transitions')) return { transitions: [{ id: '22', name: 'Review', to: { name: 'Code Review' } }] };
    if (path.endsWith('/worklog/42')) return { author: { accountId: 'me' }, updated: 'v1' };
    assert.fail(`Unexpected Jira read: ${path}`);
  } };
  const key = 'TEST-1';
  const postComment = () => ticketAction(session, { key, action: 'comment', body: 'Comment', visibilityType: '' });
  const draft = { key, action: 'create', id: '12345678-1234-4321-8765-123456789abc', seconds: 60, start: Date.now() - 60000, note: '' };
  const reviseWorklog = { ...draft, id: '42', updated: 'v1' };
  await assert.rejects(postComment(), /errors:assigneeOnly/);
  await assert.rejects(ticketAction(session, { key, action: 'fields', values: { summary: 'New title' }, original: { summary: 'Old title' } }), /errors:assigneeOnly/);
  await assert.rejects(ticketAction(session, { key, action: 'move', id: '22', values: {} }), /errors:assigneeOnly/);
  await assert.rejects(mutate(session, draft), /errors:assigneeOnly/);
  await assert.rejects(mutate(session, { ...reviseWorklog, action: 'edit' }), /errors:assigneeOnly/);
  await assert.rejects(mutate(session, { ...reviseWorklog, action: 'delete' }), /errors:assigneeOnly/);
  assert.deepEqual(writes, []);
  assignee = { accountId: 'me' };
  await postComment();
  assignee = null;
  await assert.rejects(postComment(), /errors:assigneeOnly/);
  assert.deepEqual(writes, ['POST']);
  await assert.rejects(requireAssignedIssue({ ...session, request: async () => { throw new Error('Offline'); } }, key), /errors:assigneeUnavailable/);
});
