import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAiJqlDraft, jqlStructuralIssue, aiJqlInstructions } from '../shared/aiJqlDraft.ts';
const base = { jql: 'project = APP AND assignee = currentUser() AND updated >= -7d ORDER BY updated DESC', conditions: ['Explicit project and current user'], scope: 'APP; current user; no team filter', dates: 'Last seven days, relative', sort: 'updated DESC', ambiguities: [], unknownFields: [] };
test('retains supplied scope, dates and sort', () => {
 assert.deepEqual(parseAiJqlDraft(JSON.stringify(base)), base);
 assert.deepEqual(parseAiJqlDraft('```json\n' + JSON.stringify(base) + '\n```'), base);
 const absolute = { ...base, jql: 'created >= "2026-12-01" AND created < "2027-01-01"', dates: 'December; exclusive January boundary', sort: 'None requested' };
 assert.deepEqual(parseAiJqlDraft(JSON.stringify(absolute)), absolute);
});
test('blocks unresolved team/status/custom fields and ambiguity', () => {
 for (const field of ['ambiguities', 'unknownFields']) for (const question of ['Which team ID and field?', 'Which exact status?', 'Which custom field ID?', 'What does recent mean?']) {
  assert.equal(parseAiJqlDraft(JSON.stringify({ ...base, [field]: [question] }))?.jql, '');
 }
 assert.match(aiJqlInstructions, /Never invent a team field/);
});
test('rejects malformed schemas, oversized data and empty explanations', () => {
 for (const value of [null, [], {}, {...base,extra:1}, {...base,conditions:[]}, {...base,dates:''}, {...base,unknownFields:[1]}, {...base,jql:'x'.repeat(10001)}, {...base,sort:'x'.repeat(2001)}]) assert.equal(parseAiJqlDraft(JSON.stringify(value)), null);
 assert.equal(parseAiJqlDraft(' '.repeat(40001)), null);
});
test('local structural check is limited and supports quoted parentheses', () => {
 assert.equal(jqlStructuralIssue('summary ~ "("'), null);
 assert.equal(jqlStructuralIssue('project = ('), 'parentheses');
 assert.equal(jqlStructuralIssue('summary ~ "oops'), 'quotes');
 assert.equal(jqlStructuralIssue(''), 'empty');
 assert.equal(jqlStructuralIssue('not valid JQL'), null);
});
