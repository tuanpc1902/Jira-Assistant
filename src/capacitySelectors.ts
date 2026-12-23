import { available, bookedLookup, issueInMemberScope, shift, type Allocation, type CapacityIssue, type Member, type Plan } from '../shared/capacity.ts';

export type ActualComparison = {
  week: string;
  keys: string[];
  totals: Record<string, Record<string, number>>;
  names: Record<string, string>;
};

// Default dates for placing new work: Monday to Friday of the week, without the days already gone.
export function planningRange(week: string, today: string) {
  const from = today > week && today <= shift(week, 6) ? today : week;
  const friday = shift(week, 4);
  return { from, to: friday < from ? from : friday };
}

export type CapacitySelectionInput = {
  plan: Plan;
  issues: CapacityIssue[];
  week: string;
  weekDays: string[];
  loadedQuery: string;
  group: string;
  search: string;
  overOnly: boolean;
  includeUnassigned: boolean;
  project: string;
  version: string;
  parent: string;
  statusMode: 'all' | 'open' | 'done';
  deliveredOnly: boolean;
  query: string;
  actualComparison: ActualComparison | null;
};

// Every lookup below is prepared once per call: allocations by issue, booked minutes by member and
// day, the first member for each id and the issue filter per key. The views and the KPI therefore
// no longer scan all allocations for each issue, member or day.
export function selectCapacityData({
  plan, issues, week, weekDays, loadedQuery, group, search, overOnly,
  includeUnassigned, project, version, parent, statusMode, deliveredOnly,
  query, actualComparison,
}: CapacitySelectionInput) {
  const issueMap = new Map(issues.map((issue) => [issue.key, issue] as const));
  const weekDaySet = new Set(weekDays);
  const deliveredStatuses = new Set(plan.deliveredStatuses || []);
  const queryText = query.toLowerCase();
  const issueMatches = new Map<string, boolean>();
  const matchesIssue = (key: string) => {
    const known = issueMatches.get(key);
    if (known !== undefined) return known;
    const i = issueMap.get(key);
    const result = (
      (!loadedQuery || !!i) &&
      (!project || (i?.project || key.split('-')[0]) === project) &&
      (!version || !!i?.versions.includes(version)) &&
      (!parent || i?.parent === parent) &&
      (statusMode === 'all' || (statusMode === 'done' ? i?.category === 'done' : !!i && i.category !== 'done')) &&
      (!deliveredOnly || (!!i && deliveredStatuses.has(i.status))) &&
      (!query ||
        `${key} ${i?.title || ''}`.toLowerCase().includes(queryText))
    );
    issueMatches.set(key, result);
    return result;
  };
  const allocationsByIssue = new Map<string, Allocation[]>();
  for (const row of plan.allocations) {
    const list = allocationsByIssue.get(row.issue);
    if (list) list.push(row);
    else allocationsByIssue.set(row.issue, [row]);
  }
  const issueAllocations = (key: string) => allocationsByIssue.get(key) ?? [];
  const allWeekRows = plan.allocations.filter((a) => weekDaySet.has(a.date));
  const bookedInWeek = bookedLookup(allWeekRows);
  const bookedWeek = (member: string) => bookedInWeek(member);
  const bookedDay = (member: string, date: string) => bookedInWeek(member, date);
  const weekCapacity = new Map<Member, number>();
  const capacityOf = (m: Member) => {
    let value = weekCapacity.get(m);
    if (value === undefined) {
      value = weekDays.reduce((n, d) => n + available(m, d), 0);
      weekCapacity.set(m, value);
    }
    return value;
  };
  const overbookedOnSomeDay = (m: Member) => weekDays.some((d) => bookedDay(m.id, d) > available(m, d));
  const searchText = search.toLowerCase();
  const members = plan.members.filter(
    (m) =>
      (!group || m.group === group) &&
      `${m.name} ${m.id}`.toLowerCase().includes(searchText) &&
      (!overOnly || bookedWeek(m.id) > capacityOf(m) || overbookedOnSomeDay(m)),
  );
  const memberIds = new Set(members.map((m) => m.id));
  const memberFilterActive = !!group || !!search.trim() || overOnly;
  const visibleIssues = issues.filter((issue) => matchesIssue(issue.key) &&
    issueInMemberScope(issue, memberIds, issueAllocations(issue.key), memberFilterActive, includeUnassigned));
  const visibleIssueKeys = new Set(visibleIssues.map((issue) => issue.key));
  const scopeRows = allWeekRows.filter((a) =>
    matchesIssue(a.issue) && (!loadedQuery || visibleIssueKeys.has(a.issue)));
  const rows = scopeRows.filter((a) => memberIds.has(a.member) &&
    (!issueMap.has(a.issue) || visibleIssueKeys.has(a.issue)));
  const comparisonCandidates = [...new Set([
    ...rows.map((row) => row.issue),
    ...visibleIssues.map((issue) => issue.key),
  ])];
  const actualKeys = comparisonCandidates.slice(0, 100).sort();
  const currentActual = actualComparison?.week === week && actualComparison.keys.join('|') === actualKeys.join('|')
    ? actualComparison
    : null;
  const fullMemberRows = allWeekRows.filter((a) => memberIds.has(a.member));
  const deliveredOptions = [...new Set(issues.map((issue) => issue.status).filter(Boolean))].sort();
  const actualRows = (() => {
    if (!currentActual) return [];
    const result = new Map<string, { member: string; issue: string; planned: number; actual: number }>();
    for (const row of rows) {
      const key = `${row.member}\u0000${row.issue}`;
      const value = result.get(key) || { member: row.member, issue: row.issue, planned: 0, actual: 0 };
      value.planned += row.minutes;
      result.set(key, value);
    }
    for (const [memberId, byIssue] of Object.entries(currentActual.totals)) {
      if (!memberIds.has(memberId)) continue;
      for (const [issue, seconds] of Object.entries(byIssue)) {
        const key = `${memberId}\u0000${issue}`;
        const value = result.get(key) || { member: memberId, issue, planned: 0, actual: 0 };
        value.actual += Math.round(seconds / 60);
        result.set(key, value);
      }
    }
    return [...result.values()].sort((a, b) => a.member.localeCompare(b.member) || a.issue.localeCompare(b.issue));
  })();
  const totalCapacity = members.reduce((n, m) => n + capacityOf(m), 0);
  const totalBooked = fullMemberRows.reduce((n, a) => n + a.minutes, 0);
  const visibleBooked = rows.reduce((n, a) => n + a.minutes, 0);
  const overs = members.filter(overbookedOnSomeDay);
  const firstMemberById = new Map<string, Member>();
  for (const m of plan.members) if (!firstMemberById.has(m.id)) firstMemberById.set(m.id, m);
  const risks = new Set(
    fullMemberRows
      .filter((a) => {
        const i = issueMap.get(a.issue);
        const m = firstMemberById.get(a.member)!;
        return (
          (i?.due && a.date > i.due) ||
          bookedDay(m.id, a.date) > available(m, a.date)
        );
      })
      .map((a) => a.issue),
  );
  const unplanned = visibleIssues
    .filter(
      (i) =>
        i.category !== 'done',
    )
    .map((i) => ({
      ...i,
      left:
        i.remaining === null
          ? null
          : Math.max(
              0,
              i.remaining -
                issueAllocations(i.key)
                  .filter((a) => a.date >= week)
                  .reduce((n, a) => n + a.minutes, 0),
            ),
    }))
    .filter((i) => i.left === null || i.left > 0);
  const latePlanned = visibleIssues.filter((issue) => issue.category !== 'done' && !!issue.due &&
    issueAllocations(issue.key).some((row) => row.date >= week && row.date > issue.due));
  const groups = [
    ...new Set(plan.members.map((m) => m.group).filter(Boolean)),
  ].sort();
  return { issueMap, members, memberFilterActive, visibleIssues, rows, comparisonCandidates, actualKeys, currentActual, fullMemberRows, deliveredOptions, actualRows, totalCapacity, totalBooked, visibleBooked, overs, risks, unplanned, latePlanned, groups };
}
