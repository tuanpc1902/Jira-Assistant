import assert from "node:assert/strict";
import { test } from "node:test";
import {
  defaultWeek,
  type CapacityIssue,
  type Plan,
} from "../shared/capacity.ts";
import { readDailyCapacity } from "../src/dailyReviewData.ts";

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
  ],
  allocations: [
    {
      id: "1",
      issue: "TEST-1",
      member: "a",
      date: "2026-12-14",
      minutes: 60,
      note: "",
    },
  ],
  milestones: [],
  remote: {},
  dirty: [],
};
const issue: CapacityIssue = {
  key: "TEST-1",
  title: "Task",
  project: "TEST",
  status: "Open",
  category: "new",
  parent: "",
  versions: [],
  due: "",
  start: "",
  estimate: 60,
  remaining: 60,
  updated: "",
};

test("Daily Review keeps planned issue keys when catalog metadata is missing", () => {
  const withoutCatalog = readDailyCapacity(
    JSON.stringify(plan),
    "[]",
    "2026-12-14",
  );
  assert.deepEqual(withoutCatalog.planned, [
    {
      key: "TEST-1",
      title: "TEST-1",
      status: "",
      members: ["A"],
      missingMetadata: true,
    },
  ]);
  assert.equal(withoutCatalog.invalid, false);
  const withCatalog = readDailyCapacity(
    JSON.stringify(plan),
    JSON.stringify([issue]),
    "2026-12-14",
  );
  assert.equal(withCatalog.planned[0].title, "Task");
  assert.equal(withCatalog.planned[0].missingMetadata, false);
});

test("Daily Review rejects malformed Capacity cache without crashing", () => {
  const damagedPlan = readDailyCapacity(
    '{"version":1,"allocations":7}',
    JSON.stringify([issue]),
    "2026-12-14",
  );
  assert.deepEqual(damagedPlan.planned, []);
  assert.equal(damagedPlan.invalid, true);
  const damagedCatalog = readDailyCapacity(
    JSON.stringify(plan),
    '{"issues":[]}',
    "2026-12-14",
  );
  assert.equal(damagedCatalog.invalid, true);
  assert.equal(damagedCatalog.planned[0].key, "TEST-1");
});
