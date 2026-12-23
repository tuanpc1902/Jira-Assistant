import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';

// Windows and macOS ignore letter case, so there './IssueBoard' can load 'issueBoard.ts' and break the build.
test('no two modules in a folder differ only in letter case', () => {
  for (const folder of ['src', 'shared', 'server']) {
    const names = readdirSync(new URL(`../${folder}`, import.meta.url))
      .filter((file) => /\.tsx?$/.test(file)).map((file) => file.replace(/\.tsx?$/, ''));
    const clashes = names.filter((name) => names.some((other) => other !== name && other.toLowerCase() === name.toLowerCase()));
    assert.deepEqual(clashes, [], folder);
  }
});
