import assert from "node:assert/strict";
import { test } from "node:test";
import { buildScopeJql, chooseStatuses, defaultJql, readScopeJql } from "../src/capacityScope.ts";
import { addDevTeamToJql, splitDevTeamFromJql } from "../src/jqlBuilder.ts";

const none = { projects: [], statuses: [], assignees: [] };

test("the pickers read back every scope they write, with or without a team", () => {
  const people = [[], ["currentUser()"], ["EMPTY"], ["712020:1b-2c"], ["currentUser()", "u2"], ["currentUser()", "u2", "EMPTY"], ["u2", "EMPTY"]];
  const statuses = [[], ["group:open"], ["group:done"], ["Đang làm"], ['In "QA" (AND) review', "To Do", "Order by, x"]];
  const team = { value: "Partner Service", fieldId: "10101", operator: "=" } as const;
  for (const projects of [[], ["ABC"], ["ABC", "A, B"]])
    for (const status of statuses)
      for (const assignees of people) {
        const fields = { projects, statuses: status, assignees };
        const jql = buildScopeJql(fields);
        assert.deepEqual(readScopeJql(jql), fields, jql);
        const split = splitDevTeamFromJql(addDevTeamToJql(jql, team));
        assert.deepEqual(split?.devTeam, team, jql);
        assert.deepEqual(readScopeJql(split!.jql), fields, jql);
      }
});

test("scopes saved before the pickers existed still open in them", () => {
  assert.equal(buildScopeJql({ ...none, statuses: ["group:open"] }), defaultJql);
  assert.deepEqual(readScopeJql("statusCategory != Done ORDER BY updated DESC"), { ...none, statuses: ["group:open"] });
  assert.deepEqual(readScopeJql("assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC"),
    { ...none, statuses: ["group:open"], assignees: ["currentUser()"] });
  assert.deepEqual(readScopeJql("project = TEST"), { ...none, projects: ["TEST"] });
  assert.deepEqual(readScopeJql("project in (A, 'B') and status = Brand"), { ...none, projects: ["A", "B"], statuses: ["Brand"] });
});

test("a JQL the pickers cannot show in full is left as JQL", () => {
  for (const jql of [
    "project = A OR project = B",
    "project = A AND labels = x",
    "project != A",
    "project = EMPTY",
    "project = A AND project = B",
    "status = Done AND statusCategory != Done",
    "assignee in membersOf(\"team\")",
    "assignee was currentUser()",
    "(assignee = u1 OR assignee = u2)",
    "project = A ORDER BY priority DESC",
    "project in ()",
    "project in (A, B",
    "project",
    "AND project = A",
  ])
    assert.equal(readScopeJql(jql), null, jql);
});

test("a status group and single statuses replace each other", () => {
  assert.deepEqual(chooseStatuses(["group:open"], ["group:open", "To Do"]), ["To Do"]);
  assert.deepEqual(chooseStatuses(["To Do", "QA"], ["To Do", "QA", "group:done"]), ["group:done"]);
  assert.deepEqual(chooseStatuses(["group:open"], ["group:open", "group:done"]), ["group:done"]);
  assert.deepEqual(chooseStatuses(["group:open"], []), []);
});
