// ESLint has its own package here because typescript-eslint needs the JavaScript API of
// TypeScript 6, which TypeScript 7 (used by the app) no longer ships. Once typescript-eslint
// supports TypeScript 7, move these packages to the root package.json and delete this one.
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/node_modules/', 'dist/', 'dist-extension/', '.local/', '.claude/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      // Only the two classic hook rules: the others in the preset are for React Compiler, which is not used.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      // tsc already reports unknown names.
      'no-undef': 'off',
      // Jira responses are untyped by design at the API boundary.
      '@typescript-eslint/no-explicit-any': 'off',
      // Control characters are matched on purpose where pasted text is cleaned.
      'no-control-regex': 'off',
    },
  },
);
