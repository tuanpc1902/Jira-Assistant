import {
  available,
  booked,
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

// Days a person can still be given work on a ticket: today or later, inside the ticket's dates, and a working day.
export function weeklyPlanDays(member: Member, week: string, today: string, limits: { start?: string; due?: string } = {}) {
  return dates(week, shift(week, 6)).filter((date) => date >= today &&
    !(limits.start && date < limits.start) && !(limits.due && date > limits.due) && available(member, date) > 0);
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
  const weekRows = plan.allocations.filter(
    (row) => weekDays.includes(row.date) && memberIds.has(row.member),
  );
  const capacity = members.reduce(
    (sum, member) =>
      sum +
      weekDays.reduce((daySum, date) => daySum + available(member, date), 0),
    0,
  );
  const allocated = weekRows.reduce((sum, row) => sum + row.minutes, 0);
  const overloaded = members.filter((member) =>
    weekDays.some(
      (date) => booked(weekRows, member.id, date) > available(member, date),
    ),
  );
  const issues = catalog.filter(
    (issue) =>
      issue.category !== "done" &&
      (!memberId || memberIds.size > 0) &&
      (!(group || memberId) ||
        (!memberId && !issue.assignee) ||
        !!issue.assignee && memberIds.has(issue.assignee.id) ||
        plan.allocations.some(
          (row) => row.issue === issue.key && memberIds.has(row.member),
        )),
  );
  const work = issues
    .map((issue) => {
      const future = plan.allocations.filter(
        (row) => row.issue === issue.key && row.date >= from,
      );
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
  const days = weekDays.map((date) => {
      const capacity = members.reduce((sum, member) => sum + available(member, date), 0);
      const rows = weekRows.filter((row) => row.date === date);
      const allocated = rows.reduce((sum, row) => sum + row.minutes, 0);
      // Sum per-person gaps: another person's overload must not hide free capacity.
      const gap = members.reduce((sum, member) => sum + Math.max(0,
        available(member, date) - booked(rows, member.id, date)), 0);
      const excess = members.reduce((sum, member) => sum + Math.max(0,
        booked(rows, member.id, date) - available(member, date)), 0);
      return { date, capacity, allocated, gap, excess, rows };
  });
  return {
    members,
    capacity,
    allocated,
    // Free time per person per day, so one overloaded person does not cancel another's gap.
    gap: days.reduce((sum, day) => sum + day.gap, 0),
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

export function addWeeklyAllocation(
  plan: Plan,
  issue: string,
  memberId: string,
  date: string,
  minutes: number,
  week: string,
  limits: { notBefore?: string; start?: string; due?: string } = {},
): Plan {
  const member = plan.members.find((person) => person.id === memberId);
  if (
    (limits.notBefore && date < limits.notBefore) ||
    (limits.start && date < limits.start) ||
    (limits.due && date > limits.due)
  )
    throw Error("weekly:outsideDates");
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
  const issues = weeklyCandidates(catalog, memberId).filter((issue) => selected.has(issue.key));
  const from = planningStart(week, today);
  const queue = issues.map((issue) => ({ ...issue, remaining: issue.remaining === null ? null :
    Math.max(0, issue.remaining - plan.allocations.filter((row) =>
      row.issue === issue.key && row.date >= from).reduce((sum, row) => sum + row.minutes, 0)) }));
  return suggestSchedule(plan, queue, [memberId], week, shift(week, 6), false,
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
export function weeklyPrepQueue(plan: Plan, catalog: CapacityIssue[], week: string,
  memberId: string, today: string) {
  const from = planningStart(week, today);
  const weekEnd = shift(week, 6);
  return weeklyCandidates(catalog, memberId)
    .map((issue) => {
      const planned = plan.allocations
        .filter((row) => row.issue === issue.key && row.date >= from)
        .reduce((sum, row) => sum + row.minutes, 0);
      const shortage = issue.remaining === null ? null : Math.max(0, issue.remaining - planned);
      // A ticket whose remaining work is already fully planned needs no preparation, however soon it is due.
      const covered = shortage === 0;
      const reasons = prepOrder.filter((reason) => reason === "overdue" ? !covered && !!issue.due && issue.due < from
        : reason === "dueThisWeek" ? !covered && !!issue.due && issue.due >= from && issue.due <= weekEnd
        : reason === "shortage" ? !!shortage
        : issue.remaining === null);
      return { issue, planned, shortage, reasons };
    })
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
