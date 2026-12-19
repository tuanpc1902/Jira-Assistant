import { useEffect, useState } from "react";
import { tr } from "./i18n";
import { day, fmt, monday, type User } from "./model";
import {
  validPlan,
  validDate,
  type CapacityIssue,
  type Plan,
} from "../shared/capacity";
import { weeklyPlanningSummary } from "../shared/weeklyPlanning";
import { WeeklyNotes } from "./WeeklyNotes";
import { WeeklyQuickPlan, type SelectedWeeklyIssue } from "./WeeklyQuickPlan";
import "./weekly-planning.css";

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
export function WeeklyPlanning({
  user,
  openIssue,
  goToWork,
  goToSchedule,
}: {
  user: User | null;
  openIssue: (key: string) => void;
  goToWork: () => void;
  goToSchedule: () => void;
}) {
  const storageKey = `ja-capacity-v1:${user?.site || "offline"}:${user?.id || "local"}`;
  const weekKey = `${storageKey}:selected-week`;
  const groupKey = `${storageKey}:selected-group`;
  const [week, setWeek] = useState(() => {
    const saved = localStorage.getItem(weekKey);
    return saved && validDate(saved) ? monday(saved) : monday(day(Date.now()));
  });
  const [group, setGroup] = useState(
    () => localStorage.getItem(groupKey) || "",
  );
  const [version, refresh] = useState(0);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [catalog, setCatalog] = useState<CapacityIssue[]>([]);
  const [catalogLimited, setCatalogLimited] = useState(false);
  const [selectedIssue, setSelectedIssue] =
    useState<SelectedWeeklyIssue | null>(null);
  useEffect(() => {
    const value = readJson(storageKey);
    setPlan(validPlan(value) ? value : null);
    const issues = readJson(storageKey + ":catalog");
    setCatalog(
      Array.isArray(issues)
        ? issues.filter(
            (item): item is CapacityIssue =>
              !!item &&
              typeof item.key === "string" &&
              typeof item.title === "string" &&
              typeof item.category === "string",
          )
        : [],
    );
    const meta = readJson(storageKey + ":catalog-meta");
    setCatalogLimited(
      !!meta &&
        typeof meta === "object" &&
        (meta as { more?: unknown }).more === true,
    );
  }, [storageKey, version]);
  useEffect(() => {
    try {
      localStorage.setItem(weekKey, week);
    } catch {
      /* Keep session selection. */
    }
  }, [weekKey, week]);
  useEffect(() => {
    try {
      localStorage.setItem(groupKey, group);
    } catch {
      /* Keep session selection. */
    }
  }, [groupKey, group]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === storageKey + ":catalog")
        refresh((n) => n + 1);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);
  const groups = [
    ...new Set(
      [...(plan?.members || []).map((member) => member.group), group].filter(
        Boolean,
      ),
    ),
  ].sort();
  const summary = plan
    ? weeklyPlanningSummary(plan, catalog, week, group)
    : null;
  return (
    <div className="weekly-planning">
      <div className="workspace-card weekly-toolbar">
        <label>
          {tr("weekly:week")}
          <input
            type="date"
            value={week}
            onChange={(event) => {
              if (validDate(event.target.value)) {
                setWeek(monday(event.target.value));
                setSelectedIssue(null);
              }
            }}
          />
        </label>
        <label>
          {tr("weekly:team")}
          <select
            value={group}
            onChange={(event) => {
              setGroup(event.target.value);
              setSelectedIssue(null);
            }}
          >
            <option value="">{tr("weekly:all")}</option>
            {groups.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => refresh((n) => n + 1)}>
          {tr("weekly:refresh")}
        </button>
        <button type="button" onClick={goToSchedule}>
          {tr("weekly:openSchedule")}
        </button>
      </div>
      <p className="muted">{tr("weekly:scopeHelp")}</p>
      {catalogLimited && <p className="warn">{tr("weekly:catalogLimited")}</p>}
      {!plan && <p className="workspace-card">{tr("weekly:noPlan")}</p>}
      {summary && (
        <>
          <div className="weekly-kpis">
            <article className="workspace-card">
              <small>{tr("weekly:capacity")}</small>
              <strong>{fmt(summary.capacity * 60)}</strong>
            </article>
            <article className="workspace-card">
              <small>{tr("weekly:allocated")}</small>
              <strong>{fmt(summary.allocated * 60)}</strong>
            </article>
            <article className="workspace-card">
              <small>{tr("weekly:available")}</small>
              <strong>
                {fmt((summary.capacity - summary.allocated) * 60)}
              </strong>
            </article>
            <article className="workspace-card">
              <small>{tr("weekly:overloaded")}</small>
              <strong>{summary.overloaded.length}</strong>
            </article>
            <article className="workspace-card">
              <small>{tr("weekly:needsDecision")}</small>
              <strong>{summary.needsDecision.length}</strong>
            </article>
            <article className="workspace-card">
              <small>{tr("weekly:unsynced")}</small>
              <strong>{plan?.dirty.length || 0}</strong>
            </article>
          </div>
          <section className="workspace-card weekly-work">
            <div className="weekly-section-head">
              <h2>{tr("weekly:needsDecision")}</h2>
              <button type="button" onClick={goToWork}>
                {tr("weekly:openWork")}
              </button>
            </div>
            {!summary.needsDecision.length && <p>{tr("weekly:none")}</p>}
            {summary.needsDecision.length > 100 && (
              <p className="muted">{tr("weekly:listLimited")}</p>
            )}
            <div className="weekly-list">
              {summary.needsDecision.slice(0, 100).map((row) => (
                <article key={row.issue.key}>
                  <button
                    type="button"
                    className="plain"
                    disabled={!user}
                    onClick={() => openIssue(row.issue.key)}
                  >
                    {row.issue.key} · {row.issue.title}
                  </button>
                  <span>
                    {row.issue.assignee?.name || tr("weekly:unassigned")} ·{" "}
                    {row.issue.status}
                  </span>
                  <div className="weekly-decision">
                    <strong>
                      {row.shortage === null
                        ? tr("weekly:noEstimate")
                        : row.shortage
                          ? `${tr("weekly:shortage")}: ${fmt(row.shortage * 60)}`
                          : row.late
                            ? tr("weekly:late")
                            : row.overdue
                              ? tr("weekly:overdue")
                              : tr("weekly:unassigned")}
                    </strong>
                    {!!row.outsideGroupPlanned && (
                      <small>
                        {tr("weekly:otherTeamAllocated")}:{" "}
                        {fmt(row.outsideGroupPlanned * 60)}
                      </small>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!summary.members.length}
                    onClick={() =>
                      setSelectedIssue({
                        key: row.issue.key,
                        assigneeId: row.issue.assignee?.id,
                      })
                    }
                  >
                    {tr("weekly:planIssue")}
                  </button>
                </article>
              ))}
            </div>
            {selectedIssue && plan && (
              <WeeklyQuickPlan
                key={selectedIssue.key}
                issue={selectedIssue}
                members={summary.members}
                week={week}
                plan={plan}
                storageKey={storageKey}
                onSaved={(next) => {
                  setPlan(next);
                  setSelectedIssue(null);
                }}
                onCancel={() => setSelectedIssue(null)}
              />
            )}
          </section>
        </>
      )}
      <WeeklyNotes user={user} week={week} />
    </div>
  );
}
