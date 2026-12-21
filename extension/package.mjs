import { copyFile, readFile, writeFile, mkdir } from 'node:fs/promises';
import { buildGitScript } from './gitScript.mjs';
const dest = new URL('../dist-extension/', import.meta.url);
for (const file of ['manifest.json', 'launch.js']) {
  await copyFile(new URL(file, import.meta.url), new URL(file, dest));
}
await writeFile(new URL('jira-git.js', dest), await buildGitScript());
for (const lang of ['vi', 'en']) {
  const labels = JSON.parse(
    await readFile(new URL(`../src/locales/${lang}/extension.json`, import.meta.url), 'utf8'),
  );
  const dir = new URL(`_locales/${lang}/`, dest);
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL('messages.json', dir),
    JSON.stringify(
      Object.fromEntries(Object.entries(labels).map(([key, message]) => [key, { message }])),
    ),
  );
}
