import { booked, dates, validAllocation, validDate, validPlan, type Allocation, type Plan } from './capacity';
import type { Issue, Log, User } from '../src/model';
import { z } from 'zod';

export type Standup = { id: string; date: string; person: string; yesterday: string; today: string; blockers: string };
export type AgendaItem = { id: string; meeting: string; title: string; issue: string; owner: string; minutes: number; done: boolean };
export type MeetingAction = { id: string; title: string; owner: string; due: string; issue: string; planDate: string; plannedMinutes: number; done: boolean; planned?: boolean; createdAt: number };
export type PlanSnapshot = { id: string; capturedAt: number; week: string; members: { id: string; name: string; capacity: number; planned: number }[]; allocations: Allocation[] };
export type MeetingData = { version: 1; standups: Standup[]; agenda: AgendaItem[]; actions: MeetingAction[]; decisions: Record<string, string>; meetingHours: Record<string, number>; snapshots: PlanSnapshot[] };
export type MeetingBlocker = { issue: Issue; reasons: string[] };
export type MeetingSummary = { done: Issue[]; active: Issue[]; blockers: MeetingBlocker[]; overdue: Issue[]; stale: Issue[]; worklogs: Log[]; loggedSeconds: number };

const empty = (): MeetingData => ({ version: 1, standups: [], agenda: [], actions: [], decisions: {}, meetingHours: {}, snapshots: [] });
const keyPattern = /^[A-Z][A-Z0-9_]*-\d+$/;
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(validDate);
const idSchema = z.string().min(1).max(100);
const standupSchema = z.object({ id: idSchema, date: dateSchema, person: z.string().max(120), yesterday: z.string().max(2000), today: z.string().max(2000), blockers: z.string().max(2000) });
const agendaSchema = z.object({ id: idSchema, meeting: z.string().regex(/^(?:day|week):\d{4}-\d\d-\d\d$/), title: z.string().min(1).max(300), issue: z.string().max(30).refine((value) => !value || keyPattern.test(value)), owner: z.string().max(120), minutes: z.number().int().min(5).max(240), done: z.boolean() });
const actionSchema = z.object({ id: idSchema, title: z.string().min(1).max(500), owner: z.string().max(120), due: z.union([z.literal(''), dateSchema]), issue: z.string().max(30).refine((value) => !value || keyPattern.test(value)), planDate: dateSchema, plannedMinutes: z.number().int().min(0).max(1440), done: z.boolean(), planned: z.boolean().optional(), createdAt: z.number().finite() });
const snapshotMemberSchema = z.object({ id: z.string().max(200), name: z.string().max(255), capacity: z.number().int().min(0), planned: z.number().int().min(0) });
const snapshotSchema = z.object({ id: idSchema, capturedAt: z.number().finite(), week: dateSchema, members: z.array(snapshotMemberSchema).max(500), allocations: z.array(z.unknown()).max(10000).refine((allocations) => allocations.every(validAllocation)) });
const meetingDataSchema = z.object({
  version: z.literal(1),
  standups: z.array(z.unknown()).catch([]).transform((items) => items.flatMap((item) => { const parsed = standupSchema.safeParse(item); return parsed.success ? [parsed.data] : []; })).transform((items) => items.slice(-500)),
  agenda: z.array(z.unknown()).catch([]).transform((items) => items.flatMap((item) => { const parsed = agendaSchema.safeParse(item); return parsed.success ? [parsed.data] : []; })).transform((items) => items.slice(-300)),
  actions: z.array(z.unknown()).catch([]).transform((items) => items.flatMap((item) => { const parsed = actionSchema.safeParse(item); return parsed.success ? [parsed.data] : []; })).transform((items) => items.slice(-1000)),
  decisions: z.record(z.string(), z.string()).catch({}).transform((items) => Object.fromEntries(Object.entries(items).filter(([key, value]) => /^(?:day|week):\d{4}-\d\d-\d\d$/.test(key) && value.length <= 10000))),
  meetingHours: z.record(z.string(), z.number().finite()).catch({}).transform((items) => Object.fromEntries(Object.entries(items).filter(([key, hours]) => key.length <= 200 && hours >= 0 && hours <= 40))),
  snapshots: z.array(z.unknown()).catch([]).transform((items) => items.flatMap((item) => { const parsed = snapshotSchema.safeParse(item); return parsed.success ? [{ ...parsed.data, allocations: parsed.data.allocations.map((allocation) => ({ ...(allocation as Allocation) })) }] : []; })).transform((items) => items.slice(-100)),
}).transform((value): MeetingData => ({ ...value, snapshots: value.snapshots as PlanSnapshot[] }));

export function meetingStorageKey(user: User | null) {
  return `ja-meetings-v1:${encodeURIComponent(user?.site || 'offline')}:${encodeURIComponent(user?.id || 'local')}`;
}

export function readMeetingData(raw: string | null): MeetingData {
  if (!raw) return empty();
  try {
    const parsed = meetingDataSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : empty();
  } catch {
    return empty();
  }
}

export function summarizeMeeting(issues: Issue[], worklogs: Log[], start: string, end: string, now = Date.now()): MeetingSummary {
  const done = issues.filter((issue) => issue.category === 'done' && !!issue.updated && issue.updated >= start && issue.updated < end);
  const active = issues.filter((issue) => issue.category !== 'done');
  const current = new Date(now);
  const today = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
  const overdue = active.filter((issue) => !!issue.due && issue.due < today);
  const stale = active.filter((issue) => {
    const updated = Date.parse(issue.updated || '');
    return Number.isFinite(updated) && now - updated >= 7 * 86400000;
  });
  const blockers = active.flatMap((issue) => {
    const reasons: string[] = [];
    if (/block|blocked|impediment|chặn|vướng/i.test(`${issue.status} ${(issue.labels || []).join(' ')}`)) reasons.push('blocked');
    if (overdue.some((item) => item.key === issue.key)) reasons.push('overdue');
    if (stale.some((item) => item.key === issue.key)) reasons.push('stale');
    if (!issue.assigneeInfo) reasons.push('unassigned');
    return reasons.length ? [{ issue, reasons }] : [];
  });
  const from = Date.parse(`${start}T00:00:00`), until = Date.parse(`${end}T00:00:00`);
  const logs = worklogs.filter((log) => log.synced && log.start >= from && log.start < until);
  return { done, active, blockers, overdue, stale, worklogs: logs, loggedSeconds: logs.reduce((sum, log) => sum + log.seconds, 0) };
}

export function capturePlanSnapshot(plan: Plan, week: string, capturedAt = Date.now()): PlanSnapshot {
  const weekDates = new Set(dates(week, shiftDate(week, 6)));
  const allocations = plan.allocations.filter((allocation) => weekDates.has(allocation.date)).map((allocation) => ({ ...allocation }));
  const members = plan.members.map((member) => ({
    id: member.id,
    name: member.name,
    capacity: [...weekDates].reduce((sum, date) => sum + (member.exceptions[date]?.minutes ?? member.week[new Date(`${date}T12:00:00Z`).getUTCDay()] ?? 0), 0),
    planned: booked(allocations, member.id),
  }));
  return { id: crypto.randomUUID(), capturedAt, week, members, allocations };
}

export function shiftDate(date: string, amount: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export function readCapacityPlan(user: User | null): Plan | null {
  try {
    const site = user?.site || 'offline';
    const value = JSON.parse(localStorage.getItem(`ja-capacity-v1:${site}:${user?.id || 'local'}`) || 'null');
    return validPlan(value) ? value : null;
  } catch {
    return null;
  }
}

export function meetingMarkdown(data: MeetingData, summary: MeetingSummary, period: { key: string; start: string; end: string; title: string }, labels: Record<string, string>) {
  const lastDay = shiftDate(period.end, -1);
  const lines = [`# ${period.title}`, `**${period.start} — ${lastDay}**`, '', `## ${labels.summary}`, `- ${labels.completed}: ${summary.done.length}`, `- ${labels.active}: ${summary.active.length}`, `- ${labels.attention}: ${summary.blockers.length}`, `- ${labels.worklog}: ${(summary.loggedSeconds / 3600).toFixed(1)}h`, '', `## ${labels.blockers}`];
  lines.push(...(summary.blockers.length ? summary.blockers.map(({ issue, reasons }) => `- **${issue.key}** ${issue.title} — ${reasons.map((reason) => labels[reason] || reason).join(', ')}`) : [`- ${labels.noBlockers}`]));
  lines.push('', `## ${labels.standup}`);
  const standups = data.standups.filter((entry) => entry.date >= period.start && entry.date < period.end);
  lines.push(...(standups.length ? standups.map((entry) => `### ${entry.person || '—'}\n- ${labels.yesterday}: ${entry.yesterday || '—'}\n- ${labels.today}: ${entry.today || '—'}\n- ${labels.blockersLabel}: ${entry.blockers || '—'}`) : [`- ${labels.noStandup}`]));
  lines.push('', `## ${labels.agenda}`);
  lines.push(...data.agenda.filter((item) => item.meeting === period.key && !item.done).map((item) => `- [ ] ${item.title}${item.issue ? ` (${item.issue})` : ''} · ${item.minutes} ${labels.minutes}${item.owner ? ` · ${item.owner}` : ''}`));
  lines.push('', `## ${labels.decisions}`, data.decisions[period.key] || labels.noDecisions, '', `## ${labels.actions}`);
  const actions = data.actions.filter((item) => !item.done && (!item.due || item.due <= lastDay));
  lines.push(...(actions.length ? actions.map((item) => `- [ ] ${item.title}${item.issue ? ` (${item.issue})` : ''}${item.owner ? ` · ${item.owner}` : ''}${item.due ? ` · ${labels.due} ${item.due}` : ''}`) : [`- ${labels.noActions}`]));
  lines.push('', `_${labels.disclaimer}_`);
  return lines.join('\n');
}

export function emptyMeetingData() { return empty(); }
