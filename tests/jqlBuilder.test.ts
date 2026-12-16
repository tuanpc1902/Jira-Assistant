import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDevTeamToJql, buildIssueJql, emptyDevTeamFilter, validDevTeamFilter } from '../src/jqlBuilder.ts';

test('Dev Team combines with other issue filters and safely quotes Jira values', () => {
  const jql = buildIssueJql({ project: 'DEMO', assignee: 'any', assigneeText: '', status: '', issueType: 'Bug', summary: '', includeDone: false,
    devTeam: { ...emptyDevTeamFilter, value: 'Payments "Core"' } });
  assert.equal(jql, 'project = "DEMO" AND "Dev Team" = "Payments \\"Core\\"" AND issuetype = "Bug" AND statusCategory != Done ORDER BY updated DESC');
  assert.equal(addDevTeamToJql('', { value: '42', fieldId: '10001', operator: '=' }), 'cf[10001] = 42');
  assert.equal(addDevTeamToJql('', { value: 'Core', fieldId: '', operator: '~' }), '"Dev Team" ~ "Core"');
  assert.equal(validDevTeamFilter({ ...emptyDevTeamFilter, fieldId: '100] OR project = X' }), false);
});

test('capacity adds Dev Team to the whole JQL scope, preserving OR, quotes and sorting', () => {
  const base = 'project = A OR summary ~ "press \\"ORDER BY\\" now" ORDER BY priority DESC';
  const team = { ...emptyDevTeamFilter, value: 'Core' };
  assert.equal(addDevTeamToJql(base, team), '(project = A OR summary ~ "press \\"ORDER BY\\" now") AND "Dev Team" = "Core" ORDER BY priority DESC');
  assert.equal(addDevTeamToJql('ORDER BY created', team), '"Dev Team" = "Core" ORDER BY created');
  assert.equal(addDevTeamToJql(base, emptyDevTeamFilter), base);
});
