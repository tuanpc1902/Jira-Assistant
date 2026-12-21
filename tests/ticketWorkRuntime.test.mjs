import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("ticket tools render VI/EN forms and sourced results without sending requests", async (t) => {
  const setGlobal = (name, value) => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {
      value,
      configurable: true,
      writable: true,
    });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  };
  const memory = new Map();
  setGlobal("localStorage", {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  });
  setGlobal("document", { documentElement: { lang: "" } });
  setGlobal("location", { protocol: "http:", hash: "" });
  setGlobal("window", new EventTarget());
  const network = t.mock.method(globalThis, "fetch", () => {
    throw Error("Unexpected network call");
  });
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
    logLevel: "silent",
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const { TicketWorkWorkspace } = await vite.ssrLoadModule(
      "/src/TicketWorkWorkspace.tsx",
    );
    const { TicketWorkResult } = await vite.ssrLoadModule(
      "/src/TicketWorkResult.tsx",
    );
    const { ticketAiTasks, ticketWorkSections } = await vite.ssrLoadModule(
      "/shared/aiTicketWork.ts",
    );
    const { AssistantReview } = await vite.ssrLoadModule(
      "/src/AssistantReview.tsx",
    );
    const { setLanguage } = await vite.ssrLoadModule("/src/i18n.ts");
    const { ApplicationLogWorkspace } = await vite.ssrLoadModule("/src/ApplicationLogWorkspace.tsx");
    const { DailyUpdateAssistant } = await vite.ssrLoadModule("/src/DailyUpdateAssistant.tsx");
    const { WeeklyDailyAssistant } = await vite.ssrLoadModule("/src/WeeklyDailyAssistant.tsx");
    const input = JSON.stringify({
      objective: "Reply",
      audience: "team",
      language: "en",
      sources: [{ id: "ticket", content: "APP-1 requests a Save button." }],
    });
    for (const locale of ["vi", "en"]) {
      setLanguage(locale);
      for (const task of ticketAiTasks) {
        const form = renderToStaticMarkup(
          createElement(TicketWorkWorkspace, {
            task,
            user: null,
            issues: [],
            active: true,
          }),
        );
        assert.ok(form.includes("ticket-workspace"));
        assert.ok(form.includes('disabled=""'));
        assert.doesNotMatch(form, /ticketWork:|assistant:|aiWorkspace:/);
        const text = JSON.stringify({
          sections: ticketWorkSections[task].map((id, index) => ({
            id,
            items: index
              ? []
              : [
                  {
                    text: "APP-1 requests a Save button.",
                    kind: "fact",
                    sources: ["ticket"],
                  },
                ],
          })),
        });
        const result = renderToStaticMarkup(
          createElement(TicketWorkResult, { task, text, input }),
        );
        assert.ok(result.includes("APP-1"));
        assert.ok(result.includes("[ticket]"));
        assert.doesNotMatch(result, /ticketWork:|invalidResponse/);
      }
      const daily = renderToStaticMarkup(createElement(DailyUpdateAssistant, {
        user: { scope: "test" }, date: "2026-12-21", drafts: [], planned: [],
        notes: { done: "", today: "", blockers: "" },
      }));
      assert.ok(daily.includes(locale === "vi" ? "Cập nhật cuối ngày" : "Daily update"));
      const weekly = renderToStaticMarkup(createElement(WeeklyDailyAssistant, {
        plan: { members: [{ id: "a", week: [0, 480, 480, 480, 480, 480, 0], exceptions: {} }], allocations: [] },
        catalog: [], meta: { source: "local", at: "", more: false },
        memberId: "a", week: "2026-12-21", today: "2026-12-21", openIssue() {},
      }));
      assert.ok(weekly.includes(locale === "vi" ? "Rà nguy cơ trễ hạn" : "Review deadline risks"));
      assert.doesNotMatch(daily + weekly, /dailyAi:|assistant:|weekly:/);
      const applicationLog = renderToStaticMarkup(createElement(ApplicationLogWorkspace));
      assert.ok(applicationLog.includes(locale === "vi" ? "Đoạn log" : "Log excerpt"));
      assert.ok(applicationLog.includes('disabled=""'));
      assert.doesNotMatch(applicationLog, /appLog:|assistant:|aiProvider:/);
      const assistant = renderToStaticMarkup(
        createElement(AssistantReview, { user: null, issues: [] }),
      );
      assert.ok(assistant.includes(locale === "vi" ? "Đọc log ứng dụng" : "Application log analysis"));
      assert.ok(
        assistant.includes(
          locale === "vi" ? "Phân tích yêu cầu" : "Requirements analysis",
        ),
      );
      assert.ok(
        assistant.includes(
          locale === "vi" ? "Kế hoạch thực hiện" : "Implementation plan",
        ),
      );
      assert.ok(
        assistant.includes(
          locale === "vi" ? "Phản hồi theo ngữ cảnh" : "Contextual reply",
        ),
      );
    }
    assert.equal(network.mock.callCount(), 0);
  } finally {
    await vite.close();
  }
});

test("AI ticket source loading uses supported web and extension routes", async (t) => {
  for (const protocol of ["http:", "chrome-extension:"]) {
    await t.test(protocol, async (t) => {
      const memory = new Map();
      const globals = {
        localStorage: {
          getItem: (key) => memory.get(key) ?? null,
          setItem: (key, value) => memory.set(key, value),
          removeItem: (key) => memory.delete(key),
        },
        document: { documentElement: { lang: "" } },
        location: { protocol, hash: "" },
        chrome: { permissions: { request: async () => true } },
      };
      for (const [key, value] of Object.entries(globals)) {
        const previous = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { value, configurable: true });
        t.after(() => {
          if (previous) Object.defineProperty(globalThis, key, previous);
          else delete globalThis[key];
        });
      }

      const issue = { key: "APP-1", title: "Save", status: "Open" };
      const comments = [
        { id: "1", body: "QA context", created: "2026-12-21" },
        { id: "2", body: "Internal note", visibility: { type: "role", value: "QA" } },
      ];
      const calls = [];
      t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push(url);
        if (url === "/api/detail") return Response.json(issue);
        if (url === "/api/ticket") {
          assert.deepEqual(JSON.parse(options.body), {
            key: "APP-1", scope: "web-scope", action: "comments", startAt: 0,
          });
          return Response.json({ comments, total: 2 });
        }
        assert.equal(options.method, "GET");
        const path = new URL(url).pathname;
        if (path === "/rest/api/3/myself") {
          return Response.json({ accountId: "account-1", active: true });
        }
        if (path === "/rest/api/3/issue/APP-1") {
          return Response.json({ key: "APP-1", fields: { summary: "Save", status: { name: "Open" } } });
        }
        assert.equal(path, "/rest/api/3/issue/APP-1/comment");
        assert.equal(new URL(url).search, "?orderBy=-created&maxResults=20&startAt=0");
        return Response.json({ comments, total: 2 });
      });

      const vite = await createServer({
        server: { middlewareMode: true, hmr: false, watch: null },
        appType: "custom",
        logLevel: "silent",
        optimizeDeps: { noDiscovery: true, include: [] },
      });
      try {
        const { loadAssistantTicketSources } = await vite.ssrLoadModule("/src/assistantTicketSources.ts");
        let scope = "web-scope";
        if (protocol === "chrome-extension:") {
          const { api } = await vite.ssrLoadModule("/src/model.ts");
          scope = (await api("connect", { site: "example.atlassian.net" })).scope;
        }
        const result = await loadAssistantTicketSources("APP-1", scope);
        assert.equal(result.totalComments, 2);
        assert.deepEqual(result.sources.map((source) => source.id), ["ticket", "comment-1"]);
        assert.ok(result.sources[0].content.includes("APP-1: Save"));
        assert.ok(calls.some((url) => protocol === "http:" ? url === "/api/ticket" : url.includes("/comment?")));
      } finally {
        await vite.close();
      }
    });
  }
});
