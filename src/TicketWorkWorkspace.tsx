import { useEffect, useRef, useState } from "react";
import { errorText, type Issue, type User } from "./model";
import type { SummarySource } from "../shared/aiSummary";
import {
  loadAssistantTicketSources,
  loadOlderTicketComments,
  ticketSourceName,
} from "./assistantTicketSources";
import type { AssistantRequest } from "./assistantTools";
import {
  parseTicketWorkInput,
  type TicketAiTask,
} from "../shared/aiTicketWork";
import { aiWorkspaceInputLimit } from "../shared/aiTextWorkspace";
import { redactAiHostnames } from "../shared/aiContentPrivacy";
import { AssistantAiDialog } from "./AiTextWorkspace";
import { AssistantTicketPicker } from "./AssistantTicketPicker";
import { TicketAnswer } from "./TicketAnswer";
import { TicketWorkResult } from "./TicketWorkResult";
import { language, tr } from "./i18n";

export function TicketWorkWorkspace({
  task,
  user,
  issues,
  active,
  request: opened,
}: {
  task: TicketAiTask;
  user: User | null;
  issues: Issue[];
  active: boolean;
  request?: AssistantRequest;
}) {
  const asking = task === "ticket-question";
  const [key, setKey] = useState(user?.currentIssue || "");
  const [objective, setObjective] = useState(
    asking ? "" : tr(`ticketWork:objective_${task}`),
  );
  const [audience, setAudience] = useState<"team" | "qa" | "requester">("team");
  const [outputLanguage, setOutputLanguage] = useState<"vi" | "en">(language);
  const [sources, setSources] = useState<SummarySource[]>([]);
  const [included, setIncluded] = useState<string[]>([]);
  const [authors, setAuthors] = useState<Record<string, string>>({});
  const [withAuthors, setWithAuthors] = useState(false);
  const [comments, setComments] = useState<{ read: number; total: number } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ text: string; input: string } | null>(
    null,
  );
  // Answered questions stay on screen while the next one is written; a new ticket clears them.
  const [answers, setAnswers] = useState<{ text: string; input: string }[]>([]);
  const request = useRef(0);
  const manualId = useRef(0);
  const objectiveField = useRef<HTMLTextAreaElement>(null);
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
  function clearSources() {
    setSources([]);
    setIncluded([]);
    setAuthors({});
    setComments(null);
  }
  function changeTicket(value: string) {
    changed();
    setKey(value);
    clearSources();
    setAnswers([]);
  }
  // Opened from a ticket, the reply inbox or the command palette: switch to that ticket and read it.
  useEffect(() => {
    if (!opened?.ticket) return;
    changeTicket(opened.ticket);
    if (opened.objective) setObjective(opened.objective);
    void load(opened.ticket);
    objectiveField.current?.focus();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- each request is handled once
  }, [opened]);
  async function load(ticket = key.trim().toUpperCase()) {
    if (!user) return;
    const version = ++request.current;
    setPending(true);
    setError("");
    setOpen(false);
    setResult(null);
    clearSources();
    try {
      const loaded = await loadAssistantTicketSources(ticket, user.scope);
      if (version !== request.current) return;
      setSources(loaded.sources);
      setIncluded(loaded.sources.map((source) => source.id));
      setAuthors(loaded.authors);
      setComments({ read: loaded.readComments, total: loaded.totalComments });
    } catch (reason) {
      if (version === request.current) setError(errorText(reason));
    } finally {
      if (version === request.current) setPending(false);
    }
  }
  async function loadOlder() {
    if (!user || !comments) return;
    changed();
    const version = ++request.current;
    setPending(true);
    try {
      const older = await loadOlderTicketComments(key.trim().toUpperCase(), user.scope, comments.read);
      if (version !== request.current) return;
      // A comment posted in the meantime shifts the pages, so one can arrive twice.
      const added = older.sources.filter(({ id }) => !sources.some((source) => source.id === id));
      setSources([...sources, ...added]);
      setIncluded([...included, ...added.map((source) => source.id)].slice(0, 100));
      setAuthors({ ...authors, ...older.authors });
      setComments({ read: comments.read + older.readComments, total: older.readComments ? older.totalComments : comments.read });
    } catch (reason) {
      if (version === request.current) setError(errorText(reason));
    } finally {
      if (version === request.current) setPending(false);
    }
  }
  const selected = sources
    .filter((source) => included.includes(source.id))
    .map((source) =>
      withAuthors && authors[source.id]
        ? { ...source, content: `Comment by ${authors[source.id]}:\n${source.content}` }
        : source,
    );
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
        chosen={opened?.ticket}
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
        {comments &&
          tr("ticketWork:loadedScope")
            .replace("{loaded}", String(sources.filter((source) => source.id.startsWith("comment-")).length))
            .replace("{total}", String(comments.total))}{" "}
        {tr("ticketWork:sourceLimits")}
      </p>
      {comments && comments.read < comments.total && (
        <button type="button" disabled={pending || sources.length >= 100} onClick={() => void loadOlder()}>
          {tr("ticketWork:olderComments")}
        </button>
      )}
      <label>
        {tr(asking ? "ticketWork:yourQuestion" : "ticketWork:objective")}
        <textarea
          ref={objectiveField}
          rows={3}
          maxLength={4000}
          placeholder={asking ? tr("ticketWork:questionExample") : undefined}
          value={objective}
          onChange={(event) => {
            changed();
            setObjective(event.target.value);
          }}
        />
      </label>
      <div className="ticket-work-options">
        {!asking && <label>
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
        </label>}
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
      {asking && (
        <label className="ticket-work-check">
          <input
            type="checkbox"
            checked={withAuthors}
            onChange={(event) => {
              changed();
              setWithAuthors(event.target.checked);
            }}
          />
          <span>
            {tr("ticketWork:authors")} <small className="muted">{tr("ticketWork:authorsHelp")}</small>
          </span>
        </label>
      )}
      <p>
        {tr("aiWorkspace:selectSources")} {selected.length} / {sources.length}
      </p>
      {sources.map((source) => (
        <details key={source.id} className="ticket-work-source">
          <summary>
            {ticketSourceName(source)} [{source.id}] ·{" "}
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
        <p className="warn">{tr(asking ? "ticketWork:questionInvalid" : "ticketWork:invalidInput")}</p>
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
            const answered = { text, input: redactAiHostnames(draft) };
            if (asking) setAnswers([answered, ...answers]);
            else setResult(answered);
            setOpen(false);
          }}
        />
      )}
      {answers.map((answer, index) => (
        <TicketAnswer key={answers.length - index} text={answer.text} input={answer.input} />
      ))}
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
