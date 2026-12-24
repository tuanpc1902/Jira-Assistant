import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { chunkBudget } from './scripts/chunkBudget.mjs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const lucideClientModules = /\/node_modules\/lucide-react\/dist\/esm\/(?:Icon|context)\.mjs$/;
const clientDirective = /^((?:["']use strict["'];\r?\n)?)(["']use client["'];)(?=\r?\n|$)/;

export default defineConfig({
  // Shown at the foot of the sidebar, so a rebuilt extension can be told apart from the one before.
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_BUILT_AT__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react-runtime', test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ },
            { name: 'locale-vi', test: /[\\/]src[\\/]locales[\\/]vi[\\/]/ },
            { name: 'locale-en', test: /[\\/]src[\\/]locales[\\/]en[\\/]/ },
          ],
        },
      },
    },
  },
  plugins: [{
    name: 'jira-assistant:lucide-client-directives',
    apply: 'build',
    enforce: 'pre',
    transform: {
      filter: { id: lucideClientModules },
      handler(code) {
        // Both targets are client-only React apps; these modules need no RSC boundary.
        return code.replace(clientDirective, (_, prefix, directive) => prefix + ' '.repeat(directive.length));
      },
    },
  }, chunkBudget()],
});
