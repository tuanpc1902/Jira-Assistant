import { useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { weeklySlots, type weeklyPrepQueue, type WeeklySummary } from "../shared/weeklyPlanning";
import { dateLabel } from "./capacityUi";
import { tr } from "./i18n";
import { matchesWeeklyIssue } from "./weeklyPlanningData";
import { hours, WeeklyIssue, WeeklySearch, useWeeklyPage, type PlanIssue } from "./weeklyUi";

type Row = ReturnType<typeof weeklyPrepQueue>[number];
const tiers = ["overdue", "dueThisWeek", "shortage", "noEstimate", "covered"] as const;
type Tier = (typeof tiers)[number];
type Filter = "todo" | "all" | "picked" | Tier;
const tierOf = (row: Row): Tier => row.reasons[0] ?? "covered";
function label(filter: Filter) {
  if (filter === "todo") return tr("weekly:filterTodo");
  if (filter === "all") return tr("weekly:all");
  if (filter === "picked") return tr("weekly:selectedCount");
  return tr(filter === "covered" ? "weekly:queueCovered" : `weekly:reason_${filter}`);
}

export function WeeklyQueue({
  summary, queue, week, today, openIssue, onPlan, selected, onToggleMany, children,
}: {
  summary: WeeklySummary;
  queue: Row[];
  week: string;
  today: string;
  openIssue: (key: string) => void;
  onPlan: PlanIssue;
  selected: string[];
  onToggleMany: (keys: string[], on: boolean) => void;
  children: ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>("todo");
  const [query, setQuery] = useState("");
  const picked = new Set(selected);
  const filters: Filter[] = ["todo", ...tiers, "all", "picked"];
  function matches(row: Row, id: Filter) {
    if (id === "all") return true;
    if (id === "picked") return picked.has(row.issue.key);
    if (id === "todo") return tierOf(row) !== "covered";
    return tierOf(row) === id;
  }
  const filtered = queue.filter((row) => matches(row, filter) && matchesWeeklyIssue(row.issue, query));
  const { shown, pages } = useWeeklyPage(filtered, filter + query);
  const hidden = selected.length - shown.filter((row) => picked.has(row.issue.key)).length;
  const needPlan = filtered.filter((row) => row.shortage && !picked.has(row.issue.key)).map((row) => row.issue.key);
  const past = summary.days.at(-1)!.date < today;

  return (
    <section className="workspace-card weekly-queue">
      <div className="weekly-section-head">
        <h2>{tr("weekly:queueTitle")}</h2>
        {queue.length > 0 && <WeeklySearch query={query} onChange={setQuery} />}
      </div>
      {!queue.length ? <p className="weekly-empty">{tr("weekly:queueEmpty")}</p> : <>
        <p className="muted weekly-hint">{tr("weekly:suggestHelp")}</p>
        <div className="weekly-chips" role="group" aria-label={tr("weekly:queueFilter")}>
          {filters.map((id) => {
            const count = queue.filter((row) => matches(row, id)).length;
            if (!count && id !== filter && id !== "todo") return null;
            return (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => {
                setFilter(id);
                if (id === "picked") setQuery("");
              }}>
                {label(id)} <b>{count}</b>
              </button>
            );
          })}
        </div>
        {!past && (
          <div className="weekly-queue-actions">
            <div>
              <button type="button" className="plain" disabled={!needPlan.length} onClick={() => onToggleMany(needPlan, true)}>
                {tr("weekly:selectShortage")} ({needPlan.length})
              </button>
              <button type="button" className="plain" disabled={!selected.length} onClick={() => onToggleMany(selected, false)}>
                {tr("weekly:clearSelection")}
              </button>
            </div>
            {children}
          </div>
        )}
        {!!hidden && <p className="muted weekly-hint" role="status">{hidden} {tr("weekly:hiddenSelected")}</p>}
        {!shown.length && <p className="weekly-empty">{tr(query ? "weekly:noResults" : "weekly:queueNoneInFilter")}</p>}
        <ul className="weekly-tickets weekly-queue-list">
          {shown.map(({ issue, shortage, planned, reasons }) => {
            const key = issue.key;
            const tier = reasons[0] ?? "covered";
            const checked = picked.has(key);
            const canPlan = !!weeklySlots(summary.days, today, issue).length;
            return (
              <li key={key} className={checked ? "is-selected" : ""}>
                <label className="weekly-check">
                  <input type="checkbox" id={`weekly-pick-${key}`} aria-label={`${tr("weekly:selectForPlan")} ${key}`}
                    checked={checked} disabled={past} onChange={(event) => onToggleMany([key], event.target.checked)} />
                </label>
                <div className="weekly-ticket-main">
                  <WeeklyIssue issueKey={key} title={issue.title} openIssue={openIssue} />
                  <small>{issue.status} · {issue.due ? `${tr("capacity:due")} ${dateLabel(issue.due, week)}` : tr("weekly:noDue")}
                    {" · "}{tr("weekly:colRemaining")} {issue.remaining === null ? tr("weekly:noEstimate") : hours(issue.remaining)}
                    {" · "}{tr("weekly:colPlanned")} {hours(planned)}
                  </small>
                </div>
                <div className="weekly-reasons">
                  <span className={`weekly-tag weekly-tier-${tier}`}>{label(tier)}</span>
                  {!!shortage && <b>{tr("weekly:shortage")} {hours(shortage)}</b>}
                  {!canPlan && !past && shortage !== 0 && <small>{tr("weekly:planUnavailable")}</small>}
                </div>
                <button type="button" disabled={!canPlan} aria-label={`${tr("weekly:planIssue")} ${key}`}
                  onClick={() => onPlan(issue, shortage)}>
                  <Plus aria-hidden="true" />{tr("weekly:planIssue")}
                </button>
              </li>
            );
          })}
        </ul>
        {pages}
      </>}
    </section>
  );
}
