import {
  validDate,
  validPlan,
  type Allocation,
  type CapacityIssue,
  type Plan,
} from "../shared/capacity.ts";
import type { WeeklyDay } from "../shared/weeklyPlanning.ts";
import type { Log } from "./model";
import { readBackup, readCatalogMeta } from "./capacityPersistence.ts";

function parse(raw: string | null): unknown {
  try {
    return JSON.parse(raw || "null");
  } catch {
    return null;
  }
}
export function readWeeklyCache(
  storage: Pick<Storage, "getItem">,
  key: string,
  site: string,
) {
  const raw = storage.getItem(key);
  const value = parse(raw);
  const plan = validPlan(value) ? value : null;
  const catalogRaw = storage.getItem(key + ":catalog");
  const backup = { version: 1, site, plan, issues: parse(catalogRaw) };
  const validCatalog =
    plan &&
    readBackup(backup, site) &&
    new Set(backup.issues.map((issue) => issue.key)).size === backup.issues.length &&
    backup.issues.every(
      (issue) =>
        (!issue.due || validDate(issue.due)) &&
        (!issue.start || validDate(issue.start)) &&
        Number.isSafeInteger(issue.estimate) &&
        issue.estimate >= 0 &&
        (issue.remaining === null ||
          (Number.isSafeInteger(issue.remaining) && issue.remaining >= 0)),
    );
  return {
    raw,
    catalogRaw,
    plan,
    planInvalid: raw !== null && !plan,
    catalog: validCatalog ? backup.issues : [],
    catalogInvalid: catalogRaw !== null && !!plan && !validCatalog,
    catalogMissing: catalogRaw === null,
    meta: readCatalogMeta(storage.getItem(key + ":catalog-meta")),
  };
}
export function saveWeeklyPlan(
  storage: Pick<Storage, "getItem" | "setItem">,
  key: string,
  expected: string | null,
  next: Plan,
  expectedCatalog?: string | null,
) {
  if (
    storage.getItem(key) !== expected ||
    (expectedCatalog !== undefined &&
      storage.getItem(key + ":catalog") !== expectedCatalog)
  )
    throw Error("weekly:stale");
  if (!validPlan(next)) throw Error("weekly:cannotFit");
  const raw = JSON.stringify(next);
  storage.setItem(key, raw);
  return raw;
}

export type WeeklyActual = { logs: Log[]; limited: boolean };

export function validWeeklyActual(value: WeeklyActual) {
  return typeof value?.limited === "boolean" && Array.isArray(value.logs) && value.logs.every((log) =>
    log?.synced === true && typeof log.key === "string" && typeof log.title === "string" &&
    Number.isFinite(log.start) && Number.isFinite(log.seconds) && log.seconds >= 0);
}

type Entry = {
  key: string;
  title: string;
  allocations: Allocation[];
  planned: number;
  logged: number | null;
  draft: number;
};

// Compare by local start day and ticket, without assigning a worklog to an allocation.
// Durations in this view are seconds. A partial result only establishes lower bounds.
export function weeklyComparison(days: WeeklyDay[], drafts: Log[], actual: WeeklyActual | null,
  dateOf: (start: number) => string) {
  const complete = actual !== null && !actual.limited;
  const known = (seconds: number) => complete || seconds > 0 ? seconds : null;
  const byDate = new Map<string, Log[]>();
  for (const log of [...(actual?.logs ?? []).filter((row) => row.synced), ...drafts.filter((row) => !row.synced)]) {
    const date = dateOf(log.start);
    const rows = byDate.get(date) ?? [];
    rows.push(log);
    byDate.set(date, rows);
  }
  const rows = days.map((day) => {
    const entries = new Map<string, Entry>();
    function entry(key: string) {
      const row = entries.get(key) ?? { key, title: "", planned: 0, logged: known(0), draft: 0, allocations: [] };
      entries.set(key, row);
      return row;
    }
    for (const allocation of day.rows) {
      const row = entry(allocation.issue);
      row.allocations.push(allocation);
      row.planned += allocation.minutes * 60;
    }
    let logged = 0, draft = 0;
    for (const log of byDate.get(day.date) ?? []) {
      const row = entry(log.key);
      row.title ||= log.title;
      if (log.synced) {
        row.logged = known((row.logged ?? 0) + log.seconds);
        logged += log.seconds;
      } else {
        row.draft += log.seconds;
        draft += log.seconds;
      }
    }
    return { day, entries: [...entries.values()], logged: known(logged), draft,
      logGap: complete ? Math.max(0, day.capacity * 60 - logged) : null };
  });
  return {
    rows,
    limited: !!actual?.limited,
    logged: known(rows.reduce((sum, row) => sum + (row.logged ?? 0), 0)),
    draft: rows.reduce((sum, row) => sum + row.draft, 0),
    logGap: complete ? rows.reduce((sum, row) => sum + (row.logGap ?? 0), 0) : null,
  };
}

export function matchesWeeklyIssue(issue: CapacityIssue, query: string) {
  const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
  return !query.trim() || fold([issue.key, issue.title, issue.status, issue.assignee?.name].join(" ")).includes(fold(query.trim()));
}
