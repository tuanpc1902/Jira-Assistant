import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ticketBranchName,
  ticketCommitMessage,
  ticketMarkdownLink,
} from "../src/ticketSnippets.ts";

test("branch name is type/KEY-slug, using fix/ for bugs and feature/ otherwise", () => {
  assert.equal(
    ticketBranchName({ key: "APP-12", title: "Fix login timeout on slow networks", kind: "Bug" }),
    "fix/APP-12-fix-login-timeout-on-slow-networks",
  );
  assert.equal(
    ticketBranchName({ key: "APP-13", title: "Add export button", kind: "Story" }),
    "feature/APP-13-add-export-button",
  );
  assert.equal(ticketBranchName({ key: "APP-14", title: "Crash on start", kind: "bug" }), "fix/APP-14-crash-on-start");
  assert.equal(ticketBranchName({ key: "APP-15", title: "Sửa lỗi", kind: "Lỗi" }), "fix/APP-15-sua-loi");
});

test("branch name turns Vietnamese text and punctuation into a plain ASCII slug", () => {
  assert.equal(
    ticketBranchName({ key: "APP-7", title: "Sửa lỗi đăng nhập quá lâu", kind: "Task" }),
    "feature/APP-7-sua-loi-dang-nhap-qua-lau",
  );
  assert.equal(
    ticketBranchName({ key: "APP-8", title: "Đặt lại mật khẩu", kind: "Task" }),
    "feature/APP-8-dat-lai-mat-khau",
  );
  assert.equal(
    ticketBranchName({ key: "APP-9", title: "API: v2 /users (beta)!  ", kind: "Task" }),
    "feature/APP-9-api-v2-users-beta",
  );
});

test("branch name keeps the slug short, cut at a word boundary", () => {
  const name = ticketBranchName({
    key: "APP-10",
    title: "Refactor the notification delivery pipeline so retries back off exponentially per tenant",
    kind: "Task",
  });
  assert.equal(name, "feature/APP-10-refactor-the-notification-delivery-pipeline-so");
  assert.ok(name.length <= "feature/APP-10-".length + 50);
});

test("branch name falls back to the key when the title has nothing usable", () => {
  assert.equal(ticketBranchName({ key: "APP-11", title: "!!! ???", kind: "Task" }), "feature/APP-11");
  assert.equal(ticketBranchName({ key: "APP-11", title: "", kind: "" }), "feature/APP-11");
});

test("commit message is 'KEY: title' on one line", () => {
  assert.equal(ticketCommitMessage({ key: "APP-12", title: "Fix login timeout" }), "APP-12: Fix login timeout");
  assert.equal(
    ticketCommitMessage({ key: "APP-12", title: "  Fix\n  login   timeout \t" }),
    "APP-12: Fix login timeout",
  );
  assert.equal(ticketCommitMessage({ key: "APP-12", title: "   " }), "APP-12");
});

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
