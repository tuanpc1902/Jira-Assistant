import { available, validPlan } from "../shared/capacity.ts";
import { readDailyCapacity } from "./dailyReviewData.ts";

// End-of-day check: how much of the day is still unlogged, and which planned work has no time
// recorded or drafted yet. Only suggests; nothing is written anywhere.
type DayLog = { key: string; seconds: number; synced: boolean };

export type DayWrapUp = {
  status: "ready" | "unknown" | "future";
  loggedSeconds: number | null;
  draftSeconds: number | null;
  missingSeconds: number | null;
  suggestions: { key: string; title: string; seconds: number }[];
};

export function dayWrapUp(input: {
  date: string;
  today: string;
  capacityMinutes: number | null;
  allocations: { issue: string; minutes: number }[];
  titles: Record<string, string>;
  logs: DayLog[];
  logsKnown: boolean;
}): DayWrapUp {
  if (input.date > input.today)
    return { status: "future", loggedSeconds: null, draftSeconds: null, missingSeconds: null, suggestions: [] };
  // Logged hours that could not be loaded are unknown, not zero.
  if (!input.logsKnown)
    return { status: "unknown", loggedSeconds: null, draftSeconds: null, missingSeconds: null, suggestions: [] };
  const sum = (rows: DayLog[]) => rows.reduce((total, row) => total + row.seconds, 0);
  const loggedSeconds = sum(input.logs.filter((row) => row.synced));
  const draftSeconds = sum(input.logs.filter((row) => !row.synced));
  const accounted = new Map<string, number>();
  for (const row of input.logs) accounted.set(row.key, (accounted.get(row.key) ?? 0) + row.seconds);
  const planned = new Map<string, number>();
  for (const row of input.allocations) planned.set(row.issue, (planned.get(row.issue) ?? 0) + row.minutes * 60);
  const suggestions = [...planned]
    .map(([key, seconds]) => ({ key, title: input.titles[key] || key, seconds: seconds - (accounted.get(key) ?? 0) }))
    .filter((row) => row.seconds >= 60)
    .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  return {
    status: "ready",
    loggedSeconds,
    draftSeconds,
    missingSeconds: input.capacityMinutes === null ? null : Math.max(0, input.capacityMinutes * 60 - loggedSeconds),
    suggestions,
  };
}

// The user's own slice of the saved Capacity plan for one day. Capacity is null (unknown) when the
// plan is missing or damaged or the user is not on the roster.
export function myDayPlan(planRaw: string | null, catalogRaw: string | null, userId: string, date: string) {
  const { allocations, planned } = readDailyCapacity(planRaw, catalogRaw, date);
  let capacityMinutes: number | null = null;
  try {
    const plan: unknown = JSON.parse(planRaw ?? "null");
    const member = validPlan(plan) ? plan.members.find((row) => row.id === userId) : undefined;
    if (member) capacityMinutes = available(member, date);
  } catch {
    /* A damaged plan leaves the capacity unknown. */
  }
  return {
    capacityMinutes,
    allocations: allocations.filter((row) => row.member === userId).map((row) => ({ issue: row.issue, minutes: row.minutes })),
    titles: Object.fromEntries(planned.filter((row) => !row.missingMetadata).map((row) => [row.key, row.title])),
  };
}
