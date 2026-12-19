import assert from 'node:assert/strict';
import test from 'node:test';
import { detail, type JiraConnection } from '../shared/jira.ts';

function connection(fields: unknown[], issueFields: Record<string, unknown>, failTeamFields = false) {
  const requests: string[] = [];
  const jira = {
    user: { id: 'user-1' },
    sent: new Map(),
    request: async (path: string) => {
      requests.push(path);
      if (path === '/field') return fields;
      if (path.includes('/issue/')) {
        if (failTeamFields && path.includes('customfield_')) throw new Error('field unavailable');
        return {
          key: 'ABC-1',
          fields: {
            summary: 'Payment settings',
            status: { name: 'Open', statusCategory: { key: 'new' } },
            issuetype: { name: 'Story' },
            project: { name: 'ABC' },
            ...issueFields,
          },
        };
      }
      throw new Error(`Unexpected Jira request: ${path}`);
    },
  } satisfies JiraConnection;
  return { jira, requests };
}

test('reads custom Dev Team values when the assistant requests them', async () => {
  const { jira, requests } = connection([
    { id: 'customfield_10010', name: 'Dev Team', searchable: true, schema: { type: 'string' } },
    { id: 'customfield_10011', name: 'Team', searchable: true, schema: { custom: 'com.atlassian.teams:rm-teams-custom-field-team' } },
  ], {
    customfield_10010: 'Partner Service',
    customfield_10011: { id: 'team-payment', name: 'Payment' },
  });
  const issue = await detail(jira, 'ABC-1', true) as { devTeams: string[] };
  assert.deepEqual(issue.devTeams, ['Partner Service', 'Payment']);
  assert.ok(requests.some((path) => path.startsWith('/issue/ABC-1?fields=') && path.includes('customfield_10010')));
});

test('retains ordinary ticket details when a Jira Dev Team field cannot be read', async () => {
  const { jira } = connection([
    { id: 'customfield_10010', name: 'Dev Team', searchable: true, schema: { type: 'string' } },
  ], {}, true);
  const issue = await detail(jira, 'ABC-1', true) as { key: string; devTeams?: string[] };
  assert.equal(issue.key, 'ABC-1');
  assert.deepEqual(issue.devTeams, []);
});

