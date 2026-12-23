import { useEffect, useRef, useState } from "react";
import { tr } from "./i18n";
import type { Comment, CommentPage, Field, Options } from "../shared/tickets";
import { type Issue, type User, api, errorText } from "./model";
import { bugRootCauseField, causeFromJiraOption, containsFsLink, fsLink, fsRequired, type CauseKey } from "./bugTriage";
import { fsComment } from "./BugTriagePanel";
import { keepCommentDraft, readCommentDraft, type CommentVisibility } from "./commentDrafts";
import { initial } from "./ticketFields";
import type { Detail } from "./ticketTypes";
import { type FieldUpdate, type TicketWriteAction, moveBlocked, movesImmediately, ticketWriteValues } from "./ticketWrite";

type Loaded = { info: Detail; options: Options };

/**
 * Everything the ticket detail modal knows and can do: loaded Jira data, the three
 * drafts (field edit, workflow move, comment) and the single save path. The view only renders.
 */
export function useTicketSession({
  user,
  ticket,
  changed,
  onNotice,
}: {
  user: User;
  ticket: string;
  /** Called after every accepted write. `comments` are the newest ones, or undefined when Jira did not return them. */
  changed: (issue: Issue, comments?: Comment[]) => void;
  onNotice: (message: string, tone: "success" | "error") => void;
}) {
  const [data, setData] = useState<Detail>();
  const [options, setOptions] = useState<Options>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  /** Jira accepted the last change but the ticket could not be read again, so the view is outdated. */
  const [outdated, setOutdated] = useState(false);
  const saving = useRef(false);
  const payload = { scope: user?.scope, key: ticket };

  const [moveId, setMoveId] = useState("");
  const [form, setForm] = useState<Record<string, string>>({});
  const [triageOpen, setTriageOpen] = useState(false);
  const [fsReference, setFsReference] = useState("");
  const [confirmedFsLink, setConfirmedFsLink] = useState("");

  const [savedDraft] = useState(() => readCommentDraft(user, ticket));
  const [body, setBody] = useState(savedDraft.body);
  const [visibilityType, setVisibilityType] = useState<CommentVisibility>(savedDraft.visibilityType);
  const [visibilityValue, setVisibilityValue] = useState(savedDraft.visibilityValue);
  useEffect(() => {
    keepCommentDraft(user, ticket, { body, visibilityType, visibilityValue });
  }, [user, ticket, body, visibilityType, visibilityValue]);

  function fail(message: string) {
    setError(message);
    if (message) onNotice(message, "error");
  }
  async function load(): Promise<Loaded> {
    const [info, loadedOptions] = await Promise.all([
      api<Detail>("detail", payload),
      api<Options>("ticket", { ...payload, action: "options" }),
    ]);
    return { info, options: loadedOptions };
  }
  function show(value: Loaded) {
    setData(value.info);
    setOptions(value.options);
  }
  async function refreshAfterWrite() {
    const loaded = await load();
    show(loaded);
    setOutdated(false);
    changed(loaded.info, loaded.options.unavailable.includes("comments") ? undefined : loaded.options.comments);
  }
  function reload() {
    fail("");
    (outdated ? refreshAfterWrite() : load().then(show)).catch((reason) => fail(errorText(reason)));
  }
  useEffect(() => {
    let cancelled = false;
    load()
      .then((value) => !cancelled && show(value))
      .catch((reason) => !cancelled && fail(errorText(reason)));
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once per ticket; the callbacks are new on every render
  }, [ticket, user]);

  const ready = !!data && !!options;
  const move = options?.moves.find((candidate) => candidate.id === moveId);
  const rootCauseField = ready && data ? bugRootCauseField(data, move) : undefined;
  const causeOptions = rootCauseField?.options ?? [];
  const optionForCause = (cause: CauseKey) => {
    const matches = causeOptions.filter((option) => causeFromJiraOption(option.name) === cause);
    return matches.length === 1 ? matches[0] : undefined;
  };
  const chosenCause = causeFromJiraOption(
    causeOptions.find((option) => rootCauseField && option.id === form[rootCauseField.id])?.name ?? "",
  );
  const reference = fsLink(fsReference);
  const needsFsComment = fsRequired(chosenCause);
  const fsPosted =
    !!reference &&
    (confirmedFsLink === reference || !!options?.comments.some((item) => containsFsLink(item.body, reference)));

  function resetMove() {
    setMoveId("");
    setForm({});
    setTriageOpen(false);
    setFsReference("");
  }
  /** Picking a move without required fields sends it immediately. */
  function selectMove(nextId: string) {
    setMoveId(nextId);
    setForm({});
    setTriageOpen(false);
    setFsReference("");
    const next = options?.moves.find((candidate) => candidate.id === nextId);
    if (movesImmediately(next)) void save("move", undefined, nextId);
  }
  function applyTriage(cause: CauseKey, ref?: string) {
    if (ref) setFsReference(ref);
    const option = optionForCause(cause);
    if (option && rootCauseField) setForm((previous) => ({ ...previous, [rootCauseField.id]: option.id }));
  }
  /** Appends the FS-link comment to the draft; returns true when the draft changed. */
  function prepareFsComment() {
    if (!reference || !chosenCause || fsPosted) return false;
    const next = containsFsLink(body, reference)
      ? body
      : [body.trim(), fsComment(chosenCause, reference)].filter(Boolean).join("\n\n");
    if (next.length > 10000) {
      fail(tr("triage:draftTooLong"));
      return false;
    }
    fail("");
    setBody(next);
    return true;
  }

  async function save(action: TicketWriteAction, update?: FieldUpdate, transitionId = moveId): Promise<boolean> {
    if (saving.current || !options || !ready) return false;
    const requestedMove = options.moves.find((candidate) => candidate.id === transitionId);
    if (
      action === "move" &&
      moveBlocked({ move: requestedMove, isSelectedMove: transitionId === moveId, needsFsComment, fsPosted })
    )
      return false;
    saving.current = true;
    setBusy(true);
    fail("");
    try {
      await api("ticket", {
        ...payload,
        action,
        id: transitionId,
        values: ticketWriteValues(action, update, requestedMove, form),
        original: options.values,
        body: action === "comment" ? body.trim() : undefined,
        visibilityType: action === "comment" ? visibilityType : undefined,
        visibilityValue: action === "comment" ? visibilityValue : undefined,
      });
      onNotice(tr("ticket:saved"), "success");
      if (action === "comment") {
        if (containsFsLink(body, reference)) setConfirmedFsLink(reference);
        setBody("");
        setVisibilityType("");
        setVisibilityValue("");
      }
      if (action === "move") resetMove();
      // The write is done: a failed refresh must not look like a failed write, or it gets sent twice.
      await refreshAfterWrite().catch(() => setOutdated(true));
      return true;
    } catch (reason) {
      fail(errorText(reason));
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  async function loadMoreComments() {
    if (!options || loadingComments || options.comments.length >= options.totalComments) return;
    setLoadingComments(true);
    fail("");
    try {
      const page = await api<CommentPage>("ticket", {
        ...payload,
        action: "comments",
        startAt: options.comments.length,
      });
      setOptions((current) =>
        current === options
          ? { ...current, comments: [...current.comments, ...page.comments], totalComments: page.total }
          : current,
      );
    } catch (reason) {
      fail(errorText(reason));
    } finally {
      setLoadingComments(false);
    }
  }

  return {
    data,
    options,
    ready,
    error,
    busy,
    outdated,
    reload,
    saveField: (field: Field, value: string) => save("fields", { field, value }),
    original: (field: Field) => initial(field, options?.values[field.id]),
    transition: {
      move,
      form,
      setField: (id: string, value: string) => setForm((previous) => ({ ...previous, [id]: value })),
      select: selectMove,
      cancel: resetMove,
      submit: () => void save("move"),
      rootCauseField,
      canApplyCause: (cause: CauseKey) => !!optionForCause(cause),
      applyTriage,
      triageOpen,
      toggleTriage: () => setTriageOpen((open) => !open),
      fsReference,
      setFsReference,
      needsFsComment,
      fsPosted,
      hasReference: !!reference,
      prepareFsComment,
    },
    comments: {
      body,
      setBody,
      visibilityType,
      setVisibilityType,
      visibilityValue,
      setVisibilityValue,
      loading: loadingComments,
      submit: () => void save("comment"),
      loadMore: () => void loadMoreComments(),
    },
  };
}
