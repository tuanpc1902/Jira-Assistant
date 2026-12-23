import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gitBranchName, gitCheckoutCommand, gitCommitMessage, gitSlug } from '../src/gitNaming.ts';

test('branch name uses the ticket type, key and a readable slug', () => {
  assert.equal(gitBranchName({ key: 'APP-123', title: 'Checkout fails with coupon', kind: 'Bug' }), 'bugfix/APP-123-checkout-fails-with-coupon');
  assert.equal(gitBranchName({ key: 'APP-9', title: 'Add export', kind: 'Story' }), 'feature/APP-9-add-export');
  assert.equal(gitBranchName({ key: 'APP-9', title: 'Add export' }), 'feature/APP-9-add-export');
});

test('localized and renamed bug types also use bugfix/, lookalike names do not', () => {
  for (const kind of ['bug', 'Defect', 'Lỗi', 'Lỗi'.normalize('NFD'), 'Production Bug', 'Sub-bug'])
    assert.equal(gitBranchName({ key: 'APP-1', title: 'x', kind }), 'bugfix/APP-1-x', kind);
  for (const kind of ['Debug task', 'Task', ''])
    assert.equal(gitBranchName({ key: 'APP-1', title: 'x', kind }), 'feature/APP-1-x', kind);
});

test('punctuation-only and accented titles keep a plain ASCII slug', () => {
  assert.equal(gitBranchName({ key: 'APP-11', title: '!!! ???', kind: 'Task' }), 'feature/APP-11');
  assert.equal(gitBranchName({ key: 'APP-9', title: 'API: v2 /users (beta)!  ', kind: 'Task' }), 'feature/APP-9-api-v2-users-beta');
});

test('Vietnamese titles lose diacritics and the d-bar', () => {
  assert.equal(gitSlug('Sửa lỗi đăng nhập không được'), 'sua-loi-dang-nhap-khong-duoc');
  assert.equal(gitSlug('  Đơn hàng!! (mới) '), 'don-hang-moi');
});

test('long titles are cut on a word boundary and never end with a dash', () => {
  const slug = gitSlug('Implement the new payment gateway integration for recurring subscriptions');
  assert.ok(slug.length <= 50);
  assert.ok(!slug.endsWith('-'));
  assert.equal(slug, 'implement-the-new-payment-gateway-integration-for');
  assert.equal(gitSlug('a'.repeat(80)).length, 50);
});

test('titles without latin letters fall back to the key only', () => {
  assert.equal(gitBranchName({ key: 'APP-5', title: '修复登录', kind: 'Bug' }), 'bugfix/APP-5');
});

test('invalid keys produce no suggestions so nothing unsafe is shown', () => {
  const bad = { key: 'app-1; rm -rf /', title: 'x' };
  assert.equal(gitBranchName(bad), '');
  assert.equal(gitCheckoutCommand(bad), '');
  assert.equal(gitCommitMessage(bad), '');
});

test('checkout command only contains safe branch characters', () => {
  const command = gitCheckoutCommand({ key: 'APP-1', title: '"; $(touch x) `id`', kind: 'Bug' });
  assert.match(command, /^git checkout -b [A-Za-z0-9/_-]+$/);
});

test('commit subject is KEY: title within 72 characters', () => {
  assert.equal(gitCommitMessage({ key: 'APP-1', title: 'Fix  login\n error' }), 'APP-1: Fix login error');
  const long = gitCommitMessage({ key: 'APP-1', title: 'word '.repeat(40) });
  assert.ok(long.length <= 72);
  assert.ok(long.startsWith('APP-1: word'));
  assert.equal(gitCommitMessage({ key: 'APP-1', title: '   ' }), 'APP-1');
});

test('leading [Tag] labels and a trailing "Ref #KEY" do not use up the length budget', () => {
  assert.equal(
    gitBranchName({ key: 'JAD-5', title: '[Automation Testing][B2B] Implement automated test coverage for Partner Login workflow - Test extension', kind: 'Feature' }),
    'feature/JAD-5-implement-automated-test-coverage-for-partner',
  );
  assert.equal(
    gitCommitMessage({ key: 'JAD-7', title: '[Win Loss Analysis] Search by Usercode containing special characters returns 400 error - Ref #JAD-9' }),
    'JAD-7: Search by Usercode containing special characters returns 400',
  );
  assert.equal(gitCommitMessage({ key: 'JAD-5', title: 'Implement automated test coverage for Partner Login workflow - Test extension' }), 'JAD-5: Implement automated test coverage for Partner Login workflow', 'no dangling dash after cutting');
  assert.equal(gitCommitMessage({ key: 'JAD-1', title: '[Only tag]' }), 'JAD-1: [Only tag]', 'a title that is only a tag is kept');
});
