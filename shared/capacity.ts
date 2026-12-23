// Shared planner contract. Hours are integer minutes; dates are ISO calendar dates.
export type Member = {
  id: string;
  name: string;
  avatarUrl?: string;
  group: string;
  week: number[];
  exceptions: Record<string, { minutes: number; reason: string }>;
};
export type Allocation = {
  id: string;
  issue: string;
  member: string;
  date: string;
  minutes: number;
  note: string;
};
export type Milestone = {
  id: string;
  name: string;
  date: string;
  kind: string;
};
export type CapacityIssue = {
  key: string;
  title: string;
  project: string;
  assignee?: { id: string; name: string; avatarUrl?: string };
  status: string;
  category: string;
  parent: string;
  /** Shown next to the key in filters; missing in catalogs saved before it was read. */
  parentTitle?: string;
  versions: string[];
  due: string;
  start: string;
  estimate: number;
  remaining: number | null;
  updated: string;
  /** Jira "Man days" field; missing when the site has no such field or the issue leaves it empty. */
  manDays?: number;
  /** Jira "Dev Due Date" field as an ISO date. */
  devDue?: string;
};
export function issueInMemberScope(
  issue: CapacityIssue,
  memberIds: Set<string>,
  allocations: Allocation[],
  active: boolean,
  includeUnassigned: boolean,
) {
  if (!active) return true;
  if (!issue.assignee) return includeUnassigned || allocations.some((row) => row.issue === issue.key && memberIds.has(row.member));
  return memberIds.has(issue.assignee.id) || allocations.some((row) => row.issue === issue.key && memberIds.has(row.member));
}
export type RemotePlan = {
  version: 1;
  revision: string;
  allocations: Allocation[];
};
export type Plan = {
  version: 1;
  revision: string;
  members: Member[];
  allocations: Allocation[];
  milestones: Milestone[];
  remote: Record<string, string | null>;
  dirty: string[];
  sharedCalendarIssue?: string;
  sharedCalendarRevision?: string | null;
  deliveredStatuses?: string[];
};
export type SharedCalendar = {
  version: 1;
  revision: string;
  members: Member[];
  milestones: Milestone[];
  deliveredStatuses: string[];
};
export type CapacityResult = {
  issues: CapacityIssue[];
  plans: Record<string, RemotePlan | null>;
  more: boolean;
  warnings: string[];
};
export const capacityProperty = 'jira-assistant.capacity.v1';
export const calendarProperty = 'jira-assistant.capacity-calendar.v1';
export const defaultWeek = [0, 480, 480, 480, 480, 480, 0];
export const validDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
export function shift(date: string, offset: number) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
export function dates(from: string, to: string): string[] {
  if (
    !validDate(from) ||
    !validDate(to) ||
    to < from ||
    (Date.parse(to) - Date.parse(from)) / 86400000 > 366
  )
    throw Error('capacity:invalidRange');
  const result = [];
  for (let d = from; d <= to; d = shift(d, 1)) result.push(d);
  return result;
}
export function available(member: Member, date: string) {
  return (
    member.exceptions[date]?.minutes ??
    member.week[new Date(date + 'T12:00:00Z').getUTCDay()]
  );
}
export function booked(rows: Allocation[], member: string, date?: string) {
  return rows
    .filter((a) => a.member === member && (!date || a.date === date))
    .reduce((n, a) => n + a.minutes, 0);
}
// Gives the same totals as `booked(rows, member, date?)` after one pass over `rows`, for screens
// that ask for every member and day instead of filtering all rows on each lookup.
export function bookedLookup(rows: Allocation[]) {
  const byMember = new Map<string, number>();
  const byDay = new Map<string, number>();
  for (const a of rows) {
    const dayKey = `${a.member}\u0000${a.date}`;
    byMember.set(a.member, (byMember.get(a.member) ?? 0) + a.minutes);
    byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + a.minutes);
  }
  return (member: string, date?: string) =>
    (date ? byDay.get(`${member}\u0000${date}`) : byMember.get(member)) ?? 0;
}
export function level(used: number, capacity: number) {
  return used > capacity
    ? 'over'
    : !capacity
      ? 'off'
      : used / capacity >= 0.85
        ? 'full'
        : used / capacity >= 0.5
          ? 'balanced'
          : 'free';
}
export function percent(used: number, capacity: number) {
  return capacity
    ? `${Math.round((used / capacity) * 100)}%`
    : used
      ? '∞'
      : '-';
}
const string = (v: unknown, max = 255): v is string =>
  typeof v === 'string' && v.length <= max;
const minutes = (v: unknown): v is number =>
  Number.isInteger(v) && Number(v) >= 0 && Number(v) <= 1440;
export function validMember(m: any): m is Member {
  return !!m && string(m.id, 200) && !!m.id && string(m.name) && !!m.name.trim() &&
    (m.avatarUrl === undefined || (string(m.avatarUrl, 2048) && /^https:\/\//i.test(m.avatarUrl))) &&
    string(m.group) && Array.isArray(m.week) && m.week.length === 7 && m.week.every(minutes) &&
    !!m.exceptions && typeof m.exceptions === 'object' && !Array.isArray(m.exceptions) &&
    Object.entries(m.exceptions).length <= 1000 && Object.entries(m.exceptions).every(
      ([d, v]: [string, any]) => validDate(d) && minutes(v?.minutes) && string(v.reason),
    );
}
export function validSharedCalendar(value: any): value is SharedCalendar {
  return value?.version === 1 && string(value.revision, 100) && !!value.revision &&
    Array.isArray(value.members) && value.members.length <= 500 && value.members.every(validMember) &&
    new Set(value.members.map((m: Member) => m.id)).size === value.members.length &&
    Array.isArray(value.milestones) && value.milestones.length <= 500 && value.milestones.every(
      (m: any) => string(m?.id, 100) && string(m?.name) && validDate(m?.date) && string(m?.kind),
    ) && Array.isArray(value.deliveredStatuses) && value.deliveredStatuses.length <= 100 &&
    value.deliveredStatuses.every((status: any) => string(status, 100) && !!status.trim()) &&
    new Set(value.deliveredStatuses).size === value.deliveredStatuses.length;
}
export function validAllocation(a: any): a is Allocation {
  return (
    a &&
    string(a.id, 100) &&
    !!a.id &&
    /^[A-Z][A-Z0-9_]*-\d+$/.test(a.issue) &&
    string(a.member, 200) &&
    !!a.member &&
    validDate(a.date) &&
    minutes(a.minutes) &&
    a.minutes > 0 &&
    string(a.note, 1000)
  );
}
export function validRemote(p: any, issue: string): p is RemotePlan {
  return (
    p?.version === 1 &&
    string(p.revision, 100) &&
    !!p.revision &&
    Array.isArray(p.allocations) &&
    p.allocations.length <= 500 &&
    p.allocations.every((a: any) => validAllocation(a) && a.issue === issue) &&
    new Set(p.allocations.map((a: any) => a.id)).size === p.allocations.length
  );
}
export function validPlan(p: any): p is Plan {
  return (
    p?.version === 1 &&
    string(p.revision, 100) &&
    Array.isArray(p.members) &&
    p.members.length <= 500 &&
    p.members.every(validMember) &&
    new Set(p.members.map((m: any) => m.id)).size === p.members.length &&
    Array.isArray(p.allocations) &&
    p.allocations.length <= 10000 &&
    p.allocations.every(
      (a: any) =>
        validAllocation(a) && p.members.some((m: any) => m.id === a.member),
    ) &&
    new Set(p.allocations.map((a: any) => a.id)).size ===
      p.allocations.length &&
    Array.isArray(p.milestones) &&
    p.milestones.length <= 500 &&
    p.milestones.every(
      (m: any) =>
        string(m.id, 100) &&
        string(m.name) &&
        validDate(m.date) &&
        string(m.kind),
    ) &&
    p.remote &&
    typeof p.remote === 'object' &&
    !Array.isArray(p.remote) &&
    Object.entries(p.remote).every(
      ([key, v]) =>
        /^[A-Z][A-Z0-9_]*-\d+$/.test(key) && (v === null || string(v, 100)),
    ) &&
    Array.isArray(p.dirty) &&
    p.dirty.every(
      (key: any) =>
        typeof key === 'string' && /^[A-Z][A-Z0-9_]*-\d+$/.test(key),
    ) &&
    (p.sharedCalendarIssue === undefined || (typeof p.sharedCalendarIssue === 'string' && /^[A-Z][A-Z0-9_]*-\d+$/.test(p.sharedCalendarIssue))) &&
    (p.sharedCalendarRevision === undefined || p.sharedCalendarRevision === null || string(p.sharedCalendarRevision, 100)) &&
    (p.deliveredStatuses === undefined || (Array.isArray(p.deliveredStatuses) && p.deliveredStatuses.length <= 100 && p.deliveredStatuses.every((s: any) => string(s, 100) && !!s.trim()) && new Set(p.deliveredStatuses).size === p.deliveredStatuses.length))
  );
}
export function fit(
  plan: Plan,
  member: string,
  from: string,
  to: string,
  requested: number,
) {
  const person = plan.members.find((m) => m.id === member);
  if (!person || !Number.isSafeInteger(requested) || requested < 1)
    throw Error('capacity:invalid');
  let left = requested;
  const slots: { date: string; minutes: number }[] = [];
  for (const date of dates(from, to)) {
    const amount = Math.min(
      left,
      Math.max(
        0,
        available(person, date) - booked(plan.allocations, member, date),
      ),
    );
    if (amount) {
      slots.push({ date, minutes: amount });
      left -= amount;
    }
  }
  return { slots, left };
}

export type ScheduleSuggestion = Pick<Allocation, 'issue' | 'member' | 'date' | 'minutes'>;
export function suggestSchedule(
  plan: Plan,
  issues: Array<{ key: string; remaining: number | null; due?: string; start?: string; assignee?: { id: string } }>,
  memberIds: string[],
  from: string,
  to: string,
  allowReassignment = false,
  constraints: { notBefore?: string; respectIssueDates?: boolean } = {},
) {
  const days = dates(from, to);
  const people = plan.members.filter((m) => memberIds.includes(m.id));
  const projected = [...plan.allocations];
  const suggestions: ScheduleSuggestion[] = [];
  const unfilled: Array<{ issue: string; minutes: number }> = [];
  const queue = issues
    .filter((i) => i.remaining != null && i.remaining > 0)
    .sort((a, b) => (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99') || a.key.localeCompare(b.key));
  for (const issue of queue) {
    let left = issue.remaining!;
    for (const date of days) {
      if (!left) break;
      if (constraints.notBefore && date < constraints.notBefore) continue;
      if (constraints.respectIssueDates &&
        ((issue.start && date < issue.start) || (issue.due && date > issue.due))) continue;
      const candidates = people
        .filter((person) => allowReassignment || !issue.assignee?.id || person.id === issue.assignee.id)
        .map((person) => {
          const cap = available(person, date);
          const used = booked(projected, person.id, date);
          return { person, cap, used, free: Math.max(0, cap - used) };
        })
        .filter((candidate) => candidate.free > 0)
        .sort((a, b) => {
          const loadA = a.used / Math.max(1, a.cap) - (a.person.id === issue.assignee?.id ? 0.12 : 0);
          const loadB = b.used / Math.max(1, b.cap) - (b.person.id === issue.assignee?.id ? 0.12 : 0);
          return loadA - loadB || b.free - a.free;
        });
      for (const candidate of candidates) {
        const minutes = Math.min(left, candidate.free);
        suggestions.push({ issue: issue.key, member: candidate.person.id, date, minutes });
        projected.push({ id: `suggestion-${suggestions.length}`, issue: issue.key, member: candidate.person.id, date, minutes, note: '' });
        left -= minutes;
        if (!left) break;
      }
    }
    if (left) unfilled.push({ issue: issue.key, minutes: left });
  }
  return { suggestions, unfilled, noEstimate: issues.filter((i) => i.remaining == null).map((i) => i.key) };
}
