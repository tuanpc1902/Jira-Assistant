import {
  validPlan,
  type CapacityIssue,
  type Plan,
} from "../shared/capacity.ts";
import { readBackup } from "./capacityPersistence.ts";

export type PlannedDailyIssue = {
  key: string;
  title: string;
  status: string;
  members: string[];
  missingMetadata: boolean;
};

function parse(raw: string | null): unknown {
  try {
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function readDailyCapacity(
  planRaw: string | null,
  catalogRaw: string | null,
  date: string,
) {
  const parsedPlan = parse(planRaw);
  const plan: Plan | null = validPlan(parsedPlan) ? parsedPlan : null;
  const parsedCatalog = parse(catalogRaw);
  const catalog: CapacityIssue[] =
    plan &&
    readBackup(
      { version: 1, site: "local", plan, issues: parsedCatalog },
      "local",
    )
      ? (parsedCatalog as CapacityIssue[])
      : [];
  const metadata = new Map(catalog.map((issue) => [issue.key, issue]));
  const byKey = new Map<string, PlannedDailyIssue>();
  for (const allocation of plan?.allocations || []) {
    if (allocation.date !== date) continue;
    const issue = metadata.get(allocation.issue);
    const person = plan!.members.find(
      (member) => member.id === allocation.member,
    );
    const current = byKey.get(allocation.issue) || {
      key: allocation.issue,
      title: issue?.title || allocation.issue,
      status: issue?.status || "",
      members: [],
      missingMetadata: !issue,
    };
    if (person && !current.members.includes(person.name))
      current.members.push(person.name);
    byKey.set(allocation.issue, current);
  }
  return {
    allocations: plan?.allocations.filter(row => row.date === date) ?? [],
    planned: [...byKey.values()].sort((a, b) => a.key.localeCompare(b.key)),
    invalid:
      (planRaw !== null && !plan) ||
      (catalogRaw !== null && !Array.isArray(parsedCatalog)) ||
      (catalogRaw !== null &&
        !!plan &&
        catalog.length === 0 &&
        Array.isArray(parsedCatalog) &&
        parsedCatalog.length > 0),
  };
}
