import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { buildGitScript } from '../extension/gitScript.mjs';

test('Jira Git panel is one classic script built from the shared naming rules', async () => {
  const script = await buildGitScript();
  assert.doesNotThrow(() => new Function(script), 'must parse as a classic script');
  assert.doesNotMatch(script, /^\s*(import|export)\s/m);
  assert.match(script, /function gitBranchName\(/);
  assert.match(script, /function gitCommitMessage\(/);
  assert.doesNotMatch(script, /: GitTicket|type GitTicket/, 'type annotations must be stripped');
});

test('the manifest allows scripting and keeps Jira host access optional', async () => {
  const manifest = JSON.parse(await readFile(new URL('../extension/manifest.json', import.meta.url), 'utf8'));
  assert.ok(manifest.permissions.includes('scripting'));
  assert.equal(manifest.content_scripts, undefined, 'registered at runtime only after the user grants the site');
  assert.ok(manifest.optional_host_permissions.includes('https://*.atlassian.net/*'));
  assert.equal(manifest.host_permissions, undefined);
});
