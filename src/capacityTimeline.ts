import { available, shift, validDate, type CapacityIssue, type Member } from '../shared/capacity.ts';

// The Jira timeline in Schedule places each ticket from its Jira fields, not from the local plan:
// before review it runs from Start date over its Man days, from Code Review on it sits on Dev Due
// Date. It only shows where work lands; it never creates or changes allocations.

/** Minutes in one man day. A man day is one working day of the assignee, counted as 8h of load. */
export const manDayMinutes = 480;
/** Longest span read from Man days, matching the 366-day limit of allocations. */
const maxSpanDays = 366;
const developmentNames = new Set(['open', 'devtodo', 'inprogress']);

export type TimelinePhase = 'development' | 'review';
export type TimelineMissing = 'start' | 'manDays' | 'devDue';
export type TimelineBar = {
  issue: CapacityIssue;
  phase: TimelinePhase;
  from: string;
  to: string;
  /** Load per day the bar covers; days the assignee does not work are left out. */
  days: Map<string, number>;
  minutes: number;
};
export type TimelinePlacement = { bar: TimelineBar } | { missing: TimelineMissing };
export type TimelineLaneItem = { bar: TimelineBar; first: number; span: number; before: boolean; after: boolean };
export type TimelineMember = { lanes: TimelineLaneItem[][]; load: Map<string, number> };
export type TimelineIssue = { issue: CapacityIssue; member: string; missing: TimelineMissing };

// Open, Dev To Do and In Progress, and any status Jira counts as not started, are development.
// Code Review and every status after it, Done included, are placed by Dev Due Date.
export function timelinePhase(issue: Pick<CapacityIssue, 'status' | 'category'>): TimelinePhase {
  const name = issue.status.toLowerCase().replace(/[\s_-]+/g, '');
  return developmentNames.has(name) || issue.category === 'new' ? 'development' : 'review';
}

export function placeIssue(issue: CapacityIssue, member: Member): TimelinePlacement {
  if (timelinePhase(issue) === 'review') {
    if (!issue.devDue || !validDate(issue.devDue)) return { missing: 'devDue' };
    const minutes = Math.max(0, issue.remaining ?? 0);
    return { bar: { issue, phase: 'review', from: issue.devDue, to: issue.devDue, days: new Map([[issue.devDue, minutes]]), minutes } };
  }
  if (!issue.start || !validDate(issue.start)) return { missing: 'start' };
  if (!issue.manDays || !Number.isFinite(issue.manDays) || issue.manDays <= 0) return { missing: 'manDays' };
  const days = new Map<string, number>();
  let left = issue.manDays;
  let date = issue.start;
  let last = issue.start;
  for (let step = 0; left > 1e-9 && step < maxSpanDays; step++, date = shift(date, 1)) {
    if (available(member, date) <= 0) continue;
    const part = Math.min(left, 1);
    days.set(date, Math.round(part * manDayMinutes));
    left -= part;
    last = date;
  }
  // Starting on a day off moves the bar to the first working day; a person with no working day
  // in range still gets a one-day bar on Start date, so the ticket is not silently dropped.
  const from = days.keys().next().value ?? issue.start;
  const minutes = [...days.values()].reduce((sum, value) => sum + value, 0);
  return { bar: { issue, phase: 'development', from, to: last < from ? from : last, days, minutes } };
}

// Bars and load per member for the days shown. `issues` gives the load (the whole catalog, like
// the plan's day totals); `shown` gives the bars, after the ticket filters.
export function buildTimeline(issues: CapacityIssue[], shown: Set<string>, members: Member[], days: string[]) {
  const byMember = new Map<string, TimelineMember>();
  const missing: TimelineIssue[] = [];
  const memberById = new Map(members.map((member) => [member.id, member] as const));
  const index = new Map(days.map((date, i) => [date, i] as const));
  const first = days[0];
  const last = days[days.length - 1];
  const items = new Map<string, TimelineLaneItem[]>();
  for (const issue of issues) {
    const member = issue.assignee && memberById.get(issue.assignee.id);
    if (!member) continue;
    const placed = placeIssue(issue, member);
    if ('missing' in placed) {
      if (shown.has(issue.key)) missing.push({ issue, member: member.id, missing: placed.missing });
      continue;
    }
    const { bar } = placed;
    if (bar.to < first || bar.from > last) continue;
    const entry = byMember.get(member.id) ?? { lanes: [], load: new Map<string, number>() };
    byMember.set(member.id, entry);
    for (const [date, minutes] of bar.days) {
      if (index.has(date)) entry.load.set(date, (entry.load.get(date) ?? 0) + minutes);
    }
    if (!shown.has(issue.key)) continue;
    const start = bar.from < first ? 0 : index.get(bar.from)!;
    const end = bar.to > last ? days.length - 1 : index.get(bar.to)!;
    const list = items.get(member.id) ?? [];
    list.push({ bar, first: start, span: end - start + 1, before: bar.from < first, after: bar.to > last });
    items.set(member.id, list);
  }
  for (const [id, list] of items) {
    list.sort((a, b) => a.first - b.first || b.span - a.span || a.bar.issue.key.localeCompare(b.bar.issue.key));
    // Each bar goes to the first lane whose last bar ends before it starts.
    const lanes: TimelineLaneItem[][] = [];
    for (const item of list) {
      const lane = lanes.find((row) => {
        const end = row[row.length - 1];
        return end.first + end.span <= item.first;
      });
      if (lane) lane.push(item);
      else lanes.push([item]);
    }
    byMember.get(id)!.lanes = lanes;
  }
  missing.sort((a, b) => a.issue.key.localeCompare(b.issue.key, undefined, { numeric: true }));
  return { byMember, missing };
}
