import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

for (const mode of ['web', 'extension']) test(`provider runtime smoke with ${mode} storage and VI/EN server rendering`, async t => {
  const setGlobal = (name, value) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => { if (original) Object.defineProperty(globalThis, name, original); else delete globalThis[name]; });
  };
  const memory = new Map();
  const extensionLocal = new Map([['ja-ai-provider:codex', 'gpt-default']]);
  const extensionSession = new Map([['ja-ai-provider:codex', 'mock-session-key']]);
  const area = map => ({
    get: async keys => Object.fromEntries((Array.isArray(keys) ? keys : [keys]).filter(key => map.has(key)).map(key => [key, map.get(key)])),
    set: async values => { for (const [key, value] of Object.entries(values)) map.set(key, value); },
    remove: async key => map.delete(key),
  });
  setGlobal('localStorage', { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) });
  setGlobal('document', { documentElement: { lang: '' } });
  setGlobal('location', { protocol: mode === 'extension' ? 'chrome-extension:' : 'http:', hash: '' });
  setGlobal('window', new EventTarget());
  let approvals = 0;
  setGlobal('chrome', {
    storage: { local: area(extensionLocal), session: area(extensionSession) },
    permissions: { request: async () => { approvals++; return true; } },
  });
  const network = t.mock.method(globalThis, 'fetch', async () => Response.json([{ id: 'codex', model: 'gpt-default', configured: true, hasKey: true }]));
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const client = await vite.ssrLoadModule('/src/aiProviderClient.ts');
    const { AiProviderSettings } = await vite.ssrLoadModule('/src/AiProviderSettings.tsx');
    const { AiProviderStatus } = await vite.ssrLoadModule('/src/AiProviderStatus.tsx');
    const { setLanguage } = await vite.ssrLoadModule('/src/i18n.ts');
    for (const locale of ['vi', 'en']) {
      setLanguage(locale);
      const html = renderToStaticMarkup(createElement(AiProviderSettings));
      assert.ok(html.includes('role="tablist"'));
      assert.ok(html.includes('ai-task-defaults'));
      assert.ok(!html.includes('mock-session-key'));
      for (const props of [{ dirty: true, configured: false }, { dirty: false, configured: true, check: { model: 'gpt-' + 'long-model-'.repeat(12), at: Date.UTC(2026, 11, 21) } }]) {
        const status = renderToStaticMarkup(createElement(AiProviderStatus, props));
        assert.ok(status.includes('role="status"'));
        assert.ok(!status.includes('aiProvider:'));
      }
    }
    const defaults = { summary: { id: 'codex', model: 'gpt-summary', key: 'must-not-save' } };
    await client.saveAiTaskDefaults(defaults);
    const serialized = mode === 'web' ? memory.get('ja-ai-task-defaults-v1') : JSON.stringify(extensionLocal.get('ja-ai-task-defaults-v1'));
    assert.ok(!serialized.includes('must-not-save'));
    const resolved = await client.configuredTaskChoices('summary');
    assert.equal(resolved.selected, 'codex');
    assert.equal(resolved.choices[0].model, 'gpt-summary');
    assert.equal(resolved.choices[0].configuredModel, 'gpt-default');
    assert.equal(approvals, 0);
    if (mode === 'extension') {
      assert.equal(await client.approvedExtensionProvider(resolved.choices[0]), 'mock-session-key');
      assert.equal(approvals, 1);
      extensionLocal.set('ja-ai-provider:codex', 'gpt-changed');
      await assert.rejects(client.approvedExtensionProvider(resolved.choices[0]), { message: 'aiProvider:configChanged' });
      extensionSession.clear();
      const unavailable = await client.configuredTaskChoices('summary');
      assert.equal(unavailable.selected, ''); assert.equal(unavailable.unavailable, true);
      assert.equal(network.mock.callCount(), 0);
      globalThis.chrome.storage = undefined;
      await assert.rejects(client.readAiTaskDefaults(), { message: 'aiProvider:storageUnavailable' });
    } else {
      memory.set('ja-ai-task-defaults-v1', '{invalid');
      const unavailable = await client.configuredTaskChoices('summary');
      assert.equal(unavailable.selected, ''); assert.equal(unavailable.unavailable, true);
      assert.equal(memory.get('ja-ai-task-defaults-v1'), '{invalid');
      t.mock.method(globalThis.localStorage, 'setItem', () => { throw new Error('quota exceeded'); });
      await assert.rejects(client.saveAiTaskDefaults({}), /quota exceeded/);
    }
  } finally { await vite.close(); }
});
