import { useState } from "react";
import {
  parseTicketWorkDraft,
  parseTicketWorkInput,
  ticketWorkMarkdown,
  type SourcedAiTask,
} from "../shared/aiTicketWork";
import { CopyText } from "./AssistantCopyText";
import { tr } from "./i18n";

export function TicketWorkResult({
  task,
  text,
  input,
}: {
  task: SourcedAiTask;
  text: string;
  input: string;
}) {
  const [draft, setDraft] = useState(() =>
    parseTicketWorkDraft(task, text, input),
  );
  const [edited, setEdited] = useState(false);
  const [format, setFormat] = useState<"markdown" | "json">("markdown");
  if (!draft) return <p role="alert">{tr("aiProvider:invalidResponse")}</p>;
  const context = parseTicketWorkInput(input);
  const labels = Object.fromEntries(
    [
      ...draft.sections.map((section) => section.id),
      "fact",
      "proposal",
      "question",
    ].map((id) => [id, tr(`ticketWork:${id}`)]),
  );
  const output =
    format === "json"
      ? JSON.stringify(draft, null, 2)
      : ticketWorkMarkdown(draft, labels);
  return (
    <section className="assistant-result ai-workspace-form">
      <h2>{tr("ticketWork:result")}</h2>
      <p className="muted">{tr("ticketWork:resultHelp")}</p>
      {edited && <p role="status">{tr("ticketWork:edited")}</p>}
      {draft.sections.map((section, sectionIndex) => (
        <section key={section.id} className="ai-workspace-form">
          <h3>{labels[section.id]}</h3>
          {!section.items.length && (
            <p className="muted">{tr("aiWorkspace:noEvidence")}</p>
          )}
          {section.items.map((item, itemIndex) => (
            <label key={itemIndex}>
              <span>
                {labels[item.kind]}{" "}
                {item.sources.map((id) => `[${id}]`).join(" ")}
              </span>
              <textarea
                rows={4}
                maxLength={8000}
                value={item.text}
                onChange={(event) => {
                  setEdited(true);
                  setDraft({
                    sections: draft.sections.map((value, index) =>
                      index === sectionIndex
                        ? {
                            ...value,
                            items: value.items.map((entry, index) =>
                              index === itemIndex
                                ? { ...entry, text: event.target.value }
                                : entry,
                            ),
                          }
                        : value,
                    ),
                  });
                }}
              />
            </label>
          ))}
        </section>
      ))}
      {task === "ticket-reply" && (
        <div className="ai-workspace-form">
          <strong>{tr("ticketWork:copyReply")}</strong>
          <CopyText
            text={
              draft.sections
                .find((section) => section.id === "reply")
                ?.items.map((item) => item.text)
                .join("\n\n") ?? ""
            }
          />
        </div>
      )}
      <details>
        <summary>{tr("assistant:textSource")}</summary>
        {context?.sources.map((source) => (
          <div key={source.id}>
            <strong>
              [{source.id}] {source.date}
            </strong>
            <pre className="ai-workspace-source">{source.content}</pre>
          </div>
        ))}
      </details>
      <label>
        {tr("testCases:format")}
        <select
          value={format}
          onChange={(event) => setFormat(event.target.value as typeof format)}
        >
          <option value="markdown">Markdown</option>
          <option value="json">JSON</option>
        </select>
      </label>
      <CopyText text={output} />
    </section>
  );
}
