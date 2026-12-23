import assert from "node:assert/strict";
import { test } from "node:test";
import { dayWrapUp } from "../src/worklogWrapUpData.ts";

const hour = 3600;
const base = {
  date: "2026-12-21",
  today: "2026-12-21",
  capacityMinutes: 480,
  allocations: [] as { issue: string; minutes: number }[],
  titles: {} as Record<string, string>,
  logs: [] as { key: string; seconds: number; synced: boolean }[],
  logsKnown: true,
};

test("suggests the planned time that is neither logged nor already drafted", () => {
  const result = dayWrapUp({
    ...base,
    allocations: [{ issue: "APP-1", minutes: 240 }],
    titles: { "APP-1": "Login fix" },
    logs: [
      { key: "APP-1", seconds: hour, synced: true },
      { key: "APP-1", seconds: hour, synced: false },
    ],
  });
  assert.equal(result.status, "ready");
  assert.deepEqual(result.suggestions, [{ key: "APP-1", title: "Login fix", seconds: 2 * hour }]);
});

test("a fully covered plan produces no suggestion, and sub-minute leftovers are ignored", () => {
  assert.deepEqual(
    dayWrapUp({ ...base, allocations: [{ issue: "APP-1", minutes: 120 }], logs: [{ key: "APP-1", seconds: 2 * hour, synced: true }] }).suggestions,
    [],
  );
  assert.deepEqual(
    dayWrapUp({ ...base, allocations: [{ issue: "APP-1", minutes: 60 }], logs: [{ key: "APP-1", seconds: hour - 30, synced: true }] }).suggestions,
    [],
  );
});

test("several allocations for one ticket add up; unplanned logged tickets never become suggestions", () => {
  const result = dayWrapUp({
    ...base,
    allocations: [
      { issue: "APP-2", minutes: 60 },
      { issue: "APP-1", minutes: 30 },
      { issue: "APP-1", minutes: 90 },
    ],
    titles: { "APP-1": "One" },
    logs: [{ key: "APP-9", seconds: 5 * hour, synced: true }],
  });
  assert.deepEqual(result.suggestions, [
    { key: "APP-1", title: "One", seconds: 2 * hour },
    { key: "APP-2", title: "APP-2", seconds: hour },
  ]);
});

test("missing time is capacity minus logged time; unsent drafts are shown but do not reduce it", () => {
  const result = dayWrapUp({
    ...base,
    logs: [
      { key: "APP-1", seconds: 3 * hour, synced: true },
      { key: "APP-2", seconds: 2 * hour, synced: false },
    ],
  });
  assert.equal(result.loggedSeconds, 3 * hour);
  assert.equal(result.draftSeconds, 2 * hour);
  assert.equal(result.missingSeconds, 5 * hour);
  assert.equal(dayWrapUp({ ...base, logs: [{ key: "APP-1", seconds: 9 * hour, synced: true }] }).missingSeconds, 0);
});

test("without a capacity the gap is unknown, but suggestions still work", () => {
  const result = dayWrapUp({ ...base, capacityMinutes: null, allocations: [{ issue: "APP-1", minutes: 60 }] });
  assert.equal(result.missingSeconds, null);
  assert.equal(result.suggestions.length, 1);
});

test("unknown logs are never treated as zero logged hours", () => {
  const result = dayWrapUp({ ...base, logsKnown: false, allocations: [{ issue: "APP-1", minutes: 60 }] });
  assert.equal(result.status, "unknown");
  assert.equal(result.loggedSeconds, null);
  assert.equal(result.missingSeconds, null);
  assert.deepEqual(result.suggestions, []);
});

test("a day after today has nothing to wrap up", () => {
  const result = dayWrapUp({ ...base, date: "2026-12-22", allocations: [{ issue: "APP-1", minutes: 60 }] });
  assert.equal(result.status, "future");
  assert.deepEqual(result.suggestions, []);
});

import { myDayPlan } from "../src/worklogWrapUpData.ts";

const plan = {
  version: 1,
  revision: "r1",
  members: [
    { id: "u1", name: "Me", group: "", week: [0, 480, 480, 480, 480, 480, 0], exceptions: { "2026-12-23": { minutes: 240, reason: "half day" } } },
    { id: "u2", name: "Other", group: "", week: [0, 480, 480, 480, 480, 480, 0], exceptions: {} },
  ],
  allocations: [
    { id: "a1", issue: "APP-1", member: "u1", date: "2026-12-21", minutes: 120, note: "" },
    { id: "a2", issue: "APP-2", member: "u2", date: "2026-12-21", minutes: 60, note: "" },
    { id: "a3", issue: "APP-1", member: "u1", date: "2026-12-22", minutes: 60, note: "" },
  ],
  milestones: [],
  remote: {},
  dirty: [],
};
const catalog = [{ key: "APP-1", title: "Login fix", project: "APP", status: "To Do", category: "new", assignee: "", parent: "", versions: [], due: "", start: "", estimate: 120, remaining: 120, updated: "" }];

test("my day plan uses my capacity, my allocations only, and catalog titles", () => {
  const result = myDayPlan(JSON.stringify(plan), JSON.stringify(catalog), "u1", "2026-12-21");
  assert.equal(result.capacityMinutes, 480);
  assert.deepEqual(result.allocations, [{ issue: "APP-1", minutes: 120 }]);
  assert.equal(result.titles["APP-1"], "Login fix");
  assert.equal(myDayPlan(JSON.stringify(plan), null, "u1", "2026-12-23").capacityMinutes, 240);
  assert.equal(myDayPlan(JSON.stringify(plan), null, "u1", "2026-12-20").capacityMinutes, 0);
});

test("my day plan reports an unknown capacity when there is no usable plan or roster entry", () => {
  for (const raw of [null, "{broken", JSON.stringify({ version: 2 })]) {
    const result = myDayPlan(raw, null, "u1", "2026-12-21");
    assert.equal(result.capacityMinutes, null);
    assert.deepEqual(result.allocations, []);
  }
  assert.equal(myDayPlan(JSON.stringify(plan), null, "someone-else", "2026-12-21").capacityMinutes, null);
});

test("suggestions are in numeric ticket order", () => {
  const result = dayWrapUp({ ...base, allocations: [{ issue: "ABC-10", minutes: 60 }, { issue: "ABC-2", minutes: 60 }] });
  assert.deepEqual(result.suggestions.map((row) => row.key), ["ABC-2", "ABC-10"]);
});
