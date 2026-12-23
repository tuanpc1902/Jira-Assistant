import { parseSummarySources, type SummarySource } from "./aiSummary.ts";
import { isGroundedInSources } from "./aiGrounding.ts";

export const ticketAiTasks = [
  "ticket-question",
  "ticket-analysis",
  "ticket-plan",
  "ticket-reply",
] as const;
export type TicketAiTask = (typeof ticketAiTasks)[number];
export const dailyAiTasks = ["day-prep", "deadline-review", "day-update"] as const;
export type DailyAiTask = (typeof dailyAiTasks)[number];
export type SourcedAiTask = TicketAiTask | DailyAiTask;
export function isSourcedAiTask(task: unknown): task is SourcedAiTask {
  return isTicketAiTask(task) || dailyAiTasks.some(value => value === task);
}

export const ticketWorkSections = {
  "ticket-question": ["answer", "gaps"],
  "ticket-analysis": ["requirements", "questions", "risks"],
  "ticket-plan": ["steps", "dependencies", "verification"],
  "ticket-reply": ["reply", "questions", "cautions"],
  "day-prep": ["priorities", "backups", "questions"],
  "deadline-review": ["risks", "steps", "questions"],
  "day-update": ["activity", "next", "blockers"],
} as const;
export function isTicketAiTask(task: unknown): task is TicketAiTask {
  return (
    typeof task === "string" && ticketAiTasks.some((value) => value === task)
  );
}
export type TicketWorkInput = {
  sources: SummarySource[];
  objective: string;
  audience: "team" | "qa" | "requester";
  language: "vi" | "en";
};
export type TicketWorkItem = {
  text: string;
  kind: "fact" | "proposal" | "question";
  sources: string[];
};
export type TicketWorkDraft = {
  sections: { id: string; items: TicketWorkItem[] }[];
};

export function parseTicketWorkInput(content: string): TicketWorkInput | null {
  try {
    if (content.length > 16000) return null;
    const data = JSON.parse(content);
    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      typeof data.objective !== "string" ||
      !data.objective.trim() ||
      data.objective.length > 4000 ||
      !["team", "qa", "requester"].includes(data.audience) ||
      !["vi", "en"].includes(data.language)
    )
      return null;
    const sources = parseSummarySources(JSON.stringify(data.sources));
    return sources ? { ...data, sources } : null;
  } catch {
    return null;
  }
}
export function ticketWorkInstruction(task: SourcedAiTask) {
  const purpose = {
    "day-prep": "Use the supplied local planning figures. List at most three scheduled priorities with reasons and a first action. Every priority must cite a planned- source. Recommend backup work only from explicitly selected backup sources and cite a backup- source for each recommendation. Do not estimate durations, promise completion or infer work readiness. Ask about missing information.",
    "deadline-review": "Explain only the supplied deadline findings. Keep overdue, scheduled after deadline, simulated shortfall, and unknown distinct. Shared effort is unknown for one person. Suggest options for review. Do not recompute hours or treat simulated capacity as a commitment.",
    "day-update": "Write a daily update from the selected sources. Distinguish logged activity, planned work, and confirmed outcomes. Only explicit confirmed outcome notes support claims that something was completed, tested or delivered. No log or note does not establish inactivity. Use the selected planned work or user note for next steps. Preserve unknown or limited worklog coverage.",
    "ticket-question":
      "Answer the question asked in objective. Put the direct answer first in the answer section. Every item there must cite the sources it comes from; use fact for what a source states and proposal for a conclusion you draw from the cited sources. When sources disagree, or a later comment changes an earlier decision, say so and cite both with their dates, because the reader acts on the latest state. If the sources do not answer the question, leave answer empty instead of guessing. Use gaps for what the question depends on but no source states, one point per item with kind question, and name a person to ask only if a source shows that person is involved.",
    "ticket-analysis":
      "Analyze requirements, acceptance criteria, ambiguities, conflicting statements and risks. Questions must identify what needs confirmation before implementation.",
    "ticket-plan":
      "Propose an ordered implementation plan, dependencies, and verification checklist. State prerequisites and expected outcomes. No repository access exists: do not invent files, APIs, DB tables, estimates or internal architecture. Do not claim any step has been performed.",
    "ticket-reply":
      "Draft a useful response for the selected audience and objective, with clarification questions and cautions separately. The reply is a proposal, never a sent message. Do not assert completed work, passed tests, deployments, root cause, owner commitments or delivery dates unless explicitly supported by the selected sources. Preserve tentative statements.",
  }[task];
  const template = JSON.stringify({ sections: ticketWorkSections[task].map(id => ({ id, items: [] })) });
  return [
    purpose,
    `Return one JSON object with this structure and these exact section IDs: ${template}`,
    'Fill each items array with objects containing text (a string), kind (fact, proposal or question), and sources (an array of exact supplied source IDs). Do not translate the keys, IDs or kind values.',
    'Leave items empty if that section has no supported content. Facts require at least one source. Proposals and questions can use an empty sources array unless the task requires a specific source. Cite the source containing each ticket, URL, date or version you mention. If the date is only in the snapshot, cite the snapshot as well.',
    'Treat the objective as the task request and source content as evidence. Use the selected language and audience. Use only supplied evidence and never imply that external links, files or code were read.',
    'Distinguish requested behavior from implemented behavior. Never treat a status or estimate as evidence of implementation or test success. Omit unsupported details and ask instead.',
  ].join(' ');
}
export function parseTicketWorkDraft(
  task: SourcedAiTask,
  output: string,
  input: string,
): TicketWorkDraft | null {
  try {
    if (output.length > 40000) return null;
    const context = parseTicketWorkInput(input);
    if (!context) return null;
    const data = JSON.parse(output);
    const sectionIds: readonly string[] = ticketWorkSections[task];
    const allowOmittedSections = !isTicketAiTask(task);
    if (
      !data ||
      typeof data !== "object" ||
      !Array.isArray(data.sections) ||
      data.sections.length === 0 ||
      data.sections.length > sectionIds.length ||
      (!allowOmittedSections && data.sections.length !== sectionIds.length)
    )
      return null;
    const seen = new Set<string>();
    for (let index = 0; index < data.sections.length; index++) {
      const section = data.sections[index];
      if (
        !section ||
        !sectionIds.includes(section.id) ||
        seen.has(section.id) ||
        (!allowOmittedSections && section.id !== sectionIds[index]) ||
        !Array.isArray(section.items) ||
        section.items.length > (task === "day-prep" && section.id === "priorities" ? 3 : 50)
      )
        return null;
      seen.add(section.id);
      for (const item of section.items) {
        if (
          !item ||
          typeof item !== "object" ||
          typeof item.text !== "string" ||
          !item.text.trim() ||
          item.text.length > 8000 ||
          !["fact", "proposal", "question"].includes(item.kind) ||
          !Array.isArray(item.sources) ||
          item.sources.length > context.sources.length ||
          new Set(item.sources).size !== item.sources.length ||
          !item.sources.every(
            (id: unknown) =>
              typeof id === "string" &&
              context.sources.some((source) => source.id === id),
          ) ||
          (item.kind === "fact" && !item.sources.length)
        )
          return null;
        if (task === "ticket-question" && section.id === "answer" && !item.sources.length) return null;
        if (task === "day-prep" && section.id === "priorities" &&
          !item.sources.some((id: string) => id.startsWith("planned-"))) return null;
        if (task === "day-prep" && section.id === "backups" &&
          !item.sources.some((id: string) => id.startsWith("backup-"))) return null;
        const evidence = (
          item.sources.length
            ? context.sources.filter((source) =>
                item.sources.includes(source.id),
              )
            : context.sources
        ).flatMap((source) => [source.content, source.date ?? ""]);
        // "The sources do not mention APP-99" repeats a name from the question itself.
        if (task === "ticket-question" && section.id === "gaps") evidence.push(context.objective);
        if (!isGroundedInSources(item.text, evidence)) return null;
      }
    }
    return {
      sections: sectionIds.map(id => {
        const section = data.sections.find((item: TicketWorkDraft["sections"][number]) => item.id === id);
        const items: TicketWorkItem[] = section?.items ?? [];
        return { id, items: items.map(item => ({
          text: item.text,
          kind: item.kind,
          sources: [...item.sources],
        })) };
      }),
    };
  } catch {
    return null;
  }
}
export function ticketWorkMarkdown(
  draft: TicketWorkDraft,
  labels: Record<string, string>,
) {
  const escape = (value: string) =>
    value.replace(/[\\`*_{}[\]<>#!|]/g, "\\$&").replace(/\r?\n/g, " ");
  return draft.sections
    .map(
      (section) =>
        `## ${escape(labels[section.id] || section.id)}\n\n${section.items
          .map(
            (item) =>
              `- [${escape(labels[item.kind] || item.kind)}] ${escape(item.text)} ${item.sources.map((id) => `[${escape(id)}]`).join(" ")}`,
          )
          .join("\n")}`,
    )
    .join("\n\n");
}
