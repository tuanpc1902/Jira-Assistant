import {
  available,
  booked,
  bookedLookup,
  dates,
  shift,
  suggestSchedule,
  validPlan,
  type CapacityIssue,
  type Member,
  type Plan,
} from "./capacity.ts";

// Work already behind us cannot be (re)planned: in the current week planning starts today,
// in a future week at its first day, and a past week is shown as it was (from its first day).
export function planningStart(week: string, today = "") {
  return today > week && today <= shift(week, 6) ? today : week;
}

type DateLimits = { notBefore?: string; start?: string; due?: string };

function withinDates(date: string, limits: DateLimits) {
  return !(limits.notBefore && date < limits.notBefore) &&
    !(limits.start && date < limits.start) && !(limits.due && date > limits.due);
}

// Days a person can still be given work on a ticket: today or later, inside the ticket's dates, and a working day.
export function weeklyPlanDays(member: Member, week: string, today: string, limits: { start?: string; due?: string } = {}) {
  return dates(week, shift(week, 6)).filter((date) =>
    withinDates(date, { ...limits, notBefore: today }) && available(member, date) > 0);
}

export function weeklyPlanningSummary(
  plan: Plan,
  catalog: CapacityIssue[],
  week: string,
  group = "",
  memberId = "",
  today = "",
) {
  const from = planningStart(week, today);
  const weekDays = dates(week, shift(week, 6));
  const members = plan.members.filter(
    (member) => memberId ? member.id === memberId : !group || member.group === group,
  );
  const memberIds = new Set(members.map((member) => member.id));
  const weekRows = plan.allocations.filter((row) => weekDays.includes(row.date) && memberIds.has(row.member));
  const used = bookedLookup(weekRows);
  const days = weekDays.map((date) => {
    const loads = members.map((member) => {
      const capacity = available(member, date);
      const allocated = used(member.id, date);
      return { member, capacity, allocated, gap: Math.max(0, capacity - allocated), excess: Math.max(0, allocated - capacity) };
    });
    // A teammate's free hours cannot compensate for someone else's overload.
    const sum = (field: "capacity" | "allocated" | "gap" | "excess") => loads.reduce((n, row) => n + row[field], 0);
    return { date, loads, rows: weekRows.filter((row) => row.date === date),
      capacity: sum("capacity"), allocated: sum("allocated"), gap: sum("gap"), excess: sum("excess") };
  });
  const overloaded = members.filter((_, index) => days.some((day) => day.loads[index].excess > 0));
  const assigned = new Set<string>();
  const futureByIssue = new Map<string, Plan["allocations"]>();
  for (const row of plan.allocations) {
    if (memberIds.has(row.member)) assigned.add(row.issue);
    if (row.date < from) continue;
    const rows = futureByIssue.get(row.issue) ?? [];
    rows.push(row);
    futureByIssue.set(row.issue, rows);
  }
  const issues = catalog.filter(
    (issue) =>
      issue.category !== "done" &&
      (!memberId || memberIds.size > 0) &&
      (!(group || memberId) ||
        (!memberId && !issue.assignee) ||
        !!issue.assignee && memberIds.has(issue.assignee.id) ||
        assigned.has(issue.key)),
  );
  const work = issues
    .map((issue) => {
      const future = futureByIssue.get(issue.key) ?? [];
      const scoped = group || memberId
        ? future.filter((row) => memberIds.has(row.member))
        : future;
      const planned = scoped.reduce((sum, row) => sum + row.minutes, 0);
      const outsideGroupPlanned = group || memberId
        ? future
            .filter((row) => !memberIds.has(row.member))
            .reduce((sum, row) => sum + row.minutes, 0)
        : 0;
      const shortage =
        issue.remaining === null
          ? null
          : Math.max(0, issue.remaining - planned);
      const late = !!issue.due && scoped.some((row) => row.date > issue.due);
      const overdue = !!issue.due && issue.due < from;
      return { issue, planned, outsideGroupPlanned, shortage, late, overdue };
    })
    .sort(
      (a, b) =>
        Number(b.overdue || b.late || b.shortage === null || !!b.shortage) -
          Number(a.overdue || a.late || a.shortage === null || !!a.shortage) ||
        (a.issue.due || "9999-99-99").localeCompare(
          b.issue.due || "9999-99-99",
        ) ||
        a.issue.key.localeCompare(b.issue.key),
    );
  return {
    members,
    capacity: days.reduce((sum, day) => sum + day.capacity, 0),
    allocated: days.reduce((sum, day) => sum + day.allocated, 0),
    gap: days.reduce((sum, day) => sum + day.gap, 0),
    excess: days.reduce((sum, day) => sum + day.excess, 0),
    // Keep the whole-week gap for comparison but only offer dates we can still plan.
    openMinutes: days.reduce((sum, day) => sum + (day.date >= today ? day.gap : 0), 0),
    days,
    overloaded,
    work,
    needsDecision: work.filter(
      (row) =>
        row.overdue ||
        row.late ||
        row.shortage === null ||
        !!row.shortage ||
        !row.issue.assignee,
    ),
  };
}

export type WeeklySummary = ReturnType<typeof weeklyPlanningSummary>;
export type WeeklyDay = WeeklySummary["days"][number];

// A move has to fit in a single person's day, never in the sum of the team's free time.
export function weeklySlots(days: WeeklyDay[], today: string, issue: DateLimits,
  memberId?: string, moving?: { date: string; minutes: number }) {
  const limits = { start: issue.start, due: issue.due, notBefore: today };
  return days.flatMap((day) => {
    if (day.date === moving?.date || !withinDates(day.date, limits)) return [];
    return day.loads.filter((load) => (!memberId || load.member.id === memberId) && load.gap >= (moving?.minutes ?? 1))
      .map(({ member, gap }) => ({ date: day.date, member, gap }));
  });
}

function checkAllocation(
  plan: Plan,
  issue: string,
  memberId: string,
  date: string,
  minutes: number,
  week: string,
  limits: DateLimits,
) {
  const member = plan.members.find((person) => person.id === memberId);
  if (!withinDates(date, limits)) throw Error("weekly:outsideDates");
  if (
    !/^[A-Z][A-Z0-9_]*-\d+$/.test(issue) ||
    !member ||
    !dates(week, shift(week, 6)).includes(date) ||
    !Number.isSafeInteger(minutes) ||
    minutes <= 0 ||
    minutes > 1440 ||
    booked(plan.allocations, memberId, date) + minutes > available(member, date)
  )
    throw Error("weekly:cannotFit");
}

export function moveWeeklyAllocation(plan: Plan, id: string, date: string, week: string, today: string, issue: CapacityIssue): Plan {
  const current = plan.allocations.find((row) => row.id === id);
  if (!current || current.issue !== issue.key || issue.category === "done" || current.date === date ||
    current.date < today || current.date < week || current.date > shift(week, 6)) throw Error("weekly:cannotFit");
  checkAllocation(plan, issue.key, current.member, date, current.minutes, week,
    { notBefore: today, start: issue.start, due: issue.due });
  return {
    ...plan,
    revision: crypto.randomUUID(),
    allocations: plan.allocations.map((row) => row.id === id ? { ...row, date } : row),
    dirty: [...new Set([...plan.dirty, issue.key])],
  };
}

export function addWeeklyAllocation(
  plan: Plan,
  issue: string,
  memberId: string,
  date: string,
  minutes: number,
  week: string,
  limits: DateLimits = {},
): Plan {
  checkAllocation(plan, issue, memberId, date, minutes, week, limits);
  return {
    ...plan,
    revision: crypto.randomUUID(),
    allocations: [
      ...plan.allocations,
      {
        id: crypto.randomUUID(),
        issue,
        member: memberId,
        date,
        minutes,
        note: "",
      },
    ],
    dirty: [...new Set([...plan.dirty, issue])],
  };
}


// Only explicitly selected, assigned work is suggested. Existing allocations, including
// those beyond this week or owned by other people, already cover part of remaining.
// Leaf tickets assigned to the person that are not done; the only work Weekly suggests.
export function weeklyCandidates(catalog: CapacityIssue[], memberId: string) {
  const parents = new Set(catalog.map((issue) => issue.parent).filter(Boolean));
  return catalog.filter((issue) => issue.category !== "done" &&
    issue.assignee?.id === memberId && !parents.has(issue.key));
}

export function weeklySuggestions(plan: Plan, catalog: CapacityIssue[], week: string,
  memberId: string, selectedKeys: string[], today: string) {
  const selected = new Set(selectedKeys);
  const queue = prepRows(plan, catalog, week, memberId, today)
    .filter(({ issue }) => selected.has(issue.key))
    .map(({ issue, shortage }) => ({ ...issue, remaining: shortage }));
  // prepRows has accounted for everyone's allocations, even in later weeks.
  // Capacity checks only look up the selected member on these seven days.
  const end = shift(week, 6);
  const allocations = plan.allocations.filter((row) => row.member === memberId && row.date >= week && row.date <= end);
  return suggestSchedule({ ...plan, allocations }, queue, [memberId], week, end, false,
    { notBefore: today, respectIssueDates: true });
}

export function applyWeeklySuggestions(plan: Plan, suggestions: ReturnType<typeof weeklySuggestions>["suggestions"], week: string): Plan {
  let next = plan;
  for (const row of suggestions) {
    // Reuse the same capacity and input validation as manual planning.
    next = addWeeklyAllocation(next, row.issue, row.member, row.date, row.minutes, week);
  }
  if (!validPlan(next)) throw Error("weekly:cannotFit");
  return next;
}

export type WeeklyPrepReason = "overdue" | "dueThisWeek" | "shortage" | "noEstimate";
const prepOrder: WeeklyPrepReason[] = ["overdue", "dueThisWeek", "shortage", "noEstimate"];

// Ranks the person's open leaf tickets for preparing the week with fixed rules. Remaining stays the
// source of truth and is never reduced by logged hours; allocations from the planning start onward,
// by anyone, count as already covering it (the same rule the schedule suggestions use).
function prepRows(plan: Plan, catalog: CapacityIssue[], week: string,
  memberId: string, today: string) {
  const from = planningStart(week, today);
  const weekEnd = shift(week, 6);
  const totals = new Map<string, number>();
  for (const row of plan.allocations) {
    if (row.date >= from) totals.set(row.issue, (totals.get(row.issue) ?? 0) + row.minutes);
  }
  return weeklyCandidates(catalog, memberId)
    .map((issue) => {
      const planned = totals.get(issue.key) ?? 0;
      const shortage = issue.remaining === null ? null : Math.max(0, issue.remaining - planned);
      // A ticket whose remaining work is already fully planned needs no preparation, however soon it is due.
      const covered = shortage === 0;
      const reasons = prepOrder.filter((reason) => reason === "overdue" ? !covered && !!issue.due && issue.due < from
        : reason === "dueThisWeek" ? !covered && !!issue.due && issue.due >= from && issue.due <= weekEnd
        : reason === "shortage" ? !!shortage
        : issue.remaining === null);
      return { issue, planned, shortage, reasons };
    });
}

export function weeklyPrepQueue(plan: Plan, catalog: CapacityIssue[], week: string,
  memberId: string, today: string) {
  return prepRows(plan, catalog, week, memberId, today)
    .sort((a, b) =>
      (a.reasons.length ? prepOrder.indexOf(a.reasons[0]) : prepOrder.length) -
        (b.reasons.length ? prepOrder.indexOf(b.reasons[0]) : prepOrder.length) ||
      (a.issue.due || "9999-99-99").localeCompare(b.issue.due || "9999-99-99") ||
      a.issue.key.localeCompare(b.issue.key));
}

export type WeeklyQueueStatus = "planInvalid" | "noPlan" | "unmatched" | "catalogInvalid" | "catalogMissing" | "ready";

// Why the queue can or cannot be ranked. Missing data is never reported as an empty success.
export function weeklyQueueStatus(input: { hasPlan: boolean; planInvalid: boolean; catalogMissing: boolean;
  catalogInvalid: boolean; matched: boolean }): WeeklyQueueStatus {
  if (input.planInvalid) return "planInvalid";
  if (!input.hasPlan) return "noPlan";
  if (!input.matched) return "unmatched";
  if (input.catalogInvalid) return "catalogInvalid";
  if (input.catalogMissing) return "catalogMissing";
  return "ready";
}
