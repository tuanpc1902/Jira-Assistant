import assert from 'node:assert/strict';
import test from 'node:test';
import { chunkBudget, chunkBudgetBytes } from '../scripts/chunkBudget.mjs';

function check(bundle) {
  const plugin = chunkBudget();
  plugin.generateBundle.handler.call({ error(message) { throw new Error(message); } }, {}, bundle);
}

test('allows chunks within the budget and ignores non-JavaScript assets', () => {
  check({
    entry: { type: 'chunk', fileName: 'entry.js', code: 'x'.repeat(chunkBudgetBytes) },
    style: { type: 'asset', fileName: 'app.css', source: 'x'.repeat(600000) },
  });
});

test('rejects oversized lazy chunks and identifies the file and measured size', () => {
  assert.throws(() => check({
    feature: { type: 'chunk', fileName: 'feature.js', code: 'x'.repeat(chunkBudgetBytes + 1) },
  }), /feature\.js: 450\.00 kB/);
});

test('measures UTF-8 bytes rather than JavaScript character counts', () => {
  assert.throws(() => check({
    locale: { type: 'chunk', fileName: 'locale.js', code: 'ệ'.repeat(150001) },
  }), /locale\.js/);
});

test('the budget stops a real Vite build after minification', async () => {
  const { build } = await import('vite');
  await assert.rejects(build({
    configFile: false,
    logLevel: 'silent',
    plugins: [{
      name: 'chunk-budget-fixture',
      resolveId(id) { if (id === 'budget-fixture') return '\0budget-fixture'; },
      load(id) {
        if (id === '\0budget-fixture') return 'globalThis.__budgetFixture = ' + JSON.stringify('x'.repeat(460000));
      },
    }, chunkBudget()],
    build: {
      write: false,
      minify: true,
      rolldownOptions: { input: 'budget-fixture', output: { format: 'es' } },
    },
  }), /JavaScript chunk budget exceeded/);
});
