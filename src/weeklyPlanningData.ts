import {
  validDate,
  validPlan,
  type CapacityIssue,
  type Plan,
} from "../shared/capacity.ts";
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
  const issues = parse(catalogRaw);
  const validCatalog =
    plan &&
    readBackup({ version: 1, site, plan, issues }, site) &&
    (issues as CapacityIssue[]).every(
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
    catalog: validCatalog ? (issues as CapacityIssue[]) : [],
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
  storage.setItem(key, JSON.stringify(next));
}
