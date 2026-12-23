import assert from 'node:assert/strict';
import { test } from 'node:test';
import { text } from '../shared/jira.ts';
import { ticketText } from '../src/bugTriage.ts';

const t = (value: string, marks?: unknown[]) => ({ type: 'text', text: value, ...(marks ? { marks } : {}) });
const p = (...content: unknown[]) => ({ type: 'paragraph', content });
const doc = (...content: unknown[]) => ({ type: 'doc', version: 1, content });

test('blocks inside panels, quotes, expands and table cells stay on separate lines', () => {
  for (const type of ['panel', 'blockquote', 'expand', 'nestedExpand', 'layoutColumn'])
    assert.equal(text(doc({ type, content: [p(t('First')), p(t('Second'))] })), 'First\nSecond', type);
  assert.equal(
    text(doc({ type: 'table', content: [{ type: 'tableRow', content: [
      { type: 'tableHeader', content: [p(t('Step'))] },
      { type: 'tableCell', content: [p(t('Open')), p(t('Save'))] },
    ] }] })),
    'Step | Open\nSave',
  );
});

test('an expand keeps its title', () => {
  assert.equal(text(doc({ type: 'expand', attrs: { title: 'Server log' }, content: [p(t('HTTP 500'))] })), 'Server log\nHTTP 500');
});

test('checklist items keep their state, one per line', () => {
  assert.equal(
    text(doc({ type: 'taskList', content: [
      { type: 'taskItem', attrs: { state: 'DONE' }, content: [t('Coupon applied')] },
      { type: 'taskItem', attrs: { state: 'TODO' }, content: [t('Gift card applied')] },
    ] })),
    '[x] Coupon applied\n[ ] Gift card applied',
  );
});

test('status, emoji, date and card nodes keep their visible text', () => {
  assert.equal(
    text(p(
      { type: 'status', attrs: { text: 'READY' } }, t(' '),
      { type: 'emoji', attrs: { shortName: ':tada:', text: '🎉' } }, t(' '),
      { type: 'emoji', attrs: { shortName: ':custom:' } }, t(' '),
      { type: 'date', attrs: { timestamp: '1766448000000' } },
    )),
    'READY 🎉 :custom: 2025-12-23',
  );
  assert.equal(text({ type: 'blockCard', attrs: { url: 'https://example.com/spec' } }), 'https://example.com/spec');
  assert.equal(text({ type: 'date', attrs: { timestamp: 'soon' } }), '');
});

test('a hidden link address is left out, because this text is also sent to AI providers', () => {
  assert.equal(text(p(t('the spec', [{ type: 'link', attrs: { href: 'https://internal.example.com/spec' } }]))), 'the spec');
});

test('plain worklog notes read exactly as before', () => {
  assert.equal(text(doc(p(t('Fix login')), p(t('Review'), { type: 'hardBreak' }, t('Deploy')))), 'Fix login\nReview\nDeploy');
  assert.equal(text(null), '');
  assert.equal(text('already text'), 'already text');
});

test('bug triage reads tickets with the same rules', () => {
  const value = doc({ type: 'panel', content: [p(t('A')), p(t('B'))] }, { type: 'taskList', content: [{ type: 'taskItem', attrs: { state: 'TODO' }, content: [t('C')] }] });
  assert.equal(ticketText(value), text(value));
  assert.equal(ticketText(42), '');
});
