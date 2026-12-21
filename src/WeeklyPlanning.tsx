import { WeeklyDailyAssistant } from './WeeklyDailyAssistant';
import { useEffect, useMemo, useState } from "react";
import { tr } from "./i18n";
import { day, fmt, monday, type Log, type User } from "./model";
import {
  validDate,
  shift,
  type Plan,
} from "../shared/capacity";
import { weeklyPlanDays, weeklyPlanningSummary, weeklyQueueStatus } from "../shared/weeklyPlanning";
import { WeeklyNotes } from "./WeeklyNotes";
import { WeeklyPrepare } from "./WeeklyPrepare";
import { WeeklyQuickPlan, type SelectedWeeklyIssue } from "./WeeklyQuickPlan";
import { catalogChangedEvent } from "./capacityCatalog";
import { readWeeklyCache } from "./weeklyPlanningData";
import { WeeklyDays } from "./WeeklyDays";
import "./weekly-planning.css";

export function WeeklyPlanning({
  user,
  openIssue,
  goToWork,
  goToSchedule,
  drafts,
  openDay,
}: {
  user: User | null;
  drafts: Log[];
  openDay: (date: string) => void;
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
  const [mine, setMine] = useState(!!user);
  const [notice, setNotice] = useState("");
  const [cache, setCache] = useState(() => readWeeklyCache(localStorage, storageKey, user?.site || "offline"));
  const { plan, catalog, meta } = cache;
  const [selectedIssue, setSelectedIssue] = useState<SelectedWeeklyIssue | null>(null);
  useEffect(() => {
    setCache(readWeeklyCache(localStorage, storageKey, user?.site || "offline"));
    setSelectedIssue(null);
  }, [storageKey, version, user?.site]);
  function saved(_next: Plan) {
    setNotice(tr("weekly:saved"));
    refresh((n) => n + 1);
  }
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
      if (event.key === null || event.key === storageKey || event.key === storageKey + ":catalog" || event.key === storageKey + ":catalog-meta")
        refresh((n) => n + 1);
    };
    const catalogChanged = () => refresh((n) => n + 1);
    window.addEventListener("storage", sync);
    window.addEventListener(catalogChangedEvent, catalogChanged);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(catalogChangedEvent, catalogChanged);
    };
  }, [storageKey]);
  const groups = [
    ...new Set(
      [...(plan?.members || []).map((member) => member.group), group].filter(
        Boolean,
      ),
    ),
  ].sort();
  const today = day(Date.now());
  const summary = useMemo(
    () => plan
      ? weeklyPlanningSummary(plan, catalog, week, mine ? "" : group, mine ? user?.id || "__unmatched__" : "", today)
      : null,
    [plan, catalog, week, mine, group, user?.id, today],
  );
  const matched = !!plan?.members.some((member) => member.id === user?.id);
  // Without a roster match nothing can be computed, so "none to decide" would be misleading.
  const queueStatus = weeklyQueueStatus({ hasPlan: !!plan, planInvalid: cache.planInvalid,
    catalogMissing: cache.catalogMissing, catalogInvalid: cache.catalogInvalid, matched });
  const queueNode = mine ? (
    <WeeklyPrepare key={`${storageKey}:${week}`} status={queueStatus} plan={plan}
      catalog={catalog} meta={meta} week={week} today={today} memberId={user?.id || ""} storageKey={storageKey}
      raw={cache.raw} catalogRaw={cache.catalogRaw} openIssue={openIssue} canOpen={!!user} onSaved={saved} />
  ) : null;
  const decisionsUnknown = cache.catalogInvalid || cache.catalogMissing || (mine && !matched);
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
            disabled={mine}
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
        <label>{tr("weekly:scope")}
          <select value={mine ? "mine" : "team"} onChange={(event) => { setMine(event.target.value === "mine"); setSelectedIssue(null); }}>
            <option value="mine">{tr("weekly:mine")}</option><option value="team">{tr("weekly:teamScope")}</option>
          </select>
        </label>
        <button type="button" onClick={() => { setWeek(monday(day(Date.now()))); setSelectedIssue(null); }}>{tr("weekly:thisWeek")}</button>
        <button type="button" onClick={() => { setWeek(shift(monday(day(Date.now())), 7)); setSelectedIssue(null); }}>{tr("weekly:nextWeek")}</button>
        <button type="button" onClick={() => refresh((n) => n + 1)}>
          {tr("weekly:refresh")}
        </button>
        <button type="button" onClick={goToSchedule}>
          {tr("weekly:openSchedule")}
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {mine && !matched && <p className="warn">{tr("weekly:unmatched")}</p>}
      {cache.planInvalid && <p role="alert" className="warn">{tr("weekly:invalidPlan")}</p>}
      {cache.catalogInvalid && <p role="alert" className="warn">{tr("weekly:invalidCatalog")}</p>}
      {cache.catalogMissing && <p className="warn">{tr("weekly:missingCatalog")}</p>}
      {!mine && (
        <>
          <p className="muted">{tr("weekly:catalogSnapshot")}: {meta.at || tr("weekly:unknownSnapshot")} · {tr(`weekly:source_${meta.source}`)}</p>
          {meta.more && <p className="warn">{tr("weekly:catalogLimited")}</p>}
        </>
      )}
      <details className="weekly-how">
        <summary>{tr("weekly:howItWorks")}</summary>
        <p className="muted">{tr("weekly:scopeHelp")}</p>
        <p className="muted">{tr("weekly:remainingHelp")}</p>
        {mine && <p className="muted">{tr("weekly:queueHelp")}</p>}
        {meta.query && <p className="weekly-source-query">{meta.query}</p>}
      </details>
      {!mine && !plan && !cache.planInvalid && <p className="workspace-card">{tr("weekly:noPlan")}</p>}
      {!summary && queueNode}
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
                {fmt(summary.gap * 60)}
              </strong>
            </article>
            <article className="workspace-card">
              <small>{tr("weekly:overloaded")}</small>
              <strong>{summary.overloaded.length}</strong>
            </article>
            <article className="workspace-card">
              <small>{tr("weekly:needsDecision")}</small>
              <strong>{decisionsUnknown ? "–" : summary.needsDecision.length}</strong>
            </article>
            <article className="workspace-card">
              <small>{tr("weekly:unsynced")}</small>
              <strong>{plan?.dirty.length || 0}</strong>
            </article>
          </div>
          {queueNode}
          <WeeklyDays key={`${storageKey}:${week}:${mine}`} summary={summary} user={user} week={week} mine={mine} drafts={drafts} openDay={openDay} />
          {mine && queueStatus === "ready" && plan && user && (
            <WeeklyDailyAssistant key={`${storageKey}:${week}`} plan={plan} catalog={catalog} meta={meta}
              memberId={user.id} week={week} today={today} openIssue={openIssue} />
          )}
          <section className="workspace-card weekly-work">
            <div className="weekly-section-head">
              <h2>{tr("weekly:needsDecision")}</h2>
              <button type="button" onClick={goToWork}>
                {tr("weekly:openWork")}
              </button>
            </div>
            {!decisionsUnknown && !summary.needsDecision.length && <p>{tr("weekly:none")}</p>}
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
                    {row.shortage === null && <strong>{tr("weekly:noEstimate")}</strong>}
                    {!!row.shortage && <strong>{tr("weekly:shortage")}: {fmt(row.shortage * 60)}</strong>}
                    {row.late && <strong>{tr("weekly:late")}</strong>}
                    {row.overdue && <strong>{tr("weekly:overdue")}</strong>}
                    {!row.issue.assignee && <strong>{tr("weekly:unassigned")}</strong>}
                    <small>{tr("weekly:due")}: {row.issue.due || tr("weekly:noDue")}</small>
                    <small>{tr("weekly:futurePlanned")}: {fmt(row.planned * 60)}</small>
                    {!!row.outsideGroupPlanned && (
                      <small>
                        {tr(mine ? "weekly:otherPeopleAllocated" : "weekly:otherTeamAllocated")}:{" "}
                        {fmt(row.outsideGroupPlanned * 60)}
                      </small>
                    )}
                  </div>
                  {(() => {
                    const plannable = summary.members.some((member) => weeklyPlanDays(member, week, today, row.issue).length);
                    return <>
                      <button
                        type="button"
                        disabled={!plannable}
                        onClick={() =>
                          setSelectedIssue({
                            key: row.issue.key,
                            assigneeId: row.issue.assignee?.id,
                            due: row.issue.due,
                            start: row.issue.start,
                          })
                        }
                      >
                        {tr("weekly:planIssue")}
                      </button>
                      {!plannable && !!summary.members.length && <small className="muted">{tr("weekly:planUnavailable")}</small>}
                    </>;
                  })()}
                </article>
              ))}
            </div>
            {selectedIssue && plan && (
              <WeeklyQuickPlan
                key={`${selectedIssue.key}:${week}:${plan.revision}`}
                issue={selectedIssue}
                members={summary.members}
                week={week}
                plan={plan}
                storageKey={storageKey}
                expectedRaw={cache.raw}
                expectedCatalogRaw={cache.catalogRaw}
                onSaved={saved}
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
