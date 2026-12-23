import { tr } from "./i18n";
import { useId, useRef, type ReactNode } from "react";
import { MessageCircleQuestionMark, Play } from "lucide-react";
import type { Comment } from "../shared/tickets";
import { type Issue, type User } from "./model";
import { LoadingStatus, Modal } from "./uiPrimitives";
import "./ticket-detail.css";
import { TicketCopyActions } from "./TicketCopyActions";
import { TicketOverview } from "./TicketOverview";
import { TicketComments } from "./TicketComments";
import { TicketInlineField } from "./TicketInlineField";
import { TicketTransitionPanel } from "./TicketTransitionPanel";
import { TicketGitPanel } from "./TicketGitPanel";
import { useTicketSession } from "./useTicketSession";

type Props = {
  user: User;
  ticket: string;
  close: () => void;
  logTime: (i: Issue) => void;
  start: (i: Issue) => void;
  changed: (i: Issue, comments?: Comment[]) => void;
  askAi: (key: string) => void;
  onNotice: (message: string, tone: "success" | "error") => void;
  toast: ReactNode;
};

export function TicketDetails({ user, ticket, close, logTime, start, changed, askAi, onNotice, toast }: Props) {
  const commentFormId = useId();
  const activityRef = useRef<HTMLElement>(null);
  const session = useTicketSession({ user, ticket, changed, onNotice });
  const { data, options, busy, error, transition } = session;

  function focusComments() {
    activityRef.current?.scrollIntoView({ block: "start" });
    activityRef.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
  }

  const summaryField = options?.fields.find((field) => field.id === "summary");
  const showTransition =
    !!transition.move && (transition.move.fields.length > 0 || transition.move.unsupported.length > 0 || !!error);
  const actions = data ? (
    <>
      <button type="button" disabled={busy} onClick={() => askAi(data.key)}>
        <MessageCircleQuestionMark aria-hidden="true" />
        {tr("ticket:askAi")}
      </button>
      <button type="button" disabled={busy} onClick={() => start(data)}>
        <Play />
        {tr("worklog:time")}
      </button>
      <button type="button" disabled={busy} className="button button-primary" onClick={() => logTime(data)}>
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
            <div className="ticket-detail-error" role="alert">
              <p className="warn">{error}</p>
              <button type="button" onClick={session.reload}>
                {tr("common:retry")}
              </button>
            </div>
          ) : (
            <LoadingStatus label={tr("ticket:loading")} skeleton="detail" />
          )
        ) : (
          <>
            {session.outdated && (
              <div className="warning ticket-refresh-failed" role="alert">
                <span>{tr("ticket:savedNotRefreshed")}</span>{" "}
                <button type="button" disabled={busy} onClick={session.reload}>
                  {tr("common:reload")}
                </button>
              </div>
            )}
            <header className="ticket-detail-header">
              <div className="ticket-detail-context">
                <select
                  className={"ticketstate ticket-status-select " + data.category}
                  aria-label={tr("ticket:status")}
                  disabled={busy || !options.moves.length}
                  value=""
                  onChange={(event) => transition.select(event.target.value)}
                >
                  <option value="">{data.status}</option>
                  {options.moves.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.to}
                      {candidate.name !== candidate.to ? ` · ${candidate.name}` : ""}
                    </option>
                  ))}
                </select>
                <span className="ticket-detail-key">{data.key}</span>
                {data.project && <span className="ticket-detail-project">{data.project}</span>}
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
              {summaryField ? (
                <div className="ticket-summary" role="heading" aria-level={1}>
                  <TicketInlineField
                    scope={user.scope}
                    hideLabel
                    field={summaryField}
                    value={session.original(summaryField)}
                    disabled={busy}
                    onSave={session.saveField}
                  />
                </div>
              ) : (
                <h1>{data.title}</h1>
              )}
              <TicketCopyActions ticket={data} site={user.site} comments={options.totalComments} />
            </header>
            {options.unavailable.includes("moves") && <p className="warn">{tr("ticket:unavailable")}</p>}
            {showTransition && transition.move && (
              <TicketTransitionPanel
                ticket={data}
                move={transition.move}
                scope={user.scope}
                busy={busy}
                error={error}
                transition={transition}
                focusComments={focusComments}
              />
            )}
            <TicketOverview
              data={data}
              activity={
                <section ref={activityRef} className="ticket-activity">
                  <h2>{tr("ticket:comments")}</h2>
                  {options.unavailable.includes("comments") && <p className="warn">{tr("ticket:unavailable")}</p>}
                  <fieldset disabled={busy} className="ticket-action-group">
                    <TicketComments
                      key={data.key}
                      canUpdate
                      actionFormId={commentFormId}
                      draft={session.comments}
                      options={options}
                    />
                  </fieldset>
                </section>
              }
              extra={<TicketGitPanel ticket={data} />}
              fields={options.fields}
              renderField={(field) => (
                <TicketInlineField
                  scope={user.scope}
                  hideLabel
                  field={field}
                  value={session.original(field)}
                  disabled={busy}
                  jiraUrl={user ? "https://" + user.site + "/browse/" + data.key : undefined}
                  onSave={session.saveField}
                />
              )}
            />
          </>
        )}
      </div>
    </Modal>
  );
}
