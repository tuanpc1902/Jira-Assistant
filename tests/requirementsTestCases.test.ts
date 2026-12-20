import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTestCaseDraft, uncoveredAcceptanceCriteria, exportTestCases } from '../shared/requirementsTestCases.ts';
const item = { id: 'TC1', source: 'AC1', priority: 'P1', preconditions: '', steps: 'Open\nSubmit', expected: 'Saved', category: 'happy' as const };
test('rejects malformed and duplicate cases', () => {
  for (const cases of [[{ ...item, expected: null }], [item, item], [{ ...item, category: 'other' }]]) assert.throws(() => parseTestCaseDraft(JSON.stringify({ cases, assumptions: [], questions: [] })));
});
test('coverage uses exact references and requires an expected outcome', () => {
  assert.deepEqual(uncoveredAcceptanceCriteria(['AC1', 'AC10'], [item]), ['AC10']);
  assert.deepEqual(uncoveredAcceptanceCriteria(['AC1'], [{ ...item, expected: '' }]), ['AC1']);
});
test('exports escape spreadsheet formulas, quotes, markup and multiline text', () => {
  const cases = [{ ...item, id: '=SUM(1)', expected: '<script>|"ok"\nnext' }];
  assert.ok(exportTestCases(cases, 'csv').includes('"\'=SUM(1)"'));
  assert.ok(exportTestCases(cases, 'csv').includes('""ok""'));
  assert.ok(exportTestCases(cases, 'markdown').includes('&lt;script&gt;&#124;"ok"<br>next'));
});
