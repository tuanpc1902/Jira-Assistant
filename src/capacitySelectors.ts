import { available, booked, issueInMemberScope, type CapacityIssue, type Plan } from '../shared/capacity.ts';

export type ActualComparison = {
  week: string;
  keys: string[];
  totals: Record<string, Record<string, number>>;
  names: Record<string, string>;
};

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

export function selectCapacityData({
  plan, issues, week, weekDays, loadedQuery, group, search, overOnly,
  includeUnassigned, project, version, parent, statusMode, deliveredOnly,
  query, actualComparison,
}: CapacitySelectionInput) {
  const issueMap = new Map(issues.map((issue) => [issue.key, issue] as const));
  const matchesIssue = (key: string) => {
    const i = issueMap.get(key);
    return (
      (!loadedQuery || !!i) &&
      (!project || (i?.project || key.split('-')[0]) === project) &&
      (!version || i?.versions.includes(version)) &&
      (!parent || i?.parent === parent) &&
      (statusMode === 'all' || (statusMode === 'done' ? i?.category === 'done' : !!i && i.category !== 'done')) &&
      (!deliveredOnly || (!!i && (plan.deliveredStatuses || []).includes(i.status))) &&
      (!query ||
        `${key} ${i?.title || ''}`.toLowerCase().includes(query.toLowerCase()))
    );
  };
  const allWeekRows = plan.allocations.filter((a) => weekDays.includes(a.date));
  const members = plan.members.filter(
    (m) =>
      (!group || m.group === group) &&
      `${m.name} ${m.id}`.toLowerCase().includes(search.toLowerCase()) &&
      (!overOnly ||
        booked(allWeekRows, m.id) >
          weekDays.reduce((n, d) => n + available(m, d), 0) ||
        weekDays.some((d) => booked(allWeekRows, m.id, d) > available(m, d))),
  );
  const memberIds = new Set(members.map((m) => m.id));
  const memberFilterActive = !!group || !!search.trim() || overOnly;
  const visibleIssues = issues.filter((issue) => matchesIssue(issue.key) &&
    issueInMemberScope(issue, memberIds, plan.allocations, memberFilterActive, includeUnassigned));
  const visibleIssueKeys = new Set(visibleIssues.map((issue) => issue.key));
  const scopeRows = plan.allocations.filter((a) => weekDays.includes(a.date) &&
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
      if (!members.some((person) => person.id === memberId)) continue;
      for (const [issue, seconds] of Object.entries(byIssue)) {
        const key = `${memberId}\u0000${issue}`;
        const value = result.get(key) || { member: memberId, issue, planned: 0, actual: 0 };
        value.actual += Math.round(seconds / 60);
        result.set(key, value);
      }
    }
    return [...result.values()].sort((a, b) => a.member.localeCompare(b.member) || a.issue.localeCompare(b.issue));
  })();
  const totalCapacity = members.reduce(
    (n, m) => n + weekDays.reduce((s, d) => s + available(m, d), 0),
    0,
  );
  const totalBooked = fullMemberRows.reduce((n, a) => n + a.minutes, 0);
  const visibleBooked = rows.reduce((n, a) => n + a.minutes, 0);
  const overs = members.filter((m) =>
    weekDays.some((d) => booked(allWeekRows, m.id, d) > available(m, d)),
  );
  const risks = new Set(
    fullMemberRows
      .filter((a) => {
        const i = issueMap.get(a.issue);
        const m = plan.members.find((m) => m.id === a.member)!;
        return (
          (i?.due && a.date > i.due) ||
          booked(allWeekRows, m.id, a.date) > available(m, a.date)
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
                plan.allocations
                  .filter((a) => a.issue === i.key && a.date >= week)
                  .reduce((n, a) => n + a.minutes, 0),
            ),
    }))
    .filter((i) => i.left === null || i.left > 0);
  const latePlanned = visibleIssues.filter((issue) => issue.category !== 'done' && !!issue.due &&
    plan.allocations.some((row) => row.issue === issue.key && row.date >= week && row.date > issue.due));
  const groups = [
    ...new Set(plan.members.map((m) => m.group).filter(Boolean)),
  ].sort();
  return { issueMap, members, memberFilterActive, visibleIssues, rows, comparisonCandidates, actualKeys, currentActual, fullMemberRows, deliveredOptions, actualRows, totalCapacity, totalBooked, visibleBooked, overs, risks, unplanned, latePlanned, groups };
}
