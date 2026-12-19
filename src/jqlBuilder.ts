export type IssueJqlFields = {
  project: string;
  assignee: "current" | "unassigned" | "any" | "custom";
  assigneeText: string;
  devTeam: DevTeamFilter;
  status: string;
  issueType: string;
  summary: string;
  includeDone: boolean;
};

export type IssueJqlPreset = { id: string; name: string; jql: string };

const quoted = (value: string) =>
  `"${value.trim().replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

export type DevTeamFilter = {
  value: string;
  fieldId: string;
  operator: "=" | "~";
};
export const emptyDevTeamFilter: DevTeamFilter = {
  value: "",
  fieldId: "",
  operator: "=",
};
export function validDevTeamFilter(value: unknown): value is DevTeamFilter {
  if (!value || typeof value !== "object") return false;
  const filter = value as Partial<DevTeamFilter>;
  return (
    typeof filter.value === "string" &&
    filter.value.length <= 255 &&
    typeof filter.fieldId === "string" &&
    /^\d{0,20}$/.test(filter.fieldId) &&
    (filter.operator === "=" || filter.operator === "~")
  );
}

function devTeamClause(filter: DevTeamFilter) {
  if (!filter.value.trim() || !validDevTeamFilter(filter)) return "";
  const field = filter.fieldId ? `cf[${filter.fieldId}]` : '"Dev Team"';
  const rawJiraTeamId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(filter.value.trim());
  const value =
    filter.operator === "=" && (/^\d+$/.test(filter.value.trim()) || rawJiraTeamId)
      ? filter.value.trim()
      : quoted(filter.value);
  return `${field} ${filter.operator} ${value}`;
}

export function appendJqlCondition(
  jql: string,
  clause: string,
  orderBy = "updated DESC",
) {
  const order = [
    ...jql.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\border\s+by\b/gi),
  ].find((match) => /^order/i.test(match[0]));
  const conditions = jql.slice(0, order?.index ?? jql.length).trim();
  return `${conditions ? `(${conditions}) AND ` : ""}${clause} ORDER BY ${orderBy}`;
}

export function addDevTeamToJql(jql: string, filter: DevTeamFilter) {
  const clause = devTeamClause(filter);
  if (!clause) return jql;
  const order = [
    ...jql.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\border\s+by\b/gi),
  ].find((match) => /^order/i.test(match[0]));
  const conditions = jql.slice(0, order?.index ?? jql.length).trim();
  const sort = order ? ` ${jql.slice(order.index).trim()}` : "";
  return `${conditions ? `(${conditions}) AND ` : ""}${clause}${sort}`;
}

export function buildIssueJql(fields: IssueJqlFields) {
  const clauses: string[] = [];
  if (fields.project.trim())
    clauses.push(`project = ${quoted(fields.project)}`);
  if (fields.assignee === "current") clauses.push("assignee = currentUser()");
  else if (fields.assignee === "unassigned") clauses.push("assignee IS EMPTY");
  else if (fields.assignee === "custom" && fields.assigneeText.trim())
    clauses.push(`assignee = ${quoted(fields.assigneeText)}`);
  const team = devTeamClause(fields.devTeam);
  if (team) clauses.push(team);
  if (fields.status.trim()) clauses.push(`status = ${quoted(fields.status)}`);
  if (fields.issueType.trim())
    clauses.push(`issuetype = ${quoted(fields.issueType)}`);
  if (fields.summary.trim())
    clauses.push(`summary ~ ${quoted(fields.summary)}`);
  if (!fields.includeDone) clauses.push("statusCategory != Done");
  return `${clauses.length ? `${clauses.join(" AND ")} ` : ""}ORDER BY updated DESC`;
}

export function readIssueJqlPresets(raw: string | null): IssueJqlPreset[] {
  try {
    const value = JSON.parse(raw || "[]");
    if (!Array.isArray(value)) return [];
    return value
      .filter(
        (item): item is IssueJqlPreset =>
          !!item &&
          typeof item.id === "string" &&
          typeof item.name === "string" &&
          typeof item.jql === "string" &&
          item.name.length <= 100 &&
          item.jql.length <= 4000,
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}
