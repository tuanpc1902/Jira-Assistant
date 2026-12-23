import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

// The extension refuses any Jira path outside its allowlist, so a shared action can work on the
// web and fail there. These tests send actions through the real extension client.
test("the extension sends the people searches used by ticket fields", async (t) => {
  const memory = new Map();
  const globals = {
    localStorage: {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => memory.set(key, value),
      removeItem: (key) => memory.delete(key),
    },
    document: { documentElement: { lang: "" } },
    location: { protocol: "chrome-extension:", hash: "" },
    chrome: { permissions: { request: async () => true } },
  };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const { pathname, search } = new URL(url);
    if (pathname === "/rest/api/3/myself") return Response.json({ accountId: "account-1", active: true });
    if (pathname.endsWith("/editmeta")) {
      const person = { required: false, schema: { type: "user" }, operations: ["set"] };
      return Response.json({ fields: {
        assignee: { ...person, name: "Assignee" },
        customfield_10010: { ...person, name: "Reviewer" },
      } });
    }
    if (pathname === "/rest/api/3/issue/APP-1") return Response.json({ key: "APP-1", fields: {} });
    calls.push(`${options.method} ${pathname}${search}`);
    return Response.json([
      { accountId: "a1", displayName: "Lan", active: true },
      { accountId: "a2", displayName: "Gone", active: false },
    ]);
  });
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
    logLevel: "silent",
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  t.after(() => vite.close());
  const { api } = await vite.ssrLoadModule("/src/model.ts");
  const { scope } = await api("connect", { site: "example.atlassian.net" });
  const find = (field) => api("ticket", { scope, key: "APP-1", action: "users", field, query: "lan & co" });

  await t.test("assignee", async () => {
    assert.deepEqual(await find("assignee"), { users: [{ id: "a1", name: "Lan" }] });
    assert.equal(calls.at(-1), "GET /rest/api/3/user/assignable/search?issueKey=APP-1&query=lan%20%26%20co&maxResults=20");
  });
  await t.test("another person field", async () => {
    assert.deepEqual(await find("customfield_10010"), { users: [{ id: "a1", name: "Lan" }] });
    assert.equal(calls.at(-1), "GET /rest/api/3/user/search?query=lan%20%26%20co&maxResults=20");
  });
});
