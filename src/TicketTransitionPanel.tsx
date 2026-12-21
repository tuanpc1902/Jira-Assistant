import { useId } from "react";
import { tr } from "./i18n";
import type { Move } from "../shared/tickets";
import { FieldInput } from "./ticketFields";
import { BugTriagePanel } from "./BugTriagePanel";
import { loadTriageComments } from "./bugTriageComments";
import type { Detail } from "./ticketTypes";
import type { useTicketSession } from "./useTicketSession";

type Session = ReturnType<typeof useTicketSession>;

export function TicketTransitionPanel({
  ticket,
  move,
  scope,
  busy,
  error,
  transition,
  focusComments,
}: {
  ticket: Detail;
  move: Move;
  scope: string;
  busy: boolean;
  error: string;
  transition: Session["transition"];
  focusComments: () => void;
}) {
  const formId = useId();
  const blocked = transition.needsFsComment && !transition.fsPosted;
  return (
    <section className="ticket-transition-panel" aria-labelledby={formId + "-title"}>
      <h2 id={formId + "-title"}>{move.name}</h2>
      <fieldset disabled={busy} className="ticket-action-group">
        <form
          id={formId}
          onSubmit={(event) => {
            event.preventDefault();
            transition.submit();
          }}
        >
          {move.unsupported.length ? (
            <p className="warn">
              {tr("ticket:required")} {move.unsupported.join(", ")}
            </p>
          ) : (
            move.fields.map((field) => (
              <FieldInput
                key={field.id}
                scope={scope}
                field={field}
                value={transition.form[field.id] || ""}
                change={(value) => transition.setField(field.id, value)}
              />
            ))
          )}
          {transition.rootCauseField && !move.unsupported.length && (
            <div className="bug-triage-workflow">
              <button type="button" aria-expanded={transition.triageOpen} onClick={transition.toggleTriage}>
                {tr("triage:suggest")}
              </button>
              {transition.triageOpen && (
                <BugTriagePanel
                  ticket={ticket}
                  startReviewed
                  canApply={transition.canApplyCause}
                  loadComments={() => loadTriageComments(ticket.key, scope)}
                  onApply={transition.applyTriage}
                />
              )}
              {transition.needsFsComment && (
                <div className="bug-triage">
                  <label>
                    {tr("triage:fsSection")}
                    <input
                      inputMode="url"
                      value={transition.fsReference}
                      maxLength={2048}
                      onChange={(event) => transition.setFsReference(event.target.value)}
                    />
                  </label>
                  <small role="status">
                    {tr(transition.fsPosted ? "triage:commentFound" : "triage:commentRequired")}
                  </small>
                  {!transition.fsPosted && (
                    <div className="assistant-controls">
                      <button
                        type="button"
                        disabled={!transition.hasReference || busy}
                        onClick={() => transition.prepareFsComment() && requestAnimationFrame(focusComments)}
                      >
                        {tr("triage:prepareComment")}
                      </button>
                      <button type="button" onClick={focusComments}>
                        {tr("triage:viewComments")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {error && (
            <p className="warn" role="alert">
              {error}
            </p>
          )}
          <div className="ticket-transition-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={busy || !!move.unsupported.length || blocked}
            >
              {tr("ticket:change")}
            </button>
            <button type="button" disabled={busy} onClick={transition.cancel}>
              {tr("common:cancel")}
            </button>
          </div>
        </form>
      </fieldset>
    </section>
  );
}
