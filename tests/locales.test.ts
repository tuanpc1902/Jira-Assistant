import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const folder = (locale: string) => new URL(`../src/locales/${locale}/`, import.meta.url);
const read = (locale: string, file: string): Record<string, string> => JSON.parse(readFileSync(new URL(file, folder(locale)), 'utf8'));
const placeholders = (value: string) => [...new Set(value.match(/\{\w+\}/g) ?? [])].sort();

test('Vietnamese and English have the same files, keys and placeholders', () => {
  const files = readdirSync(folder('vi')).sort();
  assert.deepEqual(readdirSync(folder('en')).sort(), files);
  for (const file of files) {
    const vi = read('vi', file), en = read('en', file);
    assert.deepEqual(Object.keys(en).sort(), Object.keys(vi).sort(), file);
    for (const key of Object.keys(vi)) assert.deepEqual(placeholders(en[key]), placeholders(vi[key]), `${file}: ${key}`);
  }
});
