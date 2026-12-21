import { useEffect, useRef, useState } from "react";
import { errorText, type Issue, type User } from "./model";
import type { SummarySource } from "../shared/aiSummary";
import { loadAssistantTicketSources } from "./assistantTicketSources";
import {
  parseTicketWorkInput,
  type TicketAiTask,
} from "../shared/aiTicketWork";
import { aiWorkspaceInputLimit } from "../shared/aiTextWorkspace";
import { redactAiHostnames } from "../shared/aiContentPrivacy";
import { AssistantAiDialog } from "./AiTextWorkspace";
import { AssistantTicketPicker } from "./AssistantTicketPicker";
import { TicketWorkResult } from "./TicketWorkResult";
import { language, tr } from "./i18n";

export function TicketWorkWorkspace({
  task,
  user,
  issues,
  active,
}: {
  task: TicketAiTask;
  user: User | null;
  issues: Issue[];
  active: boolean;
}) {
  const [key, setKey] = useState(user?.currentIssue || "");
  const [objective, setObjective] = useState(
    tr(`ticketWork:objective_${task}`),
  );
  const [audience, setAudience] = useState<"team" | "qa" | "requester">("team");
  const [outputLanguage, setOutputLanguage] = useState<"vi" | "en">(language);
  const [sources, setSources] = useState<SummarySource[]>([]);
  const [included, setIncluded] = useState<string[]>([]);
  const [scope, setScope] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ text: string; input: string } | null>(
    null,
  );
  const request = useRef(0);
  const manualId = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  function changed() {
    request.current++;
    setPending(false);
    setOpen(false);
    setError("");
    setResult(null);
  }
  function changeTicket(value: string) {
    changed();
    setKey(value);
    setSources([]);
    setIncluded([]);
    setScope("");
  }
  async function load() {
    if (!user) return;
    const version = ++request.current;
    setPending(true);
    setError("");
    setOpen(false);
    setResult(null);
    setSources([]);
    setIncluded([]);
    setScope("");
    try {
      const ticket = key.trim().toUpperCase();
      const { sources: loaded, totalComments } = await loadAssistantTicketSources(ticket, user.scope);
      if (version !== request.current) return;
      setSources(loaded);
      setIncluded(loaded.map((source) => source.id));
      setScope(
        tr("ticketWork:loadedScope")
          .replace("{loaded}", String(loaded.length - 1))
          .replace("{total}", String(totalComments)),
      );
    } catch (reason) {
      if (version === request.current) setError(errorText(reason));
    } finally {
      if (version === request.current) setPending(false);
    }
  }
  const selected = sources.filter((source) => included.includes(source.id));
  const draft = JSON.stringify({
    sources: selected,
    objective,
    audience,
    language: outputLanguage,
  });
  const oversized = draft.length > aiWorkspaceInputLimit;
  const valid = !!parseTicketWorkInput(draft);
  return (
    <div className="assistant-control ai-workspace-form ticket-workspace">
      <h2>{tr(`assistant:task_${task}`)}</h2>
      <p className="muted">{tr(`ticketWork:help_${task}`)}</p>
      <AssistantTicketPicker
        user={user}
        issues={issues}
        value={key}
        active={active}
        onChange={changeTicket}
        onSelect={changeTicket}
        actionHint={tr("ticketWork:loadHint")}
      />
      <button
        type="button"
        disabled={
          !user || pending || !/^[A-Z][A-Z0-9_]*-\d+$/i.test(key.trim())
        }
        onClick={() => void load()}
      >
        {tr("assistant:summaryLoad")}
      </button>
      {pending && <p role="status">{tr("assistant:readingTicket")}</p>}
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      <p className="muted">
        {scope} {tr("ticketWork:sourceLimits")}
      </p>
      <label>
        {tr("ticketWork:objective")}
        <textarea
          rows={3}
          maxLength={4000}
          value={objective}
          onChange={(event) => {
            changed();
            setObjective(event.target.value);
          }}
        />
      </label>
      <div className="ticket-work-options">
        <label>
          {tr("ticketWork:audience")}
          <select
            value={audience}
            onChange={(event) => {
              changed();
              setAudience(event.target.value as typeof audience);
            }}
          >
            {(["team", "qa", "requester"] as const).map((value) => (
              <option key={value} value={value}>
                {tr(`ticketWork:audience_${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("ticketWork:outputLanguage")}
          <select
            value={outputLanguage}
            onChange={(event) => {
              changed();
              setOutputLanguage(event.target.value as typeof outputLanguage);
            }}
          >
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
        </label>
      </div>
      <p>
        {tr("aiWorkspace:selectSources")} {selected.length} / {sources.length}
      </p>
      {sources.map((source) => (
        <details key={source.id} className="ticket-work-source">
          <summary>
            {source.id} {source.date} ·{" "}
            {tr(
              included.includes(source.id)
                ? "ticketWork:included"
                : "ticketWork:excluded",
            )}
          </summary>
          <label className="ticket-work-check">
            <input
              type="checkbox"
              checked={included.includes(source.id)}
              onChange={(event) => {
                changed();
                setIncluded(
                  event.target.checked
                    ? [...included, source.id]
                    : included.filter((id) => id !== source.id),
                );
              }}
            />
            {tr("aiWorkspace:includeSource")}
          </label>
          <label>
            {tr("assistant:textSource")}
            <textarea
              rows={5}
              maxLength={aiWorkspaceInputLimit}
              value={source.content}
              onChange={(event) => {
                changed();
                setSources(
                  sources.map((item) =>
                    item.id === source.id
                      ? { ...item, content: event.target.value }
                      : item,
                  ),
                );
              }}
            />
          </label>
        </details>
      ))}
      <button
        type="button"
        disabled={sources.length >= 100 || pending}
        onClick={() => {
          changed();
          const id = `manual-${++manualId.current}`;
          setSources([...sources, { id, content: "" }]);
          setIncluded([...included, id]);
        }}
      >
        {tr("aiWorkspace:addNote")}
      </button>
      <p className="muted">{tr("ticketWork:manualHelp")}</p>
      <p className="muted">
        {draft.length} / {aiWorkspaceInputLimit}
      </p>
      {oversized && <p role="alert">{tr("aiWorkspace:tooLong")}</p>}
      {!valid && sources.length > 0 && !oversized && (
        <p className="warn">{tr("ticketWork:invalidInput")}</p>
      )}
      <button
        type="button"
        className="button-primary"
        disabled={!valid || oversized || pending}
        onClick={() => setOpen(true)}
      >
        {tr("aiProvider:previewSend")}
      </button>
      {open && (
        <AssistantAiDialog
          task={task}
          draft={draft}
          close={() => setOpen(false)}
          apply={(text) => {
            setResult({ text, input: redactAiHostnames(draft) });
            setOpen(false);
          }}
        />
      )}
      {result && (
        <TicketWorkResult
          key={result.text}
          task={task}
          text={result.text}
          input={result.input}
        />
      )}
    </div>
  );
}
