import { type ReactNode } from "react";
import { ArrowRight, CalendarClock, ClipboardList, Flag, Plus } from "lucide-react";
import type { Allocation, CapacityIssue, Milestone } from "../shared/capacity";
import { weeklySlots, type weeklyPrepQueue, type WeeklyDay, type WeeklySummary } from "../shared/weeklyPlanning";
import { dateLabel, dayLabel } from "./capacityUi";
import { tr } from "./i18n";
import { fmt } from "./model";
import { WeeklyHoursStatus, WeeklyLoadHours, LoggedTime, type WeeklyTime } from "./WeeklyHours";
import { fullDay, hours, WeeklyIssue, type OpenWeeklyIssue, type PlanIssue, useWeeklyPage } from "./weeklyUi";

type Queue = ReturnType<typeof weeklyPrepQueue>;
type Candidate = { issue: CapacityIssue; shortage: number };

function DaySuggestions({ candidates, day, openIssue, onPlan, prepare }: {
  candidates: Candidate[];
  day: WeeklyDay;
  openIssue: OpenWeeklyIssue;
  onPlan: PlanIssue;
  prepare: () => void;
}) {
  return (
    <section className="workspace-card weekly-suitable">
      <div className="weekly-section-head">
        <h3>{tr("weekly:forThisDay")}</h3>
        <span className="weekly-tag">{tr("weekly:free").replace("{time}", hours(day.gap))}</span>
      </div>
      {candidates.length ? (
        <ul>
          {candidates.map(({ issue, shortage }) => {
            const proposed = hours(Math.min(day.gap, shortage));
            return (
              <li key={issue.key}>
                <div>
                  <WeeklyIssue issueKey={issue.key} title={issue.title} openIssue={openIssue} />
                  <small>{tr("weekly:shortage")} {hours(shortage)} · {issue.due
                    ? `${tr("capacity:due")} ${dateLabel(issue.due, day.date)}` : tr("weekly:noDue")}</small>
                </div>
                <button type="button" aria-label={`${tr("weekly:planIssue")} ${issue.key} · ${proposed} · ${fullDay(day.date)}`}
                  title={tr("weekly:planIssue")} onClick={() => onPlan(issue, shortage)}>
                  <Plus aria-hidden="true" />{proposed}
                </button>
              </li>
            );
          })}
        </ul>
      ) : <p className="muted">{tr("weekly:noSuitable")}</p>}
      <button type="button" className="plain" onClick={prepare}>{tr("weekly:queueTitle")}<ArrowRight aria-hidden="true" /></button>
    </section>
  );
}

function MemberLoads({ day }: { day: WeeklyDay }) {
  const sorted = [...day.loads].sort((a, b) => b.excess - a.excess || b.gap - a.gap);
  const { shown, pages } = useWeeklyPage(sorted, day.date);
  return (
    <section className="workspace-card weekly-members">
      <h3>{tr("weekly:byPerson")} · {day.loads.length}</h3>
      <ul>
        {shown.map(({ member, capacity, allocated, excess, gap }) => (
          <li key={member.id}>
            <div><b>{member.name}</b><small>{member.exceptions[day.date]?.reason || member.group}</small></div>
            <div>{hours(allocated)} / {hours(capacity)}
              <small className={excess ? "weekly-danger" : ""}>{excess ? tr("weekly:over").replace("{time}", hours(excess))
                : gap ? tr("weekly:free").replace("{time}", hours(gap)) : tr(capacity ? "weekly:full" : "weekly:dayOff")}</small>
            </div>
          </li>
        ))}
      </ul>
      {pages}
    </section>
  );
}

export function WeeklyDays({ summary, week, today, date, mine, issues, milestones, queue, time,
  openDay, openIssue, onPlan, onMove, prepare, children }: {
  summary: WeeklySummary;
  week: string;
  today: string;
  date: string;
  mine: boolean;
  issues: Map<string, CapacityIssue>;
  milestones: Milestone[];
  queue: Queue | null;
  time: WeeklyTime;
  openDay: (date: string) => void;
  openIssue: OpenWeeklyIssue;
  onPlan: PlanIssue;
  onMove: (issue: CapacityIssue, allocation: Allocation) => void;
  prepare: () => void;
  children?: ReactNode;
}) {
  const row = time.rows.find((item) => item.day.date === date)!;
  const { day, entries } = row;
  const members = new Map(summary.members.map((member) => [member.id, member]));
  const exception = mine && summary.members[0].exceptions[date];
  const canFill = mine && day.gap > 0 && date >= today && queue !== null;
  const suitable: Candidate[] = [];
  if (canFill) {
    for (const { issue, shortage } of queue) {
      if (shortage && weeklySlots([day], today, issue).length) suitable.push({ issue, shortage });
      if (suitable.length === 3) break;
    }
  }
  const upcoming = milestones.filter((item) => summary.days.some((d) => d.date === item.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  const { shown, pages } = useWeeklyPage(entries, date);
  const hasAside = canFill || !mine || !!upcoming.length;
  return (
    <div className={`weekly-days${hasAside ? " has-aside" : ""}`}>
      <section className="workspace-card weekly-agenda">
        <div className="weekly-section-head">
          <div>
            <h2>{fullDay(date)}</h2>
            <p className="muted">{tr("weekly:allocated")} {hours(day.allocated)} / {hours(day.capacity)}
              {exception && <> · {exception.reason || tr("capacity:leave")}</>}
              {!!day.excess && <b className="weekly-danger"> · {tr("weekly:over").replace("{time}", hours(day.excess))}</b>}
            </p>
          </div>
          <div className="weekly-agenda-actions">
            {mine && <WeeklyLoadHours time={time} />}
            <button type="button" onClick={() => openDay(date)} aria-label={`${tr("weekly:openDay")} · ${fullDay(date)}`}>
              <ClipboardList aria-hidden="true" />{tr("weekly:openDay")}
            </button>
          </div>
        </div>
        {mine && <WeeklyHoursStatus time={time} />}
        {entries.length ? <>
          <div className="weekly-agenda-titles" data-mine={mine} aria-hidden="true">
            <span>{tr("weekly:work")}</span><span>{tr("calendar:planned")}</span>
            {mine && <><span>{tr("weekly:logged")}</span><span>{tr("weekly:shortDraft")}</span></>}
          </div>
          <ul className="weekly-entries">
            {shown.map((entry) => {
              const issue = issues.get(entry.key);
              return (
                <li key={entry.key} data-mine={mine}>
                  <div>
                    <WeeklyIssue issueKey={entry.key} title={issue?.title || entry.title || tr("daily:metadataMissing")} openIssue={openIssue} />
                    <small>
                      {!entry.planned && <span className="weekly-tag">{tr("weekly:unplanned")}</span>}
                      {issue?.status}
                      {issue?.due && <span className={issue.due < date && issue.category !== "done" ? "weekly-danger" : ""}>
                        {" · "}{tr("capacity:due")} {dateLabel(issue.due, week)}</span>}
                    </small>
                  </div>
                  <span className="weekly-value"><small>{tr("calendar:planned")}</small>{fmt(entry.planned)}</span>
                  {mine && <>
                    <span className="weekly-value"><small>{tr("weekly:logged")}</small>
                      <LoggedTime seconds={entry.logged} limited={time.limited} />
                    </span>
                    <span className="weekly-value"><small>{tr("weekly:shortDraft")}</small>{fmt(entry.draft)}</span>
                  </>}
                  {entry.allocations.map((item) => {
                    const movable = issue && issue.category !== "done" && date >= today &&
                      weeklySlots(summary.days, today, issue, item.member, item).length > 0;
                    const detail = !mine || entry.allocations.length > 1;
                    if (!movable && !detail && !item.note) return null;
                    return (
                      <div className="weekly-block" key={item.id}>
                        {detail && <span>{!mine && `${members.get(item.member)?.name} · `}{hours(item.minutes)}</span>}
                        {item.note && <span>{item.note}</span>}
                        {movable && (
                          <button type="button" className="plain" onClick={() => onMove(issue, item)}
                            aria-label={`${tr("weekly:move")} ${item.issue} · ${members.get(item.member)?.name} · ${hours(item.minutes)}`}>
                            <CalendarClock aria-hidden="true" />{tr("weekly:move")}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </li>
              );
            })}
          </ul>
          {pages}
        </> : <p className="weekly-empty">{tr(day.capacity ? "weekly:noDailyWork" : "weekly:dayOff")}</p>}
        {mine && (
          <div className="weekly-section-head weekly-actuals">
            <dl className="weekly-totals">
              <div><dt>{tr("weekly:logged")}</dt><dd><LoggedTime seconds={row.logged} limited={time.limited} /></dd></div>
              <div><dt>{tr("weekly:draftHours")}</dt><dd>{fmt(row.draft)}</dd></div>
            </dl>
          </div>
        )}
        {children}
      </section>
      {hasAside && <aside className="weekly-aside">
        {canFill && <DaySuggestions day={day} candidates={suitable} openIssue={openIssue} onPlan={onPlan} prepare={prepare} />}
        {!mine && <MemberLoads day={day} />}
        {!!upcoming.length && (
          <section className="workspace-card weekly-milestones">
            <h3><Flag aria-hidden="true" />{tr("weekly:milestones")}</h3>
            {upcoming.map((item) => <p key={item.id}><b>{dayLabel(item.date)}</b> {item.name}</p>)}
          </section>
        )}
      </aside>}
    </div>
  );
}
