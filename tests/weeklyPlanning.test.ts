import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addWeeklyAllocation,
  moveWeeklyAllocation,
  weeklySlots,
  weeklySuggestions,
  applyWeeklySuggestions,
  planningStart,
  weeklyPlanDays,
  weeklyPrepQueue,
  weeklyQueueStatus,
  weeklyCandidates,
  weeklyPlanningSummary,
} from "../shared/weeklyPlanning.ts";
import {
  available,
  booked,
  dates,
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

test("daily gaps do not cancel another person's overload, personal scope is isolated", () => {
  const plan = weeklyFixture();
  plan.allocations.push({ id: 'over', issue: 'TEST-1', member: 'b', date: '2026-12-14', minutes: 600, note: '' });
  const all = weeklyPlanningSummary(plan, [], '2026-12-14');
  assert.equal(all.days[0].gap, 480);
  assert.equal(all.days[0].excess, 120);
  const mine = weeklyPlanningSummary(plan, [issue('TEST-1', 600, '', 'b'), issue('TEST-2', 60, '', 'a'), issue('TEST-3', 60, '')], '2026-12-14', '', 'a');
  assert.equal(mine.capacity, 2400);
  assert.equal(mine.allocated, 0);
  assert.deepEqual(mine.work.map((row) => row.issue.key), ['TEST-2']);
  assert.equal(mine.days[5].capacity, 0);
});

function weeklyFixture(): Plan {
  return { version: 1, revision: 'base', members: ['a', 'b'].map((id) => ({
    id, name: id, group: 'Core', week: [...defaultWeek], exceptions: {},
  })), allocations: [], milestones: [], remote: {}, dirty: [] };
}

test("only future free time is bookable and a slot must fit one person and the ticket dates", () => {
  const plan = weeklyFixture();
  const week = "2026-12-28", today = "2026-12-30";
  plan.members[0].exceptions[today] = { minutes: 90, reason: "Leave" };
  plan.members[1].exceptions[today] = { minutes: 45, reason: "Leave" };
  plan.members[1].exceptions["2026-12-31"] = { minutes: 0, reason: "Leave" };
  plan.allocations.push({ id: "x", issue: "TEST-1", member: "a", date: today, minutes: 90, note: "" });
  const result = weeklyPlanningSummary(plan, [], week, "", "", today);
  assert.equal(result.openMinutes, 45 + 480 + 960);
  assert.equal(result.gap, result.openMinutes + 1920);
  const limits = { due: "2026-12-31" };
  assert.deepEqual(weeklySlots(result.days, today, limits).map((row) => [row.date, row.member.id, row.gap]),
    [[today, "b", 45], ["2026-12-31", "a", 480]]);
  assert.equal(weeklySlots(result.days, today, { start: "2027-01-01" }, "a").length, 1);
  assert.equal(weeklySlots(result.days, today, { due: today }, "b", { date: "2026-12-31", minutes: 60 }).length, 0);
  assert.equal(weeklyPlanningSummary(plan, [], week, "", "", "2027-01-05").openMinutes, 0);
});

test("moving a planned block preserves its identity, owner, duration and note and never edits past work", () => {
  const week = "2026-12-14", today = "2026-12-15";
  const plan = weeklyFixture();
  const ticket = issue("TEST-1", 90, "2026-12-17", "a");
  const source = { id: "old", issue: ticket.key, member: "a", date: today, minutes: 90, note: "Pair" };
  plan.allocations.push(source, { ...source, id: "other", date: "2026-12-16", minutes: 420 });
  plan.dirty = ["TEST-9"];
  const moved = moveWeeklyAllocation(plan, source.id, "2026-12-17", week, today, ticket);
  assert.deepEqual(moved.allocations, [{ ...source, date: "2026-12-17" }, plan.allocations[1]]);
  assert.equal(plan.allocations[0].date, today);
  assert.notEqual(moved.revision, plan.revision);
  assert.deepEqual(moved.dirty, ["TEST-9", ticket.key]);
  for (const date of [week, today, "2026-12-16", "2026-12-18", "2026-12-21"])
    assert.throws(() => moveWeeklyAllocation(plan, "old", date, week, today, ticket), /weekly:/);
  for (const patch of [{ category: "done" }, { key: "TEST-9" }, { start: "2026-12-18" }])
    assert.throws(() => moveWeeklyAllocation(plan, "old", "2026-12-17", week, today, { ...ticket, ...patch }), /weekly:/);
  assert.throws(() => moveWeeklyAllocation(plan, "old", "2026-12-17", week, "2026-12-16", ticket), /weekly:/);
});

test('weekly suggestions respect start, deadline, existing allocations and exclude other owners and parents', () => {
  const plan = weeklyFixture();
  plan.members[0].exceptions['2026-12-15'] = { minutes: 240, reason: 'Half day' };
  plan.allocations.push({ id: 'old', issue: 'TEST-1', member: 'a', date: '2026-12-16', minutes: 120, note: '' });
  const catalog = [issue('TEST-1', 600, '2026-12-15', 'a'), issue('TEST-2', 100, '', 'b'), issue('TEST-3', null, '', 'a'),
    { ...issue('TEST-4', 60, '', 'a'), start: '2026-12-17' }, issue('TEST-5', 480, '', 'a'),
    { ...issue('TEST-6', 60, '', 'a'), parent: 'TEST-5' }];
  const result = weeklySuggestions(plan, catalog, '2026-12-14', 'a', catalog.map((i) => i.key), '2026-12-15');
  assert.deepEqual(result.suggestions.filter((row) => row.issue === 'TEST-1').map((row) => [row.date, row.minutes]), [['2026-12-15', 240]]);
  assert.deepEqual(result.unfilled, [{ issue: 'TEST-1', minutes: 240 }]);
  assert.equal(result.suggestions.some((row) => ['TEST-2', 'TEST-3', 'TEST-5'].includes(row.issue)), false);
  assert.equal(result.suggestions.find((row) => row.issue === 'TEST-4')?.date, '2026-12-17');
  assert.deepEqual(result.noEstimate, ['TEST-3']);
  const next = applyWeeklySuggestions(plan, result.suggestions, '2026-12-14');
  assert.equal(plan.allocations.length, 1);
  assert.equal(next.allocations[0], plan.allocations[0]);
  assert.ok(next.dirty.includes('TEST-1'));
});

test('fully covered work is not suggested again and future-week plans count toward remaining', () => {
  const plan = weeklyFixture();
  const catalog = [issue('TEST-1', 120, '', 'a')];
  const first = weeklySuggestions(plan, catalog, '2026-12-14', 'a', ['TEST-1'], '2026-12-14');
  const next = applyWeeklySuggestions(plan, first.suggestions, '2026-12-14');
  assert.equal(weeklySuggestions(next, catalog, '2026-12-14', 'a', ['TEST-1'], '2026-12-14').suggestions.length, 0);
  plan.allocations.push({ id: 'future', issue: 'TEST-1', member: 'b', date: '2026-12-21', minutes: 120, note: '' });
  assert.equal(weeklySuggestions(plan, catalog, '2026-12-14', 'a', ['TEST-1'], '2026-12-14').suggestions.length, 0);
});

test('expired deadlines and past weeks produce no new work; a deadline collision remains explicit', () => {
  const plan = weeklyFixture();
  const catalog = [issue('TEST-1', 300, '2026-12-14', 'a'), issue('TEST-2', 300, '2026-12-14', 'a')];
  const result = weeklySuggestions(plan, catalog, '2026-12-14', 'a', ['TEST-1', 'TEST-2'], '2026-12-14');
  assert.equal(result.suggestions.reduce((sum, row) => sum + row.minutes, 0), 480);
  assert.deepEqual(result.unfilled, [{ issue: 'TEST-2', minutes: 120 }]);
  assert.equal(weeklySuggestions(plan, catalog, '2026-12-14', 'a', ['TEST-1'], '2026-12-21').suggestions.length, 0);
  assert.throws(() => applyWeeklySuggestions(plan, [{ issue: 'TEST-1', member: 'a', date: '2026-12-14', minutes: 600 }], '2026-12-14'), /weekly:cannotFit/);
});

test('available KPI sums per-person gaps so an overloaded person does not hide free time', () => {
  const plan = weeklyFixture();
  plan.allocations.push({ id: 'x', issue: 'TEST-1', member: 'b', date: '2026-12-14', minutes: 1200, note: '' });
  const result = weeklyPlanningSummary(plan, [], '2026-12-14', 'Core');
  assert.equal(result.gap, result.days.reduce((sum, day) => sum + day.gap, 0));
  assert.ok(result.gap > result.capacity - result.allocated);
});

test('planning starts today in the current week, at the first day otherwise', () => {
  assert.equal(planningStart('2026-12-14', '2026-12-17'), '2026-12-17');
  assert.equal(planningStart('2026-12-14', '2026-12-10'), '2026-12-14');
  assert.equal(planningStart('2026-12-14', '2026-12-30'), '2026-12-14');
  assert.equal(planningStart('2026-12-14'), '2026-12-14');
});

test('shortage, overdue and suggestions agree on what is already behind us', () => {
  const plan = weeklyFixture();
  plan.allocations.push({ id: 'mon', issue: 'TEST-1', member: 'a', date: '2026-12-14', minutes: 480, note: '' });
  const catalog = [issue('TEST-1', 480, '2026-12-15', 'a')];
  const today = '2026-12-17';
  const summary = weeklyPlanningSummary(plan, catalog, '2026-12-14', '', 'a', today);
  assert.equal(summary.work[0].planned, 0);
  assert.equal(summary.work[0].shortage, 480);
  assert.equal(summary.work[0].overdue, true);
  // Monday's allocation counts only in the historical view, where nothing is behind us yet.
  assert.equal(weeklyPlanningSummary(plan, catalog, '2026-12-14', '', 'a').work[0].shortage, 0);
  assert.equal(weeklyPlanningSummary(plan, catalog, '2026-12-14', '', 'a', '2026-12-30').work[0].overdue, false);
  const open = [issue('TEST-1', 480, '', 'a')];
  assert.equal(weeklyPlanningSummary(plan, open, '2026-12-14', '', 'a', today).work[0].shortage, 480);
  assert.deepEqual(weeklySuggestions(plan, open, '2026-12-14', 'a', ['TEST-1'], today).suggestions
    .map((row) => row.minutes).reduce((sum, minutes) => sum + minutes, 0), 480);
});

test('manual allocation honours date limits and suggestions are bound to the chosen week', () => {
  const plan = weeklyFixture();
  const limits = { notBefore: '2026-12-16', start: '2026-12-15', due: '2026-12-18' };
  for (const date of ['2026-12-15', '2026-12-19'])
    assert.throws(() => addWeeklyAllocation(plan, 'TEST-1', 'a', date, 60, '2026-12-14', limits), /weekly:outsideDates/);
  assert.equal(addWeeklyAllocation(plan, 'TEST-1', 'a', '2026-12-16', 60, '2026-12-14', limits).allocations.length, 1);
  assert.throws(() => applyWeeklySuggestions(plan, [{ issue: 'TEST-1', member: 'a', date: '2026-12-21', minutes: 60 }], '2026-12-14'), /weekly:cannotFit/);
});

test('candidates are open leaf tickets assigned to the person', () => {
  const catalog = [issue('TEST-1', 60, '', 'a'), issue('TEST-2', 60, '', 'b'), { ...issue('TEST-3', 60, '', 'a'), category: 'done' },
    issue('TEST-4', 60, '', 'a'), { ...issue('TEST-5', 60, '', 'a'), parent: 'TEST-4' }];
  assert.deepEqual(weeklyCandidates(catalog, 'a').map((row) => row.key), ['TEST-1', 'TEST-5']);
});

test('plannable days exclude the past, days outside the ticket dates and days off', () => {
  const [member] = weeklyFixture().members;
  assert.deepEqual(weeklyPlanDays(member, '2026-12-14', '2026-12-16', { start: '', due: '2026-12-18' }), ['2026-12-16', '2026-12-17', '2026-12-18']);
  assert.deepEqual(weeklyPlanDays(member, '2026-12-14', '2026-12-21', { due: '2026-12-10' }), []);
  assert.deepEqual(weeklyPlanDays(member, '2026-12-14', '2026-12-14', { start: '2026-12-18' }), ['2026-12-18']);
});

test('prep queue ranks overdue, due this week, shortfall, no estimate, then the rest, with reasons', () => {
  const plan = weeklyFixture();
  plan.allocations.push({ id: 'cov', issue: 'TEST-6', member: 'a', date: '2026-12-18', minutes: 120, note: '' });
  const catalog = [
    issue('TEST-1', 60, '2026-12-30', 'a'), // later due, unplanned
    issue('TEST-2', 60, '2026-12-17', 'a'), // due this week
    issue('TEST-3', 60, '2026-12-10', 'a'), // overdue
    issue('TEST-4', null, '', 'a'), // no estimate
    issue('TEST-5', 60, '', 'a'), // shortfall only
    issue('TEST-6', 120, '2027-01-20', 'a'), // fully planned
    issue('TEST-7', 60, '2026-12-17', 'b'), // someone else
    { ...issue('TEST-8', 60, '', 'a'), category: 'done' },
    issue('TEST-9', 60, '', 'a'), { ...issue('TEST-10', 60, '', 'a'), parent: 'TEST-9' },
  ];
  const queue = weeklyPrepQueue(plan, catalog, '2026-12-14', 'a', '2026-12-15');
  assert.deepEqual(queue.map((row) => row.issue.key), ['TEST-3', 'TEST-2', 'TEST-1', 'TEST-10', 'TEST-5', 'TEST-4', 'TEST-6']);
  const reasons = (key: string) => queue.find((row) => row.issue.key === key)?.reasons;
  assert.deepEqual(reasons('TEST-3'), ['overdue', 'shortage']);
  assert.deepEqual(reasons('TEST-2'), ['dueThisWeek', 'shortage']);
  assert.deepEqual(reasons('TEST-4'), ['noEstimate']);
  assert.deepEqual(reasons('TEST-6'), []);
});

test('prep queue counts allocations from the planning start and never reduces remaining', () => {
  const plan = weeklyFixture();
  plan.allocations.push({ id: 'mon', issue: 'TEST-1', member: 'a', date: '2026-12-14', minutes: 480, note: '' });
  const catalog = [issue('TEST-1', 480, '', 'a')];
  assert.equal(weeklyPrepQueue(plan, catalog, '2026-12-14', 'a', '2026-12-17')[0].shortage, 480);
  assert.equal(weeklyPrepQueue(plan, catalog, '2026-12-14', 'a', '2026-12-10')[0].shortage, 0);
  assert.equal(weeklyPrepQueue(plan, catalog, '2026-12-14', 'a', '2026-12-30')[0].shortage, 0);
  assert.equal(catalog[0].remaining, 480);
});

test('prep queue order is stable and ties break by due date then key', () => {
  const plan = weeklyFixture();
  const catalog = [issue('TEST-3', 60, '2026-12-16', 'a'), issue('TEST-1', 60, '2026-12-16', 'a'), issue('TEST-2', 60, '2026-12-15', 'a')];
  const keys = (list: typeof catalog) => weeklyPrepQueue(plan, list, '2026-12-14', 'a', '2026-12-14').map((row) => row.issue.key);
  assert.deepEqual(keys(catalog), ['TEST-2', 'TEST-1', 'TEST-3']);
  assert.deepEqual(keys([...catalog].reverse()), ['TEST-2', 'TEST-1', 'TEST-3']);
});

test('queue status distinguishes every missing-data case and only reports ready when it can rank', () => {
  const ok = { hasPlan: true, planInvalid: false, catalogMissing: false, catalogInvalid: false, matched: true };
  assert.equal(weeklyQueueStatus(ok), 'ready');
  assert.equal(weeklyQueueStatus({ ...ok, hasPlan: false }), 'noPlan');
  assert.equal(weeklyQueueStatus({ ...ok, hasPlan: false, planInvalid: true }), 'planInvalid');
  assert.equal(weeklyQueueStatus({ ...ok, matched: false }), 'unmatched');
  assert.equal(weeklyQueueStatus({ ...ok, catalogMissing: true }), 'catalogMissing');
  assert.equal(weeklyQueueStatus({ ...ok, catalogInvalid: true }), 'catalogInvalid');
  // A broken plan is reported before anything that depends on it.
  assert.equal(weeklyQueueStatus({ hasPlan: false, planInvalid: true, catalogMissing: true, catalogInvalid: true, matched: false }), 'planInvalid');
  // A successful but empty catalog is ready, not an error: the queue is simply empty.
  assert.deepEqual(weeklyPrepQueue(weeklyFixture(), [], '2026-12-14', 'a', '2026-12-14'), []);
});

test('any selection of queue tickets, once applied, never books a person above available hours', () => {
  const plan = weeklyFixture();
  plan.members[0].exceptions['2026-12-16'] = { minutes: 120, reason: 'Appointment' };
  plan.allocations.push({ id: 'keep', issue: 'TEST-9', member: 'a', date: '2026-12-15', minutes: 300, note: '' });
  const catalog = [issue('TEST-1', 600, '2026-12-16', 'a'), issue('TEST-2', 480, '2026-12-18', 'a'),
    issue('TEST-3', 900, '', 'a'), { ...issue('TEST-4', 240, '2026-12-17', 'a'), start: '2026-12-16' }];
  const today = '2026-12-15';
  const keys = weeklyPrepQueue(plan, catalog, '2026-12-14', 'a', today).map((row) => row.issue.key);
  for (let mask = 1; mask < 1 << keys.length; mask++) {
    const selected = keys.filter((_, index) => mask & (1 << index));
    const next = applyWeeklySuggestions(plan, weeklySuggestions(plan, catalog, '2026-12-14', 'a', selected, today).suggestions, '2026-12-14');
    for (const date of dates('2026-12-14', '2026-12-20'))
      assert.ok(booked(next.allocations, 'a', date) <= available(plan.members[0], date), `${selected.join()} on ${date}`);
  }
});

test('a ticket whose remaining work is fully planned is not urgent even when it is overdue or due this week', () => {
  const plan = weeklyFixture();
  plan.allocations.push({ id: 'cover', issue: 'TEST-1', member: 'a', date: '2026-12-16', minutes: 60, note: '' });
  plan.allocations.push({ id: 'cover2', issue: 'TEST-2', member: 'a', date: '2026-12-16', minutes: 60, note: '' });
  const catalog = [issue('TEST-1', 60, '2026-12-17', 'a'), issue('TEST-2', 60, '2026-12-10', 'a'), issue('TEST-3', 60, '2026-12-17', 'a')];
  const queue = weeklyPrepQueue(plan, catalog, '2026-12-14', 'a', '2026-12-15');
  assert.deepEqual(queue.map((row) => [row.issue.key, row.reasons[0] ?? 'covered']),
    [['TEST-3', 'dueThisWeek'], ['TEST-2', 'covered'], ['TEST-1', 'covered']]);
});
