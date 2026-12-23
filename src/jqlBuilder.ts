export type JqlUser = { id: string; name: string };
export type IssueJqlFields = {
  projects: string[];
  assignee: "current" | "unassigned" | "any" | "custom";
  assignees: JqlUser[];
  devTeam: DevTeamFilter;
  statuses: string[];
  issueTypes: string[];
  priorities: string[];
  labels: string[];
  summary: string;
  includeDone: boolean;
  sprint: "any" | "open";
  updated: "" | "-1d" | "-7d" | "-30d";
  due: "" | "overdue" | "week" | "none";
};

export type IssueJqlPreset = { id: string; name: string; jql: string };

export const quoted = (value: string) =>
  `"${value.trim().replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

// Value for a `~` text search. Jira's text search treats + - & | ! ( ) { } [ ] ^ ~ * ? \ : as
// operators, so they are escaped (a backslash, itself escaped inside the JQL string).
const textValue = (value: string) =>
  `"${value
    .trim()
    .replace(/[+\-&|!(){}[\]^~*?:\\]/g, (char) => `\\\\${char === "\\" ? "\\\\" : char}`)
    .replace(/"/g, '\\"')}"`;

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

function balanced(text: string) {
  let depth = 0;
  for (const char of text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, "")) {
    if (char === "(") depth++;
    if (char === ")" && --depth < 0) return false;
  }
  return depth === 0;
}

// Undoes addDevTeamToJql. Returns null unless joining the two parts again gives exactly the same JQL.
export function splitDevTeamFromJql(query: string): { jql: string; devTeam: DevTeamFilter } | null {
  const order = [
    ...query.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\border\s+by\b/gi),
  ].find((match) => /^order/i.test(match[0]));
  const conditions = query.slice(0, order?.index ?? query.length).trim();
  const sort = order ? query.slice(order.index).trim() : "";
  const match = conditions.match(
    /^(?:\(([^]*)\) AND )?(?:cf\[(\d{1,20})\]|"Dev Team") (=|~) ("(?:\\.|[^"\\])*"|[\w-]+)$/,
  );
  if (!match || !balanced(match[1] ?? "")) return null;
  const jql = [match[1] ?? "", sort].filter(Boolean).join(" ");
  const value = match[4].startsWith('"') ? match[4].slice(1, -1).replace(/\\([^])/g, "$1") : match[4];
  const devTeam: DevTeamFilter = { value, fieldId: match[2] ?? "", operator: match[3] as "=" | "~" };
  return addDevTeamToJql(jql, devTeam) === query ? { jql, devTeam } : null;
}

export const emptyIssueJqlFields: IssueJqlFields = {
  projects: [], assignee: "current", assignees: [], devTeam: { value: "", fieldId: "", operator: "=" },
  statuses: [], issueTypes: [], priorities: [], labels: [], summary: "", includeDone: false,
  sprint: "any", updated: "", due: "",
};

// One value is `field = "v"`; several are `field in ("a", "b")`, like Jira's multi-select filters.
export function listClause(field: string, values: string[]) {
  const picked = [...new Set(values.map((value) => value.trim()).filter(Boolean))];
  if (!picked.length) return "";
  return picked.length === 1 ? `${field} = ${quoted(picked[0])}` : `${field} in (${picked.map(quoted).join(", ")})`;
}

const dueClauses = {
  overdue: "duedate < startOfDay()",
  week: "duedate >= startOfDay() AND duedate <= 7d",
  none: "duedate IS EMPTY",
} as const;

export function buildIssueJql(fields: IssueJqlFields) {
  const clauses: string[] = [];
  clauses.push(listClause("project", fields.projects));
  if (fields.assignee === "current") clauses.push("assignee = currentUser()");
  else if (fields.assignee === "unassigned") clauses.push("assignee IS EMPTY");
  else if (fields.assignee === "custom")
    clauses.push(fields.assignees.length ? `assignee in (${fields.assignees.map((user) => quoted(user.id)).join(", ")})` : "");
  clauses.push(devTeamClause(fields.devTeam));
  clauses.push(listClause("status", fields.statuses));
  clauses.push(listClause("issuetype", fields.issueTypes));
  clauses.push(listClause("priority", fields.priorities));
  clauses.push(listClause("labels", fields.labels));
  if (fields.sprint === "open") clauses.push("sprint in openSprints()");
  if (fields.summary.trim()) clauses.push(`summary ~ ${textValue(fields.summary)}`);
  if (fields.updated) clauses.push(`updated >= ${fields.updated}`);
  if (fields.due) clauses.push(dueClauses[fields.due]);
  // A chosen status already says which tickets to show; adding "not done" could only empty it.
  if (!fields.includeDone && !fields.statuses.some((status) => status.trim())) clauses.push("statusCategory != Done");
  const used = clauses.filter(Boolean);
  return `${used.length ? `${used.join(" AND ")} ` : ""}ORDER BY updated DESC`;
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

// Reads the builder saved on this device. Each field that is missing or not the expected shape
// falls back to its default, so an old or damaged value never breaks the screen.
export function readIssueJqlFields(raw: string | null): IssueJqlFields {
  let value: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(raw || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) value = parsed;
  } catch {
    return emptyIssueJqlFields;
  }
  const texts = (list: unknown) =>
    Array.isArray(list) ? list.filter((item): item is string => typeof item === "string" && !!item.trim() && item.length <= 255).slice(0, 50) : [];
  const pick = <T extends string>(choice: unknown, allowed: readonly T[], fallback: T) =>
    allowed.includes(choice as T) ? (choice as T) : fallback;
  const empty = emptyIssueJqlFields;
  return {
    projects: texts(value.projects),
    assignee: pick(value.assignee, ["current", "unassigned", "any", "custom"], empty.assignee),
    assignees: Array.isArray(value.assignees)
      ? value.assignees
          .filter((user): user is JqlUser => !!user && typeof user.id === "string" && !!user.id && typeof user.name === "string")
          .slice(0, 20)
          .map((user) => ({ id: user.id, name: user.name }))
      : [],
    devTeam: validDevTeamFilter(value.devTeam) ? { ...value.devTeam } : empty.devTeam,
    statuses: texts(value.statuses),
    issueTypes: texts(value.issueTypes),
    priorities: texts(value.priorities),
    labels: texts(value.labels),
    summary: typeof value.summary === "string" ? value.summary.slice(0, 255) : "",
    includeDone: value.includeDone === true,
    sprint: pick(value.sprint, ["any", "open"], empty.sprint),
    updated: pick(value.updated, ["", "-1d", "-7d", "-30d"], empty.updated),
    due: pick(value.due, ["", "overdue", "week", "none"], empty.due),
  };
}

// What the search box sends to Jira: raw JQL after "jql:", one or more ticket keys, or Jira-style
// text search over summary, description and comments.
export function quickSearchJql(text: string) {
  const query = text.trim();
  if (query.startsWith("jql:")) return { jql: query.slice(4).trim(), keys: [] as string[] };
  const words = query.split(/[\s,]+/).filter(Boolean);
  if (words.length && words.every((key) => /^[a-z][a-z0-9_]*-\d+$/i.test(key))) {
    const keys = [...new Set(words.map((key) => key.toUpperCase()))];
    return { jql: `key in (${keys.join(", ")})`, keys };
  }
  return { jql: `text ~ ${textValue(query)} ORDER BY updated DESC`, keys: [] as string[] };
}

// Replaces the JQL's ORDER BY with the chosen sort; an empty sort keeps the JQL as written.
export function setJqlOrder(jql: string, order: string) {
  if (!order) return jql;
  const found = [
    ...jql.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\border\s+by\b/gi),
  ].find((match) => /^order/i.test(match[0]));
  const conditions = jql.slice(0, found?.index ?? jql.length).trim();
  return `${conditions ? `${conditions} ` : ""}ORDER BY ${order}`;
}
