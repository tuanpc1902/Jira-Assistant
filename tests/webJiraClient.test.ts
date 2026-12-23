import assert from 'node:assert/strict';
import test from 'node:test';
import { createSession } from '../server/client.ts';

// Jira answers a property write with 200/201 and no body.
async function webSession(answer: () => Response) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => String(url).endsWith('/myself')
    ? Response.json({ accountId: 'u1', displayName: 'Tester', active: true })
    : answer();
  try {
    const session = await createSession('example.atlassian.net', 'https://example.atlassian.net/rest/api/3', async () => 'Basic x', 'token');
    return { session, restore: () => { globalThis.fetch = original; } };
  } catch (error) {
    globalThis.fetch = original;
    throw error;
  }
}

for (const property of ['jira-assistant.capacity.v1', 'jira-assistant.capacity-calendar.v1']) {
  test(`the web client accepts Jira's empty answer after writing ${property}`, async () => {
    const { session, restore } = await webSession(() => new Response(null, { status: 201 }));
    try {
      assert.equal(await session.request(`/issue/TEST-1/properties/${property}`, 'PUT', { version: 1 }), null);
    } finally { restore(); }
  });
}

test('an empty answer to any other request is still reported as a bad response', async () => {
  const { session, restore } = await webSession(() => new Response(null, { status: 200 }));
  try {
    await assert.rejects(session.request('/issue/TEST-1?fields=summary'), /errors:response/);
  } finally { restore(); }
});
