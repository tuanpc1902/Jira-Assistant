import { useState, type ReactNode } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { weeklySlots, type WeeklySummary } from "../shared/weeklyPlanning";
import { dateLabel } from "./capacityUi";
import { tr } from "./i18n";
import { matchesWeeklyIssue } from "./weeklyPlanningData";
import { hours, WeeklyIssue, WeeklySearch, useWeeklyPage, type OpenWeeklyIssue, type PlanIssue } from "./weeklyUi";

type Decision = WeeklySummary["needsDecision"][number];

function reasons(row: Decision) {
  const labels = [];
  if (row.overdue) labels.push(tr("weekly:overdue"));
  if (row.late) labels.push(tr("weekly:late"));
  if (row.shortage === null) labels.push(tr("weekly:noEstimate"));
  if (row.shortage) labels.push(tr("weekly:shortage") + " " + hours(row.shortage));
  if (!row.issue.assignee) labels.push(tr("weekly:unassigned"));
  return labels;
}

export function WeeklyDecisions({ summary, mine, week, today, openIssue, goToWork, onPlan, children }: {
  summary: WeeklySummary;
  mine: boolean;
  week: string;
  today: string;
  openIssue: OpenWeeklyIssue;
  goToWork: () => void;
  onPlan: PlanIssue;
  children?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [risks, setRisks] = useState(false);
  const filters: Record<string, (row: Decision) => boolean> = {
    all: () => true,
    deadlines: (row) => row.overdue || row.late,
    shortage: (row) => !!row.shortage,
    noEstimate: (row) => row.shortage === null,
    unassigned: (row) => !row.issue.assignee,
  };
  const rows = summary.needsDecision.filter((row) => filters[filter](row) && matchesWeeklyIssue(row.issue, query));
  const { shown, pages } = useWeeklyPage(rows, filter + query);
  return (
    <section className="workspace-card weekly-work">
      <div className="weekly-section-head">
        {children ? <div className="weekly-chips" role="group" aria-label={tr("weekly:review")}>
          <button type="button" aria-pressed={!risks} onClick={() => setRisks(false)}>{tr("weekly:needsDecision")}</button>
          <button type="button" aria-pressed={risks} onClick={() => setRisks(true)}>{tr("dailyAi:deadlineTitle")}</button>
        </div> : <h2>{tr("weekly:needsDecision")}</h2>}
        <button type="button" onClick={goToWork}>{tr("weekly:openWork")}<ArrowUpRight aria-hidden="true" /></button>
      </div>
      <div className="weekly-decision-list" hidden={risks && !!children}>
        {!!summary.needsDecision.length && (
          <div className="weekly-filters">
            <WeeklySearch query={query} onChange={setQuery} />
            <select aria-label={tr("weekly:reason")} value={filter} onChange={(event) => setFilter(event.target.value)}>
              {Object.entries(filters).map(([key, check]) => (
                <option key={key} value={key}>{tr(`weekly:${key}`)} ({summary.needsDecision.filter(check).length})</option>
              ))}
            </select>
          </div>
        )}
        <p className="muted weekly-hint">{tr("weekly:decisionHelp")}</p>
        {!shown.length && <p className="weekly-empty">{tr(summary.needsDecision.length ? "weekly:noResults" : "weekly:none")}</p>}
        <ul className="weekly-tickets">
          {shown.map((row) => {
            const { issue } = row;
            const plannable = weeklySlots(summary.days, today, issue).length > 0;
            return (
              <li key={issue.key}>
                <div className="weekly-ticket-main">
                  <WeeklyIssue issueKey={issue.key} title={issue.title} openIssue={openIssue} />
                  <small>{issue.assignee?.name || tr("weekly:unassigned")} · {issue.status} · {issue.due
                    ? tr("capacity:due") + " " + dateLabel(issue.due, week) : tr("weekly:noDue")}</small>
                  <small>{tr("weekly:colPlanned")} {hours(row.planned)}
                    {!!row.outsideGroupPlanned && <> · {tr(mine ? "weekly:otherPeopleAllocated" : "weekly:otherTeamAllocated")} {hours(row.outsideGroupPlanned)}</>}
                  </small>
                </div>
                <div className="weekly-reasons">
                  {reasons(row).map((label) => <span key={label} className="weekly-tag">{label}</span>)}
                  {!plannable && <small>{tr("weekly:planUnavailable")}</small>}
                </div>
                <button type="button" disabled={!plannable} onClick={() => onPlan(issue, row.shortage, row.outsideGroupPlanned)}
                  aria-label={tr("weekly:planIssue") + " " + issue.key}>
                  <Plus aria-hidden="true" />{tr("weekly:planIssue")}
                </button>
              </li>
            );
          })}
        </ul>
        {pages}
      </div>
      {children && <div hidden={!risks}>{children}</div>}
    </section>
  );
}
