import assert from "node:assert/strict";
import { test } from "node:test";
import { readWeeklyCache, saveWeeklyPlan } from "../src/weeklyPlanningData.ts";
import { defaultWeek, type Plan } from "../shared/capacity.ts";
import { patchCatalogIssue } from "../src/capacityCatalog.ts";

function fixture() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
  const plan: Plan = {
    version: 1,
    revision: "r1",
    members: [
      { id: "a", name: "A", group: "", week: [...defaultWeek], exceptions: {} },
    ],
    allocations: [],
    milestones: [],
    remote: {},
    dirty: [],
  };
  storage.setItem("plan", JSON.stringify(plan));
  return { data, storage, plan };
}

test("missing and corrupt plan/catalog remain distinct and never overwrite stored data", () => {
  const { data, storage } = fixture();
  assert.equal(readWeeklyCache(storage, "missing", "site").planInvalid, false);
  assert.equal(readWeeklyCache(storage, "plan", "site").catalogMissing, true);
  storage.setItem(
    "plan:catalog",
    JSON.stringify([{ key: "TEST-1", title: "Incomplete", category: "new" }]),
  );
  const snapshot = new Map(data);
  const result = readWeeklyCache(storage, "plan", "site");
  assert.equal(result.catalogInvalid, true);
  assert.deepEqual(result.catalog, []);
  assert.deepEqual(data, snapshot);
  storage.setItem("plan", "{bad");
  assert.equal(readWeeklyCache(storage, "plan", "site").planInvalid, true);
});

test("catalog validation rejects bad dates and durations and accepts a successful empty catalog", () => {
  const { storage } = fixture();
  storage.setItem("plan:catalog", "[]");
  assert.equal(readWeeklyCache(storage, "plan", "site").catalogInvalid, false);
  const row = {
    key: "TEST-1",
    title: "Test",
    category: "new",
    status: "Open",
    project: "TEST",
    parent: "",
    versions: [],
    start: "",
    due: "",
    estimate: 60,
    remaining: 60,
  };
  for (const patch of [
    { due: 12 },
    { due: "2026-02-30" },
    { remaining: -1 },
    { remaining: 0.5 },
  ]) {
    storage.setItem("plan:catalog", JSON.stringify([{ ...row, ...patch }]));
    assert.equal(readWeeklyCache(storage, "plan", "site").catalogInvalid, true);
  }
  storage.setItem("plan:catalog", JSON.stringify([row]));
  assert.equal(readWeeklyCache(storage, "plan", "site").catalog.length, 1);
});

test("save compares the complete snapshot, preserves concurrent changes, and surfaces storage failures", () => {
  const { storage, plan } = fixture();
  const raw = storage.getItem("plan");
  storage.setItem("plan", JSON.stringify({ ...plan, dirty: ["TEST-2"] }));
  assert.throws(
    () => saveWeeklyPlan(storage, "plan", raw, plan),
    /weekly:stale/,
  );
  assert.deepEqual(JSON.parse(storage.getItem("plan")!).dirty, ["TEST-2"]);
  storage.setItem("plan", raw!);
  assert.throws(
    () =>
      saveWeeklyPlan(
        {
          ...storage,
          setItem: () => {
            throw Error("quota");
          },
        },
        "plan",
        raw,
        plan,
      ),
    /quota/,
  );
  saveWeeklyPlan(storage, "plan", raw, { ...plan, revision: "r2" });
  assert.equal(JSON.parse(storage.getItem("plan")!).revision, "r2");
});

test("a changed catalog invalidates a preview even when the plan revision is unchanged", () => {
  const { storage, plan } = fixture();
  const raw = storage.getItem("plan");
  storage.setItem("plan:catalog", "[]");
  assert.throws(
    () => saveWeeklyPlan(storage, "plan", raw, plan, null),
    /weekly:stale/,
  );
  assert.equal(storage.getItem("plan"), raw);
});

test("a status change is written into the saved catalog so Weekly shows it without a Jira reload", () => {
  const { data, storage } = fixture();
  const catalog = [
    { key: "APP-1", title: "One", status: "To Do", category: "new" },
    { key: "APP-2", title: "Two", status: "To Do", category: "new" },
  ];
  data.set("plan:catalog", JSON.stringify(catalog));
  assert.equal(patchCatalogIssue(storage, "plan", "APP-1", { status: "Done", category: "done" }), true);
  const saved = JSON.parse(data.get("plan:catalog")!);
  assert.deepEqual(saved[0], { key: "APP-1", title: "One", status: "Done", category: "done" });
  assert.deepEqual(saved[1], catalog[1]);
  // Nothing to write when the value is unchanged, the ticket is unknown, or there is no catalog.
  assert.equal(patchCatalogIssue(storage, "plan", "APP-1", { status: "Done", category: "done" }), false);
  assert.equal(patchCatalogIssue(storage, "plan", "APP-9", { status: "Done", category: "done" }), false);
  assert.equal(patchCatalogIssue(storage, "other", "APP-1", { status: "Done", category: "done" }), false);
});

test("a corrupt catalog is left untouched when a status changes", () => {
  const { data, storage } = fixture();
  data.set("plan:catalog", "{not json");
  assert.equal(patchCatalogIssue(storage, "plan", "APP-1", { status: "Done", category: "done" }), false);
  assert.equal(data.get("plan:catalog"), "{not json");
  const failing = { getItem: () => JSON.stringify([{ key: "APP-1", status: "A", category: "new" }]), setItem: () => { throw new Error("quota"); } };
  assert.equal(patchCatalogIssue(failing, "plan", "APP-1", { status: "B", category: "done" }), false);
});
