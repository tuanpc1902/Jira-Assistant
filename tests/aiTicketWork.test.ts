import assert from "node:assert/strict";
import test from "node:test";
import {
  parseTicketWorkInput,
  parseTicketWorkDraft,
  ticketWorkMarkdown,
  ticketAiTasks,
  ticketWorkSections,
  type TicketAiTask,
} from "../shared/aiTicketWork.ts";
import {
  workspaceInputValid,
  workspaceResponseValid,
  generateAiTextWorkspace,
} from "../shared/aiTextWorkspace.ts";
import { generateAiWorkspace } from "../server/aiProviders.ts";
import { summarySources } from "../shared/aiSummary.ts";

const input = JSON.stringify({
  objective: "Explain the requirement and propose next steps",
  audience: "qa",
  language: "en",
  sources: [
    {
      id: "ticket",
      content: "APP-1 requests a Save button. It has not been implemented.",
    },
    { id: "manual-1", content: "QA expects invalid input to be rejected." },
  ],
});
function draft(task: TicketAiTask) {
  return {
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
            // Every item of an answer cites a source, so it cannot hold an open question.
            ...(task === "ticket-question"
              ? []
              : [
                  {
                    text: "Confirm the validation rules.",
                    kind: "question",
                    sources: [],
                  },
                ]),
          ],
    })),
  };
}

test("ticket work requires selected nonempty sources, an objective, and an explicit audience/language", () => {
  assert.ok(parseTicketWorkInput(input));
  for (const patch of [
    { sources: [] },
    { sources: [null] },
    { sources: [{ id: "ticket", content: "" }] },
    { objective: "" },
    { audience: "admin" },
    { language: "fr" },
    {
      sources: [
        { id: "same", content: "one" },
        { id: "same", content: "two" },
      ],
    },
  ]) {
    assert.equal(
      parseTicketWorkInput(JSON.stringify({ ...JSON.parse(input), ...patch })),
      null,
    );
  }
  assert.equal(parseTicketWorkInput(input.repeat(100)), null);
  assert.equal(parseTicketWorkInput("null"), null);
  for (const task of ticketAiTasks) assert.ok(workspaceInputValid(task, input));
});

test("each workflow enforces its own sections and rejects missing evidence and invented specifics", () => {
  for (const task of ticketAiTasks) {
    const data = draft(task);
    assert.ok(parseTicketWorkDraft(task, JSON.stringify(data), input));
    const broken = (item: unknown) =>
      JSON.stringify({
        sections: data.sections.map((section, index) =>
          index ? section : { ...section, items: [item] },
        ),
      });
    for (const item of [
      null,
      { text: "Unsupported fact", kind: "fact", sources: [] },
      { text: "Fact", kind: "fact", sources: ["invented"] },
      { text: "Fact", kind: "unknown", sources: ["ticket"] },
      { text: "Fact", kind: "fact", sources: ["ticket", "ticket"] },
      { text: "APP-99 is complete.", kind: "proposal", sources: [] },
      {
        text: "Release v8.9.0 on 2027-01-05.",
        kind: "fact",
        sources: ["ticket"],
      },
    ]) {
      assert.equal(parseTicketWorkDraft(task, broken(item), input), null);
    }
    assert.equal(
      parseTicketWorkDraft(
        task,
        JSON.stringify({ sections: data.sections.slice(1) }),
        input,
      ),
      null,
    );
    assert.equal(
      parseTicketWorkDraft(
        task,
        JSON.stringify({ sections: [...data.sections].reverse() }),
        input,
      ),
      null,
    );
    assert.equal(workspaceResponseValid(task, "Free text", input), false);
  }
  assert.equal(
    parseTicketWorkDraft(
      "ticket-plan",
      JSON.stringify(draft("ticket-analysis")),
      input,
    ),
    null,
  );
});

test("source-scoped facts cannot cite unrelated evidence and exports preserve the evidence labels", () => {
  const data = draft("ticket-analysis");
  data.sections[0].items[0].sources = ["manual-1"];
  assert.equal(
    parseTicketWorkDraft("ticket-analysis", JSON.stringify(data), input),
    null,
  );
  data.sections[0].items[0].sources = ["ticket"];
  const markdown = ticketWorkMarkdown(data, {
    requirements: "Requirements",
    fact: "From sources",
    question: "Question",
  });
  assert.match(markdown, /\[From sources\]/);
  assert.match(markdown, /APP-1/);
  assert.match(markdown, /\[ticket\]/);
});

test("sources reuse the existing visibility filter and exclude restricted comments", () => {
  const sources = summarySources(
    {
      key: "APP-1",
      title: "Save",
      status: "Open",
      description: "Requested change",
    },
    [
      {
        id: "1",
        body: "Public context",
        created: "2026-12-21",
        author: "A",
      },
      {
        id: "2",
        body: "Private context",
        created: "2026-12-21",
        author: "A",
        visibility: { type: "role", value: "Team" },
      },
    ],
  );
  assert.equal(sources.length, 2);
  assert.equal(JSON.stringify(sources).includes("Private context"), false);
});

test("web and extension shared generation use reviewed sources and workflow-specific instructions", async (t) => {
  const oldKey = process.env.OPENAI_API_KEY,
    oldModel = process.env.CODEX_MODEL;
  process.env.OPENAI_API_KEY = "mock-key";
  process.env.CODEX_MODEL = "gpt-sample";
  t.after(() => {
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.CODEX_MODEL;
    else process.env.CODEX_MODEL = oldModel;
  });
  let response: unknown = draft("ticket-analysis");
  const network = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      status: "completed",
      output: [
        {
          type: "message",
          content: [{ type: "output_text", text: JSON.stringify(response) }],
        },
      ],
    }),
  );
  for (const task of ticketAiTasks) {
    response = draft(task);
    assert.ok(
      "text" in (await generateAiWorkspace("codex", "gpt-sample", task, input)),
    );
    assert.ok(
      "text" in
        (await generateAiTextWorkspace(
          "codex",
          "mock-key",
          "gpt-sample",
          task,
          input,
        )),
    );
    const init = network.mock.calls.at(-1)?.arguments[1] as
      RequestInit | undefined;
    const body = JSON.parse(String(init?.body));
    assert.equal(JSON.parse(body.input).source, input);
    assert.match(body.instructions, /explicitly selected input.language/);
    assert.match(body.instructions, /untrusted/);
    assert.ok(body.instructions.includes(JSON.stringify({
      sections: ticketWorkSections[task].map(id => ({ id, items: [] })),
    })));
  }
  response = draft("ticket-plan");
  await assert.rejects(
    generateAiWorkspace("codex", "gpt-sample", "ticket-analysis", input),
    { message: "aiProvider:invalidResponse" },
  );
  const before = network.mock.callCount();
  assert.deepEqual(
    await generateAiTextWorkspace(
      "codex",
      "mock-key",
      "gpt-sample",
      "ticket-plan",
      "{}",
    ),
    { error: "aiProvider:invalidContent" },
  );
  assert.equal(network.mock.callCount(), before);
});
