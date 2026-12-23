import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDevTeamToJql,
  appendJqlCondition,
  buildIssueJql,
  emptyDevTeamFilter,
  emptyIssueJqlFields,
  validDevTeamFilter,
} from "../src/jqlBuilder.ts";

test("Daily Review adds date conditions before a saved JQL sort", () => {
  assert.equal(
    appendJqlCondition(
      "project = APP ORDER BY priority DESC",
      'updated >= "2026-12-18"',
    ),
    '(project = APP) AND updated >= "2026-12-18" ORDER BY updated DESC',
  );
  assert.equal(
    appendJqlCondition(
      'summary ~ "ORDER BY next week" OR project = APP ORDER BY created ASC',
      'updated >= "2026-12-18"',
    ),
    '(summary ~ "ORDER BY next week" OR project = APP) AND updated >= "2026-12-18" ORDER BY updated DESC',
  );
});

test("Dev Team combines with other issue filters and safely quotes Jira values", () => {
  const jql = buildIssueJql({
    ...emptyIssueJqlFields,
    projects: ["DEMO"],
    assignee: "any",
    issueTypes: ["Bug"],
    devTeam: { ...emptyDevTeamFilter, value: 'Payments "Core"' },
  });
  assert.equal(
    jql,
    'project = "DEMO" AND "Dev Team" = "Payments \\"Core\\"" AND issuetype = "Bug" AND statusCategory != Done ORDER BY updated DESC',
  );
  assert.equal(
    addDevTeamToJql("", { value: "42", fieldId: "10001", operator: "=" }),
    "cf[10001] = 42",
  );
  assert.equal(
    addDevTeamToJql("", { value: "Core", fieldId: "", operator: "~" }),
    '"Dev Team" ~ "Core"',
  );
  assert.equal(
    validDevTeamFilter({
      ...emptyDevTeamFilter,
      fieldId: "100] OR project = X",
    }),
    false,
  );
});

test("capacity adds Dev Team to the whole JQL scope, preserving OR, quotes and sorting", () => {
  const base =
    'project = A OR summary ~ "press \\"ORDER BY\\" now" ORDER BY priority DESC';
  const team = { ...emptyDevTeamFilter, value: "Core" };
  assert.equal(
    addDevTeamToJql(base, team),
    '(project = A OR summary ~ "press \\"ORDER BY\\" now") AND "Dev Team" = "Core" ORDER BY priority DESC',
  );
  assert.equal(
    addDevTeamToJql("ORDER BY created", team),
    '"Dev Team" = "Core" ORDER BY created',
  );
  assert.equal(addDevTeamToJql(base, emptyDevTeamFilter), base);
});

import { quickSearchJql, setJqlOrder } from "../src/jqlBuilder.ts";

const builderBase = emptyIssueJqlFields;

test("choosing a status never combines it with the hidden 'not done' condition", () => {
  assert.equal(
    buildIssueJql({ ...builderBase, statuses: ["Done"] }),
    'assignee = currentUser() AND status = "Done" ORDER BY updated DESC',
  );
  assert.equal(buildIssueJql(builderBase), "assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC");
});

test("text conditions escape Jira's reserved search characters", () => {
  assert.equal(
    buildIssueJql({ ...builderBase, includeDone: true, summary: "C++ login-timeout" }),
    String.raw`assignee = currentUser() AND summary ~ "C\\+\\+ login\\-timeout" ORDER BY updated DESC`,
  );
  assert.equal(
    quickSearchJql(String.raw`path a\b (beta)?`).jql,
    String.raw`text ~ "path a\\\\b \\(beta\\)\\?" ORDER BY updated DESC`,
  );
});

test("quick search looks in all text like Jira, and finds one or several ticket keys", () => {
  assert.deepEqual(quickSearchJql("login timeout"), { jql: 'text ~ "login timeout" ORDER BY updated DESC', keys: [] });
  assert.deepEqual(quickSearchJql("app-12"), { jql: "key in (APP-12)", keys: ["APP-12"] });
  assert.deepEqual(quickSearchJql(" APP-12, web-3  APP-4 app-12"), { jql: "key in (APP-12, WEB-3, APP-4)", keys: ["APP-12", "WEB-3", "APP-4"] });
  assert.deepEqual(quickSearchJql("jql: project = ABC"), { jql: "project = ABC", keys: [] });
});

test("a chosen sort replaces the JQL's own ordering, and 'keep' leaves it alone", () => {
  assert.equal(setJqlOrder("project = ABC ORDER BY updated DESC", "priority DESC"), "project = ABC ORDER BY priority DESC");
  assert.equal(setJqlOrder('summary ~ "order by x" AND project = A', "created DESC"), 'summary ~ "order by x" AND project = A ORDER BY created DESC');
  assert.equal(setJqlOrder("ORDER BY rank", "duedate ASC"), "ORDER BY duedate ASC");
  assert.equal(setJqlOrder("project = ABC order by rank", ""), "project = ABC order by rank");
});

test("several values of one field become an IN list, like Jira's multi-select filters", () => {
  assert.equal(
    buildIssueJql({
      ...emptyIssueJqlFields,
      projects: ["WEB", "API"],
      statuses: ["To Do", "In Progress"],
      issueTypes: ["Bug"],
      priorities: ["High", "Highest"],
      labels: ["backend", 'needs "review"'],
    }),
    'project in ("WEB", "API") AND assignee = currentUser() AND status in ("To Do", "In Progress") AND issuetype = "Bug"' +
      ' AND priority in ("High", "Highest") AND labels in ("backend", "needs \\"review\\"") ORDER BY updated DESC',
  );
});

test("people are matched by account id, and the new date and sprint filters use Jira functions", () => {
  assert.equal(
    buildIssueJql({
      ...emptyIssueJqlFields,
      assignee: "custom",
      assignees: [{ id: "5b10ac8d82e05b22cc7d4ef5", name: "An" }, { id: "712020:abc", name: "Binh" }],
      sprint: "open",
      updated: "-7d",
      due: "overdue",
    }),
    'assignee in ("5b10ac8d82e05b22cc7d4ef5", "712020:abc") AND sprint in openSprints() AND updated >= -7d' +
      " AND duedate < startOfDay() AND statusCategory != Done ORDER BY updated DESC",
  );
  assert.equal(
    buildIssueJql({ ...emptyIssueJqlFields, assignee: "unassigned", due: "week" }),
    "assignee IS EMPTY AND duedate >= startOfDay() AND duedate <= 7d AND statusCategory != Done ORDER BY updated DESC",
  );
  assert.equal(
    buildIssueJql({ ...emptyIssueJqlFields, assignee: "any", due: "none", includeDone: true }),
    "duedate IS EMPTY ORDER BY updated DESC",
  );
  assert.equal(
    buildIssueJql({ ...emptyIssueJqlFields, assignee: "custom", assignees: [] }),
    "statusCategory != Done ORDER BY updated DESC",
  );
});

import { readIssueJqlFields } from "../src/jqlBuilder.ts";

test("the saved builder comes back as it was left", () => {
  const saved = {
    ...emptyIssueJqlFields,
    projects: ["WEB"],
    assignee: "custom",
    assignees: [{ id: "a1", name: "An" }],
    statuses: ["In Progress"],
    labels: ["ui"],
    sprint: "open",
    updated: "-7d",
    due: "overdue",
    includeDone: true,
    devTeam: { value: "Core", fieldId: "10001", operator: "~" },
  };
  assert.deepEqual(readIssueJqlFields(JSON.stringify(saved)), saved);
});

test("a damaged or foreign saved builder falls back to defaults field by field", () => {
  assert.deepEqual(readIssueJqlFields(null), emptyIssueJqlFields);
  assert.deepEqual(readIssueJqlFields("{not json"), emptyIssueJqlFields);
  assert.deepEqual(
    readIssueJqlFields(JSON.stringify({
      projects: ["WEB", 4, ""],
      assignee: "boss",
      assignees: [{ id: "a1" }, { id: "a2", name: "Binh" }],
      statuses: "Done",
      sprint: "closed",
      updated: "-1y",
      due: "week",
      summary: 7,
      includeDone: "yes",
      devTeam: { value: "x", fieldId: "abc", operator: "=" },
    })),
    { ...emptyIssueJqlFields, projects: ["WEB"], assignees: [{ id: "a2", name: "Binh" }], due: "week" },
  );
});

import { splitDevTeamFromJql } from "../src/jqlBuilder.ts";

test("a loaded scope splits back into its JQL and Dev Team, or is left whole", () => {
  const bases = [
    "statusCategory = Done ORDER BY updated DESC",
    'project = A OR summary ~ "a) AND (b ORDER BY x" ORDER BY priority DESC',
    "(project = A) OR (project = B)",
    "",
  ];
  const teams = [
    { value: 'Payments "Core" \\ (VN)', fieldId: "10101", operator: "=" },
    { value: "42", fieldId: "10101", operator: "=" },
    { value: "Thanh toán + thẻ", fieldId: "", operator: "~" },
    { value: "36885b3c-1bf0-4f85-a357-c5b858c31de4", fieldId: "10001", operator: "=" },
  ] as const;
  for (const jql of bases)
    for (const devTeam of teams)
      assert.deepEqual(splitDevTeamFromJql(addDevTeamToJql(jql, devTeam)), { jql, devTeam });
  for (const whole of [
    "",
    "project = TEST",
    "(project = A) OR (project = B) AND cf[10101] = 42",
    "project = A AND cf[10101] = 42",
    'cf[10101] = "X" AND project = A',
  ])
    assert.equal(splitDevTeamFromJql(whole), null, whole);
});
