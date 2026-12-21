import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';

/** One classic content script: the shared naming functions followed by the panel code. */
export async function buildGitScript() {
  const naming = stripTypeScriptTypes(await readFile(new URL('../src/gitNaming.ts', import.meta.url), 'utf8'))
    .replace(/^export /gm, '');
  const panel = await readFile(new URL('./jiraGit.js', import.meta.url), 'utf8');
  return `(() => {\n${naming}\n${panel}\n})();\n`;
}
