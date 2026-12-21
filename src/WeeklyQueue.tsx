import { useState, type ReactNode } from "react";
import type { weeklyPrepQueue, WeeklyQueueStatus } from "../shared/weeklyPlanning";
import type { CatalogMeta } from "./capacityPersistence";
import { tr } from "./i18n";
import { fmt } from "./model";

type Row = ReturnType<typeof weeklyPrepQueue>[number];
const tiers = ["overdue", "dueThisWeek", "shortage", "noEstimate", "covered"] as const;
type Tier = (typeof tiers)[number];
type Filter = "todo" | Tier;
const tierOf = (row: Row): Tier => row.reasons[0] ?? "covered";
const tierLabel = (tier: Tier) => tr(tier === "covered" ? "weekly:queueCovered" : `weekly:reason_${tier}`);
const listLimit = 100;

const messages: Record<Exclude<WeeklyQueueStatus, "ready">, string> = {
  planInvalid: "weekly:invalidPlan",
  noPlan: "weekly:noPlan",
  unmatched: "weekly:unmatched",
  catalogInvalid: "weekly:invalidCatalog",
  catalogMissing: "weekly:missingCatalog",
};

export function WeeklyQueue({
  status,
  queue,
  meta,
  openIssue,
  canOpen,
  selected,
  onToggleMany,
  children,
}: {
  status: WeeklyQueueStatus;
  queue: Row[];
  meta: CatalogMeta;
  openIssue: (key: string) => void;
  canOpen: boolean;
  selected: string[];
  onToggleMany: (keys: string[], on: boolean) => void;
  children?: ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>("todo");
  const counts = Object.fromEntries(tiers.map((tier) => [tier, queue.filter((row) => tierOf(row) === tier).length])) as Record<Tier, number>;
  const todo = queue.length - counts.covered;
  const visible = queue.filter((row) => (filter === "todo" ? tierOf(row) !== "covered" : tierOf(row) === filter));
  const shown = visible.slice(0, listLimit);
  const hiddenSelected = selected.filter((key) => !shown.some((row) => row.issue.key === key)).length;
  const needPlan = queue.filter((row) => row.shortage).map((row) => row.issue.key);
  const chips: { id: Filter; count: number }[] = [
    { id: "todo", count: todo },
    ...tiers.filter((tier) => counts[tier]).map((tier) => ({ id: tier as Filter, count: counts[tier] })),
  ];
  return (
    <section className="workspace-card weekly-queue">
      <div className="weekly-section-head">
        <h2>{tr("weekly:queueTitle")}</h2>
        {status === "ready" && (
          <small className="muted">
            {tr("weekly:catalogSnapshot")}: {meta.at || tr("weekly:unknownSnapshot")} · {tr(`weekly:source_${meta.source}`)}
          </small>
        )}
      </div>
      {status !== "ready" ? (
        <p role={status === "noPlan" ? "status" : "alert"} className="warn">{tr(messages[status])}</p>
      ) : (
        <>
          {meta.more && <p className="warn">{tr("weekly:catalogLimited")}</p>}
          {!queue.length ? (
            <p>{tr("weekly:queueEmpty")}</p>
          ) : (
            <>
              <div className="weekly-queue-toolbar">
                <div className="weekly-chips" role="group" aria-label={tr("weekly:queueFilter")}>
                  {chips.map(({ id, count }) => (
                    <button
                      key={id}
                      type="button"
                      className={`weekly-chip${id !== "todo" ? ` weekly-tier-${id}` : ""}`}
                      aria-pressed={filter === id}
                      onClick={() => setFilter(id)}
                    >
                      {id === "todo" ? tr("weekly:filterTodo") : tierLabel(id)} <b>{count}</b>
                    </button>
                  ))}
                </div>
                <div className="weekly-queue-bulk">
                  <button type="button" disabled={!needPlan.length} onClick={() => onToggleMany(needPlan, true)}>
                    {tr("weekly:selectShortage")}
                  </button>
                  <button type="button" disabled={!selected.length} onClick={() => onToggleMany(selected, false)}>
                    {tr("weekly:clearSelection")}
                  </button>
                </div>
              </div>
              {!!hiddenSelected && <p className="muted" role="status">{hiddenSelected} {tr("weekly:hiddenSelected")}</p>}
              {!shown.length && <p className="muted">{tr("weekly:queueNoneInFilter")}</p>}
              <ul className="weekly-queue-list">
                {shown.map((row) => {
                  const key = row.issue.key;
                  const tier = tierOf(row);
                  const on = selected.includes(key);
                  return (
                    <li key={key} className={`weekly-queue-row weekly-tier-${tier}${on ? " is-selected" : ""}`}>
                      <input
                        type="checkbox"
                        id={`weekly-pick-${key}`}
                        aria-label={`${tr("weekly:selectForPlan")} ${key}`}
                        checked={on}
                        onChange={(event) => onToggleMany([key], event.target.checked)}
                      />
                      <div className="weekly-queue-main">
                        <button type="button" className="plain" disabled={!canOpen} onClick={() => openIssue(key)}>
                          <b>{key}</b> {row.issue.title}
                        </button>
                        <small className="muted">
                          {row.issue.status} · {tr("weekly:due")}: {row.issue.due || tr("weekly:noDue")} · {tr("weekly:colRemaining")}:{" "}
                          {row.issue.remaining === null ? tr("weekly:noEstimate") : fmt(row.issue.remaining * 60)} · {tr("weekly:colPlanned")}: {fmt(row.planned * 60)}
                        </small>
                      </div>
                      <div className="weekly-queue-side">
                        <span className="weekly-reason">{tierLabel(tier)}</span>
                        {!!row.shortage && <strong>{tr("weekly:shortage")}: {fmt(row.shortage * 60)}</strong>}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {visible.length > listLimit && <p className="muted">{tr("weekly:listLimited")}</p>}
            </>
          )}
          {children}
        </>
      )}
    </section>
  );
}
