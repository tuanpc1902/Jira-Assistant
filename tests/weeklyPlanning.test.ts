import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addWeeklyAllocation,
  weeklyPlanningSummary,
} from "../shared/weeklyPlanning.ts";
import {
  defaultWeek,
  type CapacityIssue,
  type Plan,
} from "../shared/capacity.ts";

const issue = (
  key: string,
  remaining: number | null,
  due: string,
  assignee?: string,
): CapacityIssue => ({
  key,
  title: key,
  project: "TEST",
  status: "Open",
  category: "new",
  parent: "",
  versions: [],
  due,
  start: "",
  estimate: 480,
  remaining,
  updated: "",
  assignee: assignee ? { id: assignee, name: assignee } : undefined,
});
test("weekly quick planning respects daily capacity and marks the issue for sync", () => {
  const plan: Plan = {
    version: 1,
    revision: "old",
    members: [
      {
        id: "a",
        name: "A",
        group: "Core",
        week: [...defaultWeek],
        exceptions: {},
      },
    ],
    allocations: [],
    milestones: [],
    remote: {},
    dirty: [],
  };
  const next = addWeeklyAllocation(
    plan,
    "TEST-2",
    "a",
    "2026-12-14",
    120,
    "2026-12-14",
  );
  assert.equal(next.allocations[0].minutes, 120);
  assert.deepEqual(next.dirty, ["TEST-2"]);
  assert.equal(plan.allocations.length, 0);
  assert.throws(
    () =>
      addWeeklyAllocation(next, "TEST-2", "a", "2026-12-14", 400, "2026-12-14"),
    /weekly:cannotFit/,
  );
  assert.throws(
    () =>
      addWeeklyAllocation(plan, "TEST-2", "a", "2026-12-21", 60, "2026-12-14"),
    /weekly:cannotFit/,
  );
});
test("weekly planning separates capacity, shortfalls, and allocations after due date", () => {
  const plan: Plan = {
    version: 1,
    revision: "r1",
    members: [
      {
        id: "a",
        name: "A",
        group: "Core",
        week: [...defaultWeek],
        exceptions: {},
      },
      {
        id: "b",
        name: "B",
        group: "Other",
        week: [...defaultWeek],
        exceptions: {},
      },
    ],
    allocations: [
      {
        id: "1",
        issue: "TEST-1",
        member: "a",
        date: "2026-12-14",
        minutes: 600,
        note: "",
      },
      {
        id: "2",
        issue: "TEST-2",
        member: "a",
        date: "2026-12-18",
        minutes: 60,
        note: "",
      },
    ],
    milestones: [],
    remote: {},
    dirty: [],
  };
  const catalog = [
    issue("TEST-1", 720, "2026-12-18", "a"),
    issue("TEST-2", 60, "2026-12-17", "a"),
    issue("TEST-3", null, "", "a"),
    issue("TEST-4", 60, "", "b"),
    issue("TEST-5", 60, ""),
  ];
  const result = weeklyPlanningSummary(plan, catalog, "2026-12-14", "Core");
  assert.equal(result.capacity, 2400);
  assert.equal(result.allocated, 660);
  assert.deepEqual(
    result.overloaded.map((member) => member.id),
    ["a"],
  );
  assert.deepEqual(
    new Set(result.work.map((row) => row.issue.key)),
    new Set(["TEST-1", "TEST-2", "TEST-3", "TEST-5"]),
  );
  assert.equal(
    result.work.find((row) => row.issue.key === "TEST-1")?.shortage,
    120,
  );
  assert.equal(
    result.work.find((row) => row.issue.key === "TEST-2")?.late,
    true,
  );
  assert.equal(result.needsDecision.length, 4);
});

test("weekly group decisions count only the selected team and show other allocations separately", () => {
  const plan: Plan = {
    version: 1,
    revision: "r1",
    members: [
      {
        id: "a",
        name: "A",
        group: "Core",
        week: [...defaultWeek],
        exceptions: {},
      },
      {
        id: "b",
        name: "B",
        group: "Other",
        week: [...defaultWeek],
        exceptions: {},
      },
    ],
    allocations: [
      {
        id: "1",
        issue: "TEST-1",
        member: "b",
        date: "2026-12-14",
        minutes: 120,
        note: "",
      },
    ],
    milestones: [],
    remote: {},
    dirty: [],
  };
  const catalog = [issue("TEST-1", 120, "2026-12-20", "a")];
  const core = weeklyPlanningSummary(plan, catalog, "2026-12-14", "Core");
  assert.equal(core.allocated, 0);
  assert.equal(core.work[0].planned, 0);
  assert.equal(core.work[0].outsideGroupPlanned, 120);
  assert.equal(core.work[0].shortage, 120);
  assert.equal(core.needsDecision.length, 1);
  const all = weeklyPlanningSummary(plan, catalog, "2026-12-14");
  assert.equal(all.work[0].shortage, 0);
  assert.equal(all.work[0].outsideGroupPlanned, 0);
});
