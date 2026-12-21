import test from 'node:test';
import assert from 'node:assert/strict';
import { ticketAction } from '../shared/tickets.ts';
import type { JiraConnection } from '../shared/jira.ts';

const originalDoc = { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Keep formatting', marks: [{ type: 'strong' }] }] }] };
function session() {
  const values: Record<string, unknown> = {
    assignee: { accountId: 'u1', displayName: 'Alice' },
    labels: ['one', 'two'], customfield_1: 12, customfield_2: true,
    customfield_3: [{ id: 'a' }], description: originalDoc,
  };
  const meta: Record<string, unknown> = Object.fromEntries(Object.keys(values).map((id) => [id, {
    name: id, operations: ['set'], schema: { type: ({ assignee: 'user', labels: 'array', customfield_1: 'number', customfield_2: 'boolean', customfield_3: 'array', description: 'string' } as Record<string,string>)[id], ...(id === 'labels' ? { items: 'string' } : {}) },
    ...(id === 'customfield_3' ? { allowedValues: [{ id: 'a', value: 'A' }, { id: 'b', value: 'B' }] } : {}),
  }]));
  const writes: unknown[] = [];
  const connection: JiraConnection = { user: { id: 'me' }, sent: new Map(), request: async (path, method = 'GET', payload) => {
    if (method !== 'GET') { writes.push(payload); return null; }
    if (path.endsWith('/editmeta')) return { fields: meta };
    if (path.includes('?fields=')) return { fields: values };
    if (path.includes('/transitions')) return { transitions: [] };
    if (path.includes('/comment')) return { comments: [], total: 0 };
    if (path.includes('/user/assignable/search')) return [{ accountId: 'u2', displayName: 'Bob', active: true }];
    assert.fail(path);
  } };
  return { connection, writes };
}

test('exposes metadata user, labels, arbitrary custom number, boolean, multi-select and structured description', async () => {
  const { connection } = session();
  const result = await ticketAction(connection, { key: 'PAY-1', action: 'options' });
  assert.deepEqual(result.fields.map((field) => field.kind), ['user', 'strings', 'number', 'boolean', 'multioption', 'json']);
  assert.equal(result.values.assignee, 'u1');
  assert.equal(result.values.description, JSON.stringify(originalDoc));
});

test('encodes users and collections with exact Jira shapes and preserves ADF', async () => {
  const { connection, writes } = session();
  const options = await ticketAction(connection, { key: 'PAY-1', action: 'options' });
  const values = { assignee: 'u2', labels: '["one","three"]', customfield_1: '20', customfield_2: 'false', customfield_3: '["b"]', description: JSON.stringify(originalDoc) };
  await ticketAction(connection, { key: 'PAY-1', action: 'fields', original: options.values, values });
  assert.deepEqual(writes, [{ fields: { assignee: { accountId: 'u2' }, labels: ['one', 'three'], customfield_1: 20, customfield_2: false, customfield_3: [{ id: 'b' }], description: originalDoc } }]);
});

test('rejects unknown choices, malformed JSON and stale snapshots before writing', async () => {
  const { connection, writes } = session();
  const options = await ticketAction(connection, { key: 'PAY-1', action: 'options' });
  for (const values of [{ customfield_3: '["unknown"]' }, { description: '{bad' }]) {
    await assert.rejects(ticketAction(connection, { key: 'PAY-1', action: 'fields', original: options.values, values }));
  }
  await assert.rejects(ticketAction(connection, { key: 'PAY-1', action: 'fields', original: { assignee: 'stale' }, values: { assignee: 'u2' } }));
  assert.equal(writes.length, 0);
});

test('user suggestions are read-only and field metadata is checked', async () => {
  const { connection, writes } = session();
  assert.deepEqual(await ticketAction(connection, { key: 'PAY-1', action: 'users', field: 'assignee', query: 'Bob' }), { users: [{ id: 'u2', name: 'Bob' }] });
  await assert.rejects(ticketAction(connection, { key: 'PAY-1', action: 'users', field: 'labels', query: 'Bob' }));
  assert.equal(writes.length, 0);
});

test('keeps the current single and multi choice readable when Jira omits it from allowed values', async () => {
  const connection: JiraConnection = { user: { id: 'me' }, sent: new Map(), request: async (path) => {
    if (path.endsWith('/editmeta')) return { fields: {
      priority: { name: 'Priority', operations: ['set'], schema: { type: 'priority' }, allowedValues: [{ id: '1', name: 'High' }] },
      customfield_9: { name: 'Teams', operations: ['set'], schema: { type: 'array' }, allowedValues: [{ id: 't1', value: 'A' }] },
      customfield_8: { name: 'Odd', operations: ['set'], schema: { type: 'string' } },
    } };
    if (path.includes('?fields=')) return { fields: { priority: { id: '3', name: 'Low' }, customfield_9: [{ id: 't2', value: 'B' }], customfield_8: { nested: true } } };
    if (path.includes('/transitions')) return { transitions: [] };
    if (path.includes('/comment')) return { comments: [], total: 0 };
    assert.fail(path);
  } };
  const result = await ticketAction(connection, { key: 'PAY-1', action: 'options' });
  const byId = Object.fromEntries(result.fields.map((field) => [field.id, field]));
  assert.deepEqual(byId.priority.options, [{ id: '1', name: 'High' }, { id: '3', name: 'Low' }]);
  assert.deepEqual(byId.customfield_9.options, [{ id: 't1', name: 'A' }, { id: 't2', name: 'B' }]);
  assert.equal(result.values.customfield_8, '');
});
