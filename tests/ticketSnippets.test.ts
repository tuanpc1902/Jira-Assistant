import assert from "node:assert/strict";
import { test } from "node:test";
import { ticketMarkdownLink } from "../src/ticketSnippets.ts";

test("markdown link points at the Jira browse page and escapes brackets in the title", () => {
  assert.equal(
    ticketMarkdownLink({ key: "APP-12", title: "Fix login timeout" }, "acme.atlassian.net"),
    "[APP-12 Fix login timeout](https://acme.atlassian.net/browse/APP-12)",
  );
  assert.equal(
    ticketMarkdownLink({ key: "APP-12", title: "Handle [edge] case" }, "acme.atlassian.net"),
    "[APP-12 Handle \\[edge\\] case](https://acme.atlassian.net/browse/APP-12)",
  );
  assert.equal(ticketMarkdownLink({ key: "APP-12", title: "Fix" }, ""), null);
});

test("markdown link escapes backslashes so a trailing one cannot break the link", () => {
  assert.equal(
    ticketMarkdownLink({ key: "APP-1", title: "Fix path C:\\" }, "acme.atlassian.net"),
    "[APP-1 Fix path C:\\\\](https://acme.atlassian.net/browse/APP-1)",
  );
});
