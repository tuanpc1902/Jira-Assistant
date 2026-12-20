import { defineConfig } from 'vite';

const lucideClientModules = /\/node_modules\/lucide-react\/dist\/esm\/(?:Icon|context)\.mjs$/;
const clientDirective = /^((?:["']use strict["'];\r?\n)?)(["']use client["'];)(?=\r?\n|$)/;

export default defineConfig({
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
  }],
});
