import { useRef } from "react";
import { tr } from "./i18n";
import type { Options } from "../shared/tickets";
import { CommentReview } from "./CommentReview";
import { JiraContent } from "./ticketFields";
import { LoadingStatus } from "./uiPrimitives";
import type { useTicketSession } from "./useTicketSession";

type Session = ReturnType<typeof useTicketSession>;

export function TicketComments({
  canUpdate,
  actionFormId,
  draft,
  options,
}: {
  canUpdate: boolean;
  actionFormId: string;
  draft: Session["comments"];
  options: Options;
}) {
  const { body, setBody: comment, visibilityType, setVisibilityType, visibilityValue, setVisibilityValue } = draft;
  const loadingComments = draft.loading;
  const onSubmit = draft.submit;
  const onLoadMore = draft.loadMore;
  const commentEditor = useRef<HTMLTextAreaElement>(null);
  return (
    <>
      {canUpdate && (
        <form
          className="ticket-comment-form"
          id={actionFormId}
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <label>
            {tr("ticket:newComment")}
            <textarea
              ref={commentEditor}
              value={body}
              required
              maxLength={10000}
              onChange={(e) => comment(e.target.value)}
              placeholder={tr("ticket:write")}
            />
          </label>
          <label>
            {tr("ticket:visibility")}
            <select
              value={visibilityType}
              onChange={(e) =>
                setVisibilityType(e.target.value as "" | "group" | "role")
              }
            >
              <option value="">{tr("ticket:visibleToAll")}</option>
              <option value="group">{tr("ticket:limitToGroup")}</option>
              <option value="role">{tr("ticket:limitToRole")}</option>
            </select>
          </label>
          {visibilityType && (
            <label>
              {visibilityType === "group"
                ? tr("ticket:groupName")
                : tr("ticket:roleName")}
              <input
                required
                maxLength={255}
                value={visibilityValue}
                onChange={(e) => setVisibilityValue(e.target.value)}
              />
            </label>
          )}
          <CommentReview
            draft={body}
            onApply={comment}
            editorRef={commentEditor}
            jira
          />
          <button
            type="submit"
            className="button button-primary"
            disabled={
              !body.trim() || (!!visibilityType && !visibilityValue.trim())
            }
          >
            {tr("ticket:post")}
          </button>
        </form>
      )}
      <small>
        {tr("ticket:recent")}: {options.comments.length}/{options.totalComments}
      </small>
      {options.comments.map((c) => (
        <article className="discussion" key={c.id}>
          <strong>{c.author}</strong>{" "}
          <small>
            {new Date(c.created).toLocaleString(document.documentElement.lang)}
          </small>
          {c.visibility && (
            <small className="comment-visibility">
              {" · "}
              {c.visibility.type === "group"
                ? tr("ticket:restrictedGroup")
                : tr("ticket:restrictedRole")}
              : {c.visibility.value}
            </small>
          )}
          <JiraContent value={c.body} />
        </article>
      ))}
      {options.comments.length < options.totalComments && (
        <button
          type="button"
          disabled={loadingComments}
          onClick={() => onLoadMore()}
        >
          {loadingComments ? (
            <LoadingStatus label={tr("ticket:loadingComments")} />
          ) : (
            tr("ticket:loadMoreComments")
          )}
        </button>
      )}
    </>
  );
}
