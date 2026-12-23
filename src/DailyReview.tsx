import { DailyUpdateAssistant } from "./DailyUpdateAssistant";
import { validDate } from "../shared/capacity";
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { tr } from "./i18n";
import { add, api, day, errorText, type Issue, type Log, type User } from "./model";
import { appendJqlCondition } from "./jqlBuilder";
import { readDailyCapacity } from "./dailyReviewData";
import "./daily-review.css";

type ReviewNote = { done: string; today: string; blockers: string };
const emptyNote: ReviewNote = { done: "", today: "", blockers: "" };
function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") as T;
  } catch {
    return null;
  }
}
function issueRow(issue: Issue, openIssue: (key: string) => void) {
  return (
    <li key={issue.key}>
      <button
        type="button"
        className="plain"
        onClick={() => openIssue(issue.key)}
      >
        {issue.key} · {issue.title}
      </button>
      <span>
        {issue.assigneeInfo?.name || tr("daily:unassigned")} · {issue.status}
      </span>
    </li>
  );
}
export function DailyReview({
  user,
  openIssue,
  drafts = [],
}: {
  user: User | null;
  drafts?: Log[];
  openIssue: (key: string) => void;
}) {
  const identity = user
    ? `${encodeURIComponent(user.site)}:${encodeURIComponent(user.id)}`
    : "offline";
  const scopeKey = `ja-daily-scope-v1:${identity}`;
  const [date, setDate] = useState(day(Date.now()));
  const [scope, setScope] = useState(
    () => localStorage.getItem(scopeKey) || "",
  );
  const [appliedScope, setAppliedScope] = useState(scope);
  const [reload, setReload] = useState(0);
  const [recent, setRecent] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const noteKey = `ja-daily-note-v1:${identity}:${date}`;
  const [note, setNote] = useState<ReviewNote>(
    () => readJson<ReviewNote>(noteKey) || emptyNote,
  );
  useEffect(() => {
    setNote(readJson<ReviewNote>(noteKey) || emptyNote);
  }, [noteKey]);
  function changeNote(field: keyof ReviewNote, value: string) {
    const next = { ...note, [field]: value };
    setNote(next);
    try {
      localStorage.setItem(noteKey, JSON.stringify(next));
    } catch {
      /* Keep editing in this tab. */
    }
  }
  useEffect(() => {
    let active = true;
    if (!user) {
      setRecent([]);
      setMore(false);
      return;
    }
    setLoading(true);
    setError("");
    const lower = add(date, -1);
    const jql = appendJqlCondition(
      appliedScope,
      `updated >= "${lower}" AND updated < "${add(date, 1)}"`,
    );
    api<{ items: Issue[]; more: boolean }>("issues", { scope: user.scope, jql })
      .then((result) => {
        if (active) {
          setRecent(result.items);
          setMore(result.more);
        }
      })
      .catch((reason) => {
        if (active) {
          setRecent([]);
          setMore(false);
          setError(errorText(reason));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the scope identifies the session
  }, [user?.scope, date, appliedScope, reload]);
  const capacityKey = user ? `ja-capacity-v1:${user.site}:${user.id}` : "";
  const { allocations, planned, invalid: capacityInvalid } = readDailyCapacity(
    capacityKey ? localStorage.getItem(capacityKey) : null,
    capacityKey ? localStorage.getItem(capacityKey + ":catalog") : null,
    date,
  );
  const personalAllocations = new Map<string, number>();
  for (const row of allocations) {
    if (row.member === user?.id)
      personalAllocations.set(row.issue, (personalAllocations.get(row.issue) ?? 0) + row.minutes);
  }
  const completed = recent.filter(
    (issue) => issue.category?.toLowerCase() === "done",
  );
  const attention = recent.filter(
    (issue) =>
      issue.category?.toLowerCase() !== "done" &&
      ((issue.due && issue.due < date) ||
        issue.status?.toLowerCase().includes("block") ||
        issue.labels?.some((label) => label.toLowerCase().includes("block"))),
  );
  const update = () => {
    setAppliedScope(scope);
    try {
      localStorage.setItem(scopeKey, scope);
    } catch {
      /* Session value remains. */
    }
  };
  return (
    <section className="daily-review">
      <div className="workspace-card daily-controls">
        <label>
          {tr("daily:date")}
          <input
            type="date"
            value={date}
            onChange={(event) => { if (validDate(event.target.value)) setDate(event.target.value); }}
          />
        </label>
        <label>
          {tr("daily:scope")}
          <input
            value={scope}
            maxLength={3500}
            placeholder={tr("daily:scopePlaceholder")}
            onChange={(event) => setScope(event.target.value)}
          />
        </label>
        <button type="button" onClick={update}>
          {tr("daily:apply")}
        </button>
        <button
          type="button"
          onClick={() => setReload((n) => n + 1)}
          disabled={loading || !user}
        >
          <RefreshCw />
          {tr("daily:refresh")}
        </button>
      </div>
      <p className="muted">{tr("daily:scopeHelp")}</p>
      {!user && <p className="workspace-card">{tr("daily:connect")}</p>}
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      {loading && <p role="status">{tr("daily:loading")}</p>}
      {more && <p className="warn">{tr("daily:limited")}</p>}
      {capacityInvalid && (
        <p className="warn" role="alert">
          {tr("daily:capacityInvalid")}
        </p>
      )}
      <div className="daily-grid">
        <section className="workspace-card">
          <h2>{tr("daily:completed")}</h2>
          <p className="muted">{tr("daily:completedHelp")}</p>
          <ul>{completed.map((issue) => issueRow(issue, openIssue))}</ul>
          {!completed.length && <p>{tr("daily:none")}</p>}
        </section>
        <section className="workspace-card">
          <h2>{tr("daily:planned")}</h2>
          <p className="muted">{tr("daily:plannedHelp")}</p>
          <ul>
            {planned.map((issue) => (
              <li key={issue.key}>
                <button
                  type="button"
                  className="plain"
                  onClick={() => openIssue(issue.key)}
                >
                  {issue.key} · {issue.title}
                </button>
                <span>
                  {issue.members.join(", ") || tr("daily:unassigned")}
                  {issue.status && ` · ${issue.status}`}
                  {issue.missingMetadata && ` · ${tr("daily:metadataMissing")}`}
                </span>
              </li>
            ))}
          </ul>
          {!planned.length && <p>{tr("daily:none")}</p>}
        </section>
        <section className="workspace-card">
          <h2>{tr("daily:attention")}</h2>
          <p className="muted">{tr("daily:attentionHelp")}</p>
          <ul>{attention.map((issue) => issueRow(issue, openIssue))}</ul>
          {!attention.length && <p>{tr("daily:none")}</p>}
        </section>
      </div>
      <section className="workspace-card daily-notes">
        <h2>{tr("daily:notes")}</h2>
        <p className="muted">{tr("daily:notesHelp")}</p>
        {(["done", "today", "blockers"] as const).map((field) => (
          <label key={field}>
            {tr(`daily:note_${field}`)}
            <textarea
              maxLength={4000}
              rows={3}
              value={note[field]}
              onChange={(event) => changeNote(field, event.target.value)}
            />
          </label>
        ))}
      </section>
      {user && <DailyUpdateAssistant key={`${user.scope}:${date}`} user={user} date={date}
        drafts={drafts.filter(log => !log.synced && day(log.start) === date)}
        planned={[...personalAllocations].map(([key, minutes]) => ({ key, minutes }))}
        notes={note} />}
    </section>
  );
}
