import assert from "node:assert/strict";
import { test } from "node:test";
import { readCatalogMeta, saveCatalog, type CatalogMeta } from "../src/capacityPersistence.ts";

const meta = (query: string): CatalogMeta => ({ source: "jira-full", query, at: "2026-12-23T00:00:00.000Z", more: false });
function storage(failing: string) {
  const values = new Map([["plan:catalog", "old"], ["plan:catalog-meta", JSON.stringify(meta("old"))]]);
  return {
    values,
    setItem(key: string, value: string) {
      if (key === failing) throw new Error("QuotaExceededError");
      values.set(key, value);
    },
    removeItem: (key: string) => void values.delete(key),
  };
}

test("a catalog that does not fit keeps the previous catalog and its description", () => {
  const full = storage("plan:catalog");
  assert.throws(() => saveCatalog(full, "plan", [], meta("new")));
  assert.equal(full.values.get("plan:catalog"), "old");
  assert.equal(readCatalogMeta(full.values.get("plan:catalog-meta") ?? null).query, "old");
});

test("a catalog is never left with the description of another one", () => {
  const full = storage("plan:catalog-meta");
  assert.throws(() => saveCatalog(full, "plan", [], meta("new")));
  assert.equal(full.values.get("plan:catalog"), "[]");
  assert.equal(readCatalogMeta(full.values.get("plan:catalog-meta") ?? null).source, "local");
});
