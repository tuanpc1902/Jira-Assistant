import { useMemo } from "react";
import { tr } from "./i18n";
import { fmt, type Log, type Timer, type User } from "./model";
import { dayWrapUp, myDayPlan } from "./worklogWrapUpData";
import "./worklog-wrapup.css";

// Shown beside the day's worklogs: how much of the day is unlogged and which planned work still has
// no time recorded. "Log time" opens the normal editor pre-filled, so nothing is saved until confirmed.
export function WorklogWrapUp({ user, date, today, logs, ready, timer, create }: {
  user: User | null;
  date: string;
  today: string;
  logs: Log[];
  ready: boolean;
  timer?: Timer;
  create: (ticket: { key: string; title: string }, seconds: number) => void;
}) {
  const capacityKey = user ? `ja-capacity-v1:${user.site}:${user.id}` : "";
  const planRaw = user ? localStorage.getItem(capacityKey) : null;
  const catalogRaw = user ? localStorage.getItem(capacityKey + ":catalog") : null;
  const plan = useMemo(() => myDayPlan(planRaw, catalogRaw, user?.id ?? "", date), [planRaw, catalogRaw, user?.id, date]);
  if (!user) return null;
  const result = dayWrapUp({ date, today, capacityMinutes: plan.capacityMinutes, allocations: plan.allocations,
    titles: plan.titles, logs, logsKnown: ready });
  if (result.status === "future") return null;
  const value = (seconds: number | null) => (seconds === null ? "–" : fmt(seconds));
  // "All planned work is logged" holds even when the day still has capacity left over.
  const complete = result.status === "ready" && plan.allocations.length > 0 && !result.suggestions.length;
  return (
    <section className="workspace-card worklog-wrapup" aria-labelledby="worklog-wrapup-title">
      <h3 id="worklog-wrapup-title">{tr("worklog:wrapTitle")}</h3>
      <dl className="worklog-wrapup-stats">
        <div><dt>{tr("worklog:wrapLogged")}</dt><dd>{value(result.loggedSeconds)}</dd></div>
        <div><dt>{tr("worklog:wrapDrafts")}</dt><dd>{value(result.draftSeconds)}</dd></div>
        <div><dt>{tr("worklog:wrapMissing")}</dt><dd>{value(result.missingSeconds)}</dd></div>
      </dl>
      {!!timer?.running && date === today && <p className="warn" role="status">{tr("worklog:wrapTimer")} {timer.key}</p>}
      {result.status === "unknown" && <p className="muted" role="status">{tr("worklog:wrapUnknown")}</p>}
      {result.status === "ready" && plan.capacityMinutes === null && <p className="muted">{tr("worklog:wrapNoCapacity")}</p>}
      {complete && <p role="status">{tr("worklog:wrapComplete")}</p>}
      {!!result.suggestions.length && (
        <>
          <p className="muted">{tr("worklog:wrapHelp")}</p>
          <ul className="worklog-wrapup-list">
            {result.suggestions.map((row) => (
              <li key={row.key}>
                <span className="worklog-wrapup-ticket">
                  <small>{row.key}</small>
                  {row.title !== row.key && <span title={row.title}>{row.title}</span>}
                </span>
                <button type="button" onClick={() => create({ key: row.key, title: row.title }, row.seconds)}
                  aria-label={`${tr("worklog:add")} ${row.key} ${fmt(row.seconds)}`}>
                  {tr("worklog:add")} {fmt(row.seconds)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {result.status === "ready" && plan.allocations.length === 0 && (
        <p className="muted">{tr("worklog:wrapNoPlan")}</p>
      )}
    </section>
  );
}
