import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewComment } from '../src/assistantChecks.ts';

test('recognizes the reported Tested/QAT/Next/STG example', () => {
  const draft = 'Tested on QAT.\nNext: deploy to STG.';
  assert.deepEqual(reviewComment(draft), { suggested: draft, evidence: true, nextStep: true, environment: true });
});
test('recognizes common test inflections and supported environment names', () => {
  for (const word of ['test', 'tests', 'tested', 'testing', 'verified', 'verification', 'evidence', 'kiểm thử', 'xác minh', 'bằng chứng']) {
    assert.equal(reviewComment(word).evidence, true, word);
  }
  for (const env of ['DEV-ENV', 'QAT-ENV', 'STG-ENV', 'IW', 'PSG', 'UAT', 'QA', 'SIT', 'staging', 'production', 'prod', 'môi trường']) {
    assert.equal(reviewComment(env).environment, true, env);
  }
});
test('recognizes action labels in both languages', () => {
  for (const label of ['Next:', 'Next step:', 'Next steps:', 'TODO:', 'To-do:', 'Follow-up:', 'Action required:', 'Tiếp theo:', 'Cần làm:', 'Vui lòng']) {
    assert.equal(reviewComment(label).nextStep, true, label);
  }
});
test('English aliases match complete words rather than substrings', () => {
  assert.equal(reviewComment('contest latest testing123').evidence, false);
  assert.equal(reviewComment('device squad stg2 psgroup kiwi').environment, false);
  assert.equal(reviewComment('nextdoor pleased methodology').nextStep, false);
});
test('reports mentions without changing or verifying negative claims', () => {
  const draft = 'Not tested on QAT.\nNext: verify.';
  const result = reviewComment(draft);
  assert.equal(result.evidence, true);
  assert.equal(result.suggested, draft);
});
test('formatting preserves CRLF, indentation, Markdown and trailing spaces within the draft', () => {
  const content = '    code\r\n- item  \r\n\r\nNext: QA review.  ';
  assert.equal(reviewComment(`\r\n \r\n${content}\r\n\r\n`).suggested, content);
  assert.equal(reviewComment(content).suggested, content);
});
test('formatting is idempotent so applying it keeps the same checklist', () => {
  const first = reviewComment('\nTested on QAT.\nNext: deploy to STG.\n');
  const second = reviewComment(first.suggested);
  assert.deepEqual(second, first);
});
