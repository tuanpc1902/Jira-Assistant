import { tr } from "./i18n";
import { useEffect, useId, useRef, useState } from "react";
import { Play } from "lucide-react";
import type { CommentPage, Options, Field } from "../shared/tickets";
import { type Issue, type User, api, errorText } from "./model";
import { LoadingStatus, Modal } from "./uiPrimitives";
import { loadTriageComments } from "./bugTriageComments";
import { BugTriagePanel, fsComment } from "./BugTriagePanel";
import {
  bugRootCauseField,
  causeFromJiraOption,
  containsFsLink,
  fsLink,
  fsRequired,
  type CauseKey,
} from "./bugTriage";
import { initial, FieldInput } from "./ticketFields";
import type { Detail } from "./ticketTypes";
import "./ticket-detail.css";
import { TicketOverview } from "./TicketOverview";
import { TicketComments } from "./TicketComments";
import { TicketInlineField } from "./TicketInlineField";

type Props = {
  user: User;
  ticket: string;
  close: () => void;
  logTime: (i: Issue) => void;
  start: (i: Issue) => void;
  changed: (i: Issue) => void;
  onNotice: (message: string, tone: "success" | "error") => void;
  toast: import("react").ReactNode;
};
export function TicketDetails({
  user,
  ticket,
  close,
  logTime,
  start,
  changed,
  onNotice,
  toast,
}: Props) {
  const actionFormId = useId();
  const [data, set] = useState<Detail>(),
    [options, configure] = useState<Options>();
  const [error, setError] = useState(""),
    [busy, wait] = useState(false);
  function fail(message: string) {
    setError(message);
    if (message) onNotice(message, "error");
  }
  const [id, transition] = useState(""),
    [body, comment] = useState("");
  const [visibilityType, setVisibilityType] = useState<"" | "group" | "role">(
    "",
  );
  const [visibilityValue, setVisibilityValue] = useState("");
  const [loadingComments, setLoadingComments] = useState(false);
  const [form, fill] = useState<Record<string, string>>({});
  const saving = useRef(false);
  const activityRef = useRef<HTMLElement>(null);
  const workflowRef = useRef<HTMLSelectElement>(null);
  function focusComments() {
    activityRef.current?.scrollIntoView({ block: "start" });
    activityRef.current
      ?.querySelector<HTMLTextAreaElement>("textarea")
      ?.focus();
  }
  const [triageOpen, setTriageOpen] = useState(false);
  const [fsReference, setFsReference] = useState("");
  const [confirmedFsLink, setConfirmedFsLink] = useState("");
  const payload = { scope: user?.scope, key: ticket };
  async function load() {
    const [info, options] = await Promise.all([
      api<Detail>("detail", payload),
      api<Options>("ticket", { ...payload, action: "options" }),
    ]);
    return { info, options };
  }
  function display(v: { info: Detail; options: Options }) {
    set(v.info);
    configure(v.options);
  }
  useEffect(() => {
    let cancelled = false;
    load()
      .then((v) => {
        if (!cancelled) display(v);
      })
      .catch((e) => {
        if (!cancelled) fail(errorText(e));
      });
    return () => {
      cancelled = true;
    };
  }, [ticket, user]);
  const move = options?.moves.find((m) => m.id === id);
  const canUpdate = !!data && !!options;
  const rootCauseField =
    canUpdate && data ? bugRootCauseField(data, move) : undefined;
  const causeOptions = rootCauseField?.options ?? [];
  const optionForCause = (cause: CauseKey) => {
    const matches = causeOptions.filter(
      (option) => causeFromJiraOption(option.name) === cause,
    );
    return matches.length === 1 ? matches[0] : undefined;
  };
  const chosenCause = causeFromJiraOption(
    causeOptions.find(
      (option) => rootCauseField && option.id === form[rootCauseField.id],
    )?.name ?? "",
  );
  const reference = fsLink(fsReference);
  const needsFsComment = fsRequired(chosenCause);
  const fsPosted =
    !!reference &&
    (confirmedFsLink === reference ||
      !!options?.comments.some((item) => containsFsLink(item.body, reference)));

  function prepareFsComment() {
    if (!reference || !chosenCause || fsPosted) return;
    const next = containsFsLink(body, reference)
      ? body
      : [body.trim(), fsComment(chosenCause, reference)]
          .filter(Boolean)
          .join("\n\n");
    if (next.length > 10000) {
      fail(tr("triage:draftTooLong"));
      return;
    }
    fail("");
    comment(next);
    requestAnimationFrame(focusComments);
  }
  const original = (f: Field) => initial(f, options?.values[f.id]);
  async function save(
    action: string,
    update?: { field: Field; value: string },
    transitionId = id,
  ): Promise<boolean> {
    if (saving.current || !options || !canUpdate) return false;
    const requestedMove = options.moves.find(
      (candidate) => candidate.id === transitionId,
    );
    if (
      action === "move" &&
      (!requestedMove || requestedMove.unsupported.length)
    )
      return false;
    if (action === "move" && transitionId === id && needsFsComment && !fsPosted)
      return false;
    saving.current = true;
    wait(true);
    fail("");
    try {
      const values: Record<string, string> = {};
      for (const f of action === "fields"
        ? update
          ? [update.field]
          : []
        : action === "move"
          ? requestedMove?.fields || []
          : []) {
        const v = action === "fields" ? update!.value : form[f.id];
        if (action === "move" && !v) continue;
        values[f.id] =
          f.kind === "datetime" && v ? new Date(v).toISOString() : v;
      }
      const req = {
        ...payload,
        action,
        id: transitionId,
        values,
        original: options.values,
        body: action === "comment" ? body.trim() : undefined,
        visibilityType: action === "comment" ? visibilityType : undefined,
        visibilityValue: action === "comment" ? visibilityValue : undefined,
      };
      await api("ticket", req);
      onNotice(tr("ticket:saved"), "success");
      if (action === "comment") {
        if (containsFsLink(body, reference)) setConfirmedFsLink(reference);
        comment("");
        setVisibilityType("");
        setVisibilityValue("");
      }
      if (action === "move") {
        transition("");
        fill({});
        setTriageOpen(false);
        setFsReference("");
      }
      const v = await load();
      display(v);
      changed(v.info);
      return true;
    } catch (e) {
      fail(errorText(e));
      return false;
    } finally {
      saving.current = false;
      wait(false);
    }
  }
  async function loadMoreComments() {
    if (
      !options ||
      loadingComments ||
      options.comments.length >= options.totalComments
    )
      return;
    setLoadingComments(true);
    fail("");
    try {
      const page = await api<CommentPage>("ticket", {
        ...payload,
        action: "comments",
        startAt: options.comments.length,
      });
      configure((current) =>
        current === options
          ? {
              ...current,
              comments: [...current.comments, ...page.comments],
              totalComments: page.total,
            }
          : current,
      );
    } catch (e) {
      fail(errorText(e));
    } finally {
      setLoadingComments(false);
    }
  }
  const actions =
    data && options ? (
      <>
        <button type="button" disabled={busy} onClick={() => start(data)}>
          <Play />
          {tr("worklog:time")}
        </button>
        <button
          type="button"
          disabled={busy}
          className="button button-primary"
          onClick={() => logTime(data)}
        >
          {tr("worklog:add")}
        </button>
      </>
    ) : null;

  return (
    <Modal
      overlay={toast}
      title={ticket}
      close={() => !busy && close()}
      footer={
        busy ? (
          <>
            <LoadingStatus label={tr("common:processing")} />
            {actions}
          </>
        ) : (
          actions
        )
      }
    >
      <div className="ticket-detail-layout">
        {!data || !options ? (
          error ? (
            <button
              type="button"
              onClick={() => {
                fail("");
                void load()
                  .then(display)
                  .catch((reason) => fail(errorText(reason)));
              }}
            >
              {tr("common:retry")}
            </button>
          ) : (
            <LoadingStatus label={tr("ticket:loading")} skeleton="detail" />
          )
        ) : (
          <>
            <header className="ticket-detail-header">
              <div className="ticket-detail-context">
                <select
                  ref={workflowRef}
                  className={
                    "ticketstate ticket-status-select " + data.category
                  }
                  aria-label={tr("ticket:status")}
                  disabled={busy || !options.moves.length}
                  value=""
                  onChange={(event) => {
                    const nextId = event.target.value;
                    transition(nextId);
                    fill({});
                    setTriageOpen(false);
                    setFsReference("");
                    const next = options.moves.find(
                      (candidate) => candidate.id === nextId,
                    );
                    if (next && !next.fields.length && !next.unsupported.length)
                      void save("move", undefined, nextId);
                  }}
                >
                  <option value="">{data.status}</option>
                  {options.moves.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.to}
                      {candidate.name !== candidate.to
                        ? ` · ${candidate.name}`
                        : ""}
                    </option>
                  ))}
                </select>
                <span className="ticket-detail-key">{data.key}</span>
                {data.project && (
                  <span className="ticket-detail-project">{data.project}</span>
                )}
                {user && (
                  <a
                    className="ticket-detail-open"
                    target="_blank"
                    rel="noreferrer"
                    href={"https://" + user.site + "/browse/" + data.key}
                  >
                    {tr("ticket:open")}
                  </a>
                )}
              </div>
              {options.fields.find((field) => field.id === "summary") ? (
                <div className="ticket-summary" role="heading" aria-level={1}>
                  <TicketInlineField
                    scope={user.scope}
                    hideLabel
                    field={options.fields.find(
                      (field) => field.id === "summary",
                    )!}
                    value={original(
                      options.fields.find((field) => field.id === "summary")!,
                    )}
                    disabled={busy}
                    onSave={(field, value) => save("fields", { field, value })}
                  />
                </div>
              ) : (
                <h1>{data.title}</h1>
              )}
            </header>
            {options.unavailable.includes("moves") && (
              <p className="warn">{tr("ticket:unavailable")}</p>
            )}
            {move &&
              (move.fields.length > 0 ||
                move.unsupported.length > 0 ||
                error) && (
                <section className="ticket-transition-panel">
                  <h2>{move.name}</h2>
                  <fieldset disabled={busy} className="ticket-action-group">
                    {canUpdate && options.moves.length ? (
                      <form
                        id={actionFormId + "-move"}
                        onSubmit={(e) => {
                          e.preventDefault();
                          void save("move");
                        }}
                      >
                        {move?.unsupported.length ? (
                          <p className="warn">
                            {tr("ticket:required")}{" "}
                            {move.unsupported.join(", ")}
                          </p>
                        ) : (
                          move?.fields.map((f) => (
                            <FieldInput
                              key={f.id}
                              scope={user.scope}
                              field={f}
                              value={form[f.id] || ""}
                              change={(v) => fill({ ...form, [f.id]: v })}
                            />
                          ))
                        )}
                        {data &&
                          rootCauseField &&
                          !move?.unsupported.length && (
                            <div className="bug-triage-workflow">
                              <button
                                type="button"
                                aria-expanded={triageOpen}
                                onClick={() => setTriageOpen((open) => !open)}
                              >
                                {tr("triage:suggest")}
                              </button>
                              {triageOpen && (
                                <BugTriagePanel
                                  ticket={data}
                                  startReviewed
                                  canApply={(cause) => !!optionForCause(cause)}
                                  loadComments={() => loadTriageComments(data.key, user.scope)}
                                  onApply={(cause, reference) => {
                                    if (reference) setFsReference(reference);
                                    const option = optionForCause(cause);
                                    if (option)
                                      fill((previous) => ({
                                        ...previous,
                                        [rootCauseField.id]: option.id,
                                      }));
                                  }}
                                />
                              )}
                              {needsFsComment && (
                                <div className="bug-triage">
                                  <label>
                                    {tr("triage:fsSection")}
                                    <input
                                      inputMode="url"
                                      value={fsReference}
                                      maxLength={2048}
                                      onChange={(event) =>
                                        setFsReference(event.target.value)
                                      }
                                    />
                                  </label>
                                  <small role="status">
                                    {tr(
                                      fsPosted
                                        ? "triage:commentFound"
                                        : "triage:commentRequired",
                                    )}
                                  </small>
                                  {!fsPosted && (
                                    <div className="assistant-controls">
                                      <button
                                        type="button"
                                        disabled={!reference || busy}
                                        onClick={prepareFsComment}
                                      >
                                        {tr("triage:prepareComment")}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={focusComments}
                                      >
                                        {tr("triage:viewComments")}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        {move && (move.fields.length > 0 || error) && (
                          <button
                            type="submit"
                            className="button button-primary"
                            disabled={
                              busy ||
                              !move ||
                              !!move.unsupported.length ||
                              (needsFsComment && !fsPosted)
                            }
                          >
                            {tr("ticket:change")}
                          </button>
                        )}
                      </form>
                    ) : (
                      canUpdate && <p>{tr("ticket:noMoves")}</p>
                    )}
                  </fieldset>
                </section>
              )}
            <TicketOverview
              data={data}
              activity={
                <section ref={activityRef} className="ticket-activity">
                  <h2>{tr("ticket:comments")}</h2>
                  {options.unavailable.includes("comments") && (
                    <p className="warn">{tr("ticket:unavailable")}</p>
                  )}
                  <fieldset disabled={busy} className="ticket-action-group">
                    <TicketComments
                      key={ticket.key}
                      canUpdate={canUpdate}
                      actionFormId={actionFormId + "-comment"}
                      body={body}
                      comment={comment}
                      visibilityType={visibilityType}
                      setVisibilityType={setVisibilityType}
                      visibilityValue={visibilityValue}
                      setVisibilityValue={setVisibilityValue}
                      options={options}
                      loadingComments={loadingComments}
                      onSubmit={() => {
                        void save("comment");
                      }}
                      onLoadMore={() => {
                        void loadMoreComments();
                      }}
                    />
                  </fieldset>
                </section>
              }
              fields={options.fields}
              renderField={(field) => (
                <TicketInlineField
                  scope={user.scope}
                  hideLabel
                  field={field}
                  value={original(field)}
                  disabled={busy}
                  onSave={(field, value) => save("fields", { field, value })}
                />
              )}
            />
          </>
        )}
      </div>
    </Modal>
  );
}
