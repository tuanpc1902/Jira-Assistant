import { groupBoardIssues, recentAssignedIssuesJql } from "../src/issueBoardData.ts";
import { quickSearchJql } from "../src/jqlBuilder.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { search, type JiraConnection } from "../shared/jira.ts";

function jira(pages: Record<string, { keys: string[]; next?: string }>) {
  const bodies: any[] = [];
  const connection = {
    user: { id: "u1" },
    sent: new Map(),
    request: async (path: string, _method?: string, body?: any) => {
      assert.equal(path, "/search/jql");
      bodies.push(body);
      const page = pages[body.nextPageToken ?? "first"];
      return {
        issues: page.keys.map((key) => ({ key, fields: { summary: key, status: { name: "Open", statusCategory: { key: "new" } } } })),
        nextPageToken: page.next,
      };
    },
  } satisfies JiraConnection;
  return { connection, bodies };
}

test("a search page returns the token for the next page so the list can load more", async () => {
  const { connection, bodies } = jira({ first: { keys: ["A-1", "A-2"], next: "t2" }, t2: { keys: ["A-3"] } });
  const first = await search(connection, "project = A");
  assert.deepEqual(first.items.map((row) => row.key), ["A-1", "A-2"]);
  assert.equal(first.more, true);
  assert.equal(first.next, "t2");
  const second = await search(connection, "project = A", false, first.next);
  assert.deepEqual(second.items.map((row) => row.key), ["A-3"]);
  assert.equal(second.more, false);
  assert.equal(second.next, undefined);
  assert.equal(bodies[1].nextPageToken, "t2");
});

test("a page token must be a plain string", async () => {
  const { connection } = jira({ first: { keys: [] } });
  await assert.rejects(() => search(connection, "project = A", false, { evil: true } as unknown as string));
});

import { searchOptions, searchUsers } from "../shared/jira.ts";

function fakeJira(routes: Record<string, unknown | Error>) {
  const paths: string[] = [];
  const connection = {
    user: { id: "u1" },
    sent: new Map(),
    request: async (path: string) => {
      paths.push(path);
      const value = routes[path];
      if (value === undefined) throw new Error(`Unexpected Jira request: ${path}`);
      if (value instanceof Error) throw value;
      return value;
    },
  } satisfies JiraConnection;
  return { connection, paths };
}

const optionRoutes = {
  "/project/search?maxResults=100&startAt=0&orderBy=name": { values: [{ key: "API", name: "Api" }], isLast: false },
  "/project/search?maxResults=100&startAt=1&orderBy=name": { values: [{ key: "WEB", name: "Web" }], isLast: true },
  "/status": [
    { name: "To Do", statusCategory: { key: "new" } },
    { name: "To Do", statusCategory: { key: "new" } },
    { name: "Done", statusCategory: { key: "done" } },
  ],
  "/issuetype": [{ name: "Bug" }, { name: "Bug" }, { name: "Task" }],
  "/priority": [{ name: "Highest" }, { name: "High" }],
  "/label?maxResults=1000": { values: ["backend", "ui"] },
};

test("filter options come from Jira, without duplicates, across project pages", async () => {
  const { connection } = fakeJira(optionRoutes);
  assert.deepEqual(await searchOptions(connection), {
    projects: [{ key: "API", name: "Api" }, { key: "WEB", name: "Web" }],
    statuses: ["To Do", "Done"],
    issueTypes: ["Bug", "Task"],
    priorities: ["Highest", "High"],
    labels: ["backend", "ui"],
    unavailable: [],
  });
});

test("one option list failing leaves the others usable and says which one is missing", async () => {
  const { connection } = fakeJira({ ...optionRoutes, "/label?maxResults=1000": new Problem(403, "forbidden"), "/priority": new Problem(404, "x") });
  const result = await searchOptions(connection);
  assert.deepEqual(result.labels, []);
  assert.deepEqual(result.priorities, []);
  assert.deepEqual(result.unavailable, ["priorities", "labels"]);
  assert.deepEqual(result.issueTypes, ["Bug", "Task"]);
});

test("people search returns active accounts by id and needs at least two characters", async () => {
  const { connection, paths } = fakeJira({
    "/user/search?query=an%20b&maxResults=20": [
      { accountId: "a1", displayName: "An B", active: true },
      { accountId: "a2", displayName: "Old", active: false },
      { displayName: "No id" },
    ],
  });
  assert.deepEqual(await searchUsers(connection, "an b"), [{ id: "a1", name: "An B" }]);
  assert.deepEqual(paths, ["/user/search?query=an%20b&maxResults=20"]);
  await assert.rejects(() => searchUsers(connection, "a"));
});

import { favouriteFilters } from "../shared/jira.ts";

test("Jira favourite filters come with their JQL, skipping ones without an id", async () => {
  const { connection } = fakeJira({
    "/filter/favourite?expand=jql": [
      { id: "10010", name: "My bugs", jql: "assignee = currentUser() AND type = Bug" },
      { id: "10011", name: "Team board" },
      { name: "broken" },
    ],
  });
  assert.deepEqual(await favouriteFilters(connection), [
    { id: "10010", name: "My bugs", jql: "assignee = currentUser() AND type = Bug" },
    { id: "10011", name: "Team board", jql: "filter = 10011" },
  ]);
});

import { Problem } from "../shared/jira.ts";

test("an expired session or lost connection is reported, not shown as missing lists", async () => {
  for (const status of [401, 409, 502]) {
    const { connection } = fakeJira({ ...optionRoutes, "/status": new Problem(status, "x") });
    await assert.rejects(() => searchOptions(connection), (error: Problem) => error.status === status);
  }
  const { connection } = fakeJira({ ...optionRoutes, "/status": new Problem(403, "x"), "/label?maxResults=1000": new Problem(404, "x") });
  assert.deepEqual((await searchOptions(connection)).unavailable, ["statuses", "labels"]);
});

test("board retains Jira status labels and result order, including unknown categories", () => {
  const issue = (key: string, category: string, status: string) => ({
    key, category, status, title: key, kind: "Task",
  });
  const rows = [
    issue("APP-8", "indeterminate", "In QA"),
    issue("APP-7", "done", "Released"),
    issue("APP-6", "new", "Waiting"),
    issue("APP-5", "indeterminate", "In Progress"),
    issue("APP-4", "", "Unknown"),
  ];
  const grouped = groupBoardIssues(rows);
  assert.deepEqual(grouped.indeterminate, [rows[0], rows[3]]);
  assert.deepEqual(grouped.done, [rows[1]]);
  assert.deepEqual(grouped.new, [rows[2]]);
  assert.deepEqual(grouped.other, [rows[4]]);
  assert.equal(quickSearchJql(`jql: ${recentAssignedIssuesJql}`).jql, recentAssignedIssuesJql);
});
