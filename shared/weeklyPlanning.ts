import {
  available,
  booked,
  dates,
  shift,
  type CapacityIssue,
  type Plan,
} from "./capacity.ts";

export function weeklyPlanningSummary(
  plan: Plan,
  catalog: CapacityIssue[],
  week: string,
  group = "",
) {
  const weekDays = dates(week, shift(week, 6));
  const members = plan.members.filter(
    (member) => !group || member.group === group,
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
      (!group ||
        !issue.assignee ||
        memberIds.has(issue.assignee.id) ||
        plan.allocations.some(
          (row) => row.issue === issue.key && memberIds.has(row.member),
        )),
  );
  const work = issues
    .map((issue) => {
      const future = plan.allocations.filter(
        (row) => row.issue === issue.key && row.date >= week,
      );
      const scoped = group
        ? future.filter((row) => memberIds.has(row.member))
        : future;
      const planned = scoped.reduce((sum, row) => sum + row.minutes, 0);
      const outsideGroupPlanned = group
        ? future
            .filter((row) => !memberIds.has(row.member))
            .reduce((sum, row) => sum + row.minutes, 0)
        : 0;
      const shortage =
        issue.remaining === null
          ? null
          : Math.max(0, issue.remaining - planned);
      const late = !!issue.due && scoped.some((row) => row.date > issue.due);
      const overdue = !!issue.due && issue.due < week;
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
    capacity,
    allocated,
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
): Plan {
  const member = plan.members.find((person) => person.id === memberId);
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
