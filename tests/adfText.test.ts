import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adfToPlainText, descriptionPlainText, plainTextToAdf } from '../src/adfText.ts';

test('plain paragraphs round-trip with blank lines and hard breaks', () => {
  const text = 'First line\nsecond line\n\nNext paragraph';
  const adf = plainTextToAdf(text);
  assert.equal(adfToPlainText(JSON.parse(adf)), text);
  assert.equal(JSON.parse(adf).content.length, 2);
});

test('empty or whitespace text clears the field', () => {
  assert.equal(plainTextToAdf(''), '');
  assert.equal(plainTextToAdf(' \n\n '), '');
  assert.equal(descriptionPlainText(''), '');
});

test('formatted documents are not editable as plain text', () => {
  const bold = { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'strong' }] }] }] };
  const list = { type: 'doc', version: 1, content: [{ type: 'bulletList', content: [] }] };
  assert.equal(adfToPlainText(bold), null);
  assert.equal(adfToPlainText(list), null);
  assert.equal(descriptionPlainText('{not json'), null);
});

test('empty paragraphs are ignored when reading', () => {
  const doc = { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }, { type: 'paragraph' }] };
  assert.equal(adfToPlainText(doc), 'Hi');
});
