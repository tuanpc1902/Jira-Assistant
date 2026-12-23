import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch, type SetStateAction } from 'react';
import { CalendarCheck, ChevronDown, ExternalLink, Plus } from 'lucide-react';
import { tr } from './i18n';
import { day, monday, type User } from './model';
import { available, bookedLookup, type Allocation, type CapacityIssue, type Member, type Plan } from '../shared/capacity';
import { dayLoad } from './capacitySelectors';
import { dateLabel, dayLabel, hours, Legend, MemberAvatar, weekdayLabel } from './capacityUi';
import { buildTimeline } from './capacityTimeline';
import { JiraTimelineMissing, JiraTimelineRows } from './CapacityJiraTimeline';

const c = (key: string) => tr('capacity:' + key);
const dragType = 'application/x-capacity-allocation';
export type ScheduleTarget = { member: string; date: string };
/** `plan` shows local allocations; `jira` places tickets from Start date, Man days and Dev Due Date. */
export type ScheduleMode = 'plan' | 'jira';

export function CapacityScheduleView({ plan, members, weekDays, idleDays, fullMemberRows, rows, issueMap, busy, blocked, user, setWeek, move, editAllocation, openIssue, addAllocation, zoom, setZoom, collapsedGroups, setCollapsedGroups, target, onTargetShown, mode, setMode, issues, visibleIssues }: {
  plan: Plan;
  members: Member[];
  weekDays: string[];
  idleDays: Set<string>;
  fullMemberRows: Allocation[];
  rows: Allocation[];
  issueMap: Map<string, CapacityIssue>;
  busy: boolean;
  blocked: boolean;
  user: User | null;
  setWeek: (week: string) => void;
  move: (id: string, target: string, date: string) => void;
  editAllocation: (allocation: Allocation) => void;
  openIssue: (key: string) => void;
  addAllocation: (issue?: string, person?: string, date?: string) => void;
  zoom: number;
  setZoom: Dispatch<SetStateAction<number>>;
  collapsedGroups: string[];
  setCollapsedGroups: Dispatch<SetStateAction<string[]>>;
  target: ScheduleTarget | null;
  onTargetShown: () => void;
  mode: ScheduleMode;
  setMode: (mode: ScheduleMode) => void;
  issues: CapacityIssue[];
  visibleIssues: CapacityIssue[];
}) {
  const scroller = useRef<HTMLDivElement>(null);
  // Counts requests to show today, so the scroll runs after the current week has rendered.
  const [centerToday, setCenterToday] = useState(0);
  const today = day(Date.now());
  const locked = busy || blocked;
  const booked = bookedLookup(fullMemberRows);
  const cellRows = new Map<string, Allocation[]>();
  for (const a of rows) {
    const key = `${a.member}|${a.date}`;
    const list = cellRows.get(key);
    if (list) list.push(a);
    else cellRows.set(key, [a]);
  }
  const sorted = [...members].sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  const jira = mode === 'jira';
  const timeline = useMemo(
    () => (jira ? buildTimeline(issues, new Set(visibleIssues.map((issue) => issue.key)), members, weekDays) : null),
    [jira, issues, visibleIssues, members, weekDays],
  );

  // On open and on request, bring today's column next to the names. A week that already shows
  // today stays put, so Monday does not slide out of sight when the table is only slightly too wide.
  useEffect(() => {
    const area = scroller.current;
    const person = area?.querySelector<HTMLElement>('thead th');
    const head = area?.querySelector<HTMLElement>('thead .cp-today');
    if (!area || !person || !head) return;
    const start = head.offsetLeft - person.offsetWidth;
    const inSight = start >= area.scrollLeft && head.offsetLeft + head.offsetWidth <= area.scrollLeft + area.clientWidth;
    if (!inSight) area.scrollLeft = start;
  }, [centerToday]);
  useEffect(() => {
    if (!target) return;
    // A day cell to open belongs to the plan; the effect runs again once that mode is shown.
    if (jira) {
      setMode('plan');
      return;
    }
    const cells = scroller.current?.querySelectorAll<HTMLElement>('td[data-cell]') ?? [];
    const cell = [...cells].find((item) => item.dataset.cell === `${target.member}|${target.date}`);
    cell?.scrollIntoView({ block: 'center', inline: 'center' });
    cell?.querySelector('button')?.focus({ preventScroll: true });
    onTargetShown();
  }, [target, onTargetShown, jira, setMode]);

  return (
    <section className="workspace-card cp-schedule">
      <div className="cp-view-bar">
        <p className="cp-view-note">{jira ? c('jiraNote') : c('drop')}</p>
        <div className="cp-schedule-mode" role="group" aria-label={c('scheduleMode')}>
          <button type="button" aria-pressed={!jira} onClick={() => setMode('plan')}>{c('scheduleModePlan')}</button>
          <button type="button" aria-pressed={jira} onClick={() => setMode('jira')}>{c('scheduleModeJira')}</button>
        </div>
        <label className="cp-inline-field">
          {c('zoom')}
          <input aria-label={c('zoom')} type="range" min="0" max="200" step="10" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
        <button type="button" onClick={() => { setWeek(monday(today)); setCenterToday((n) => n + 1); }}>
          <CalendarCheck />{c('recenter')}
        </button>
      </div>
      <div className="cp-scroll cp-timeline" ref={scroller} tabIndex={0} role="region" aria-label={c('schedule')}>
        <table style={{ '--cp-work-days': weekDays.length - idleDays.size, '--cp-idle-days': idleDays.size, '--cp-day-extra': `${zoom}px` } as CSSProperties}>
          <colgroup>
            <col className="cp-col-person" />
            {weekDays.map((d) => <col key={d} className={idleDays.has(d) ? 'cp-col-idle' : undefined} />)}
          </colgroup>
          <thead>
            <tr>
              <th>{c('person')}</th>
              {weekDays.map((d) => (
                <th key={d} className={d === today ? 'cp-today' : undefined}>
                  {weekdayLabel(d)} <b>{dayLabel(d)}</b>
                  {d === today && <small>{tr('calendar:today')}</small>}
                  {plan.milestones.filter((m) => m.date === d).map((m) => (
                    <span key={m.id} className="cp-milestone" title={`${m.kind}: ${m.name}`}>
                      {/* "Release: Release 2026.12" would spend the narrow column on repeating the kind. */}
                      {m.name.toLowerCase().includes(m.kind.toLowerCase()) ? m.name : `${m.kind}: ${m.name}`}
                    </span>
                  ))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((m, index) => {
              const closed = collapsedGroups.includes(m.group);
              const groupRow = (index === 0 || sorted[index - 1].group !== m.group) && (
                    <tr className="cp-group-row">
                      <th colSpan={8}>
                        <button
                          type="button"
                          aria-expanded={!closed}
                          onClick={() => setCollapsedGroups(closed ? collapsedGroups.filter((g) => g !== m.group) : [...collapsedGroups, m.group])}
                        >
                          <ChevronDown aria-hidden="true" />
                          {m.group || c('noGroup')} ({sorted.filter((person) => person.group === m.group).length})
                        </button>
                      </th>
                    </tr>
              );
              if (timeline) {
                return (
                  <JiraTimelineRows key={m.id} member={m} row={timeline.byMember.get(m.id)} weekDays={weekDays} today={today} closed={closed} groupRow={groupRow} user={user} openIssue={openIssue} />
                );
              }
              return (
                <Fragment key={m.id}>
                  {groupRow}
                  <tr hidden={closed}>
                    <th scope="row">
                      <span className="cp-member-identity">
                        <MemberAvatar value={m} small />
                        <span>
                          <strong>{m.name}</strong>
                          <small>{hours(booked(m.id))} / {hours(weekDays.reduce((n, d) => n + available(m, d), 0))}</small>
                        </span>
                      </span>
                    </th>
                    {weekDays.map((d) => {
                      const used = booked(m.id, d);
                      const { capacity, reduced, state } = dayLoad(m, d, used);
                      const exception = m.exceptions[d];
                      const reason = exception ? exception.reason || (reduced ? c('leave') : '') : '';
                      return (
                        <td
                          key={d}
                          data-cell={`${m.id}|${d}`}
                          className={d === today ? 'cp-today' : undefined}
                          onDragOver={(e) => {
                            if (locked) return;
                            e.preventDefault();
                            e.currentTarget.dataset.drop = 'true';
                          }}
                          onDragLeave={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) delete e.currentTarget.dataset.drop;
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            delete e.currentTarget.dataset.drop;
                            move(e.dataTransfer.getData(dragType), m.id, d);
                          }}
                        >
                          <div className={`cp-day-total cp-${state}${reduced ? ' cp-reduced' : ''}`} title={`${hours(used)} / ${hours(capacity)} · ${c(state)}${reason ? ` · ${reason}` : ''}`}>
                            {used || capacity ? `${hours(used)} / ${hours(capacity)}` : !reason && '-'}
                            {reason && <small>{reason}</small>}
                          </div>
                          {(cellRows.get(`${m.id}|${d}`) ?? []).map((a) => {
                            const i = issueMap.get(a.issue);
                            const late = !!i?.due && a.date > i.due;
                            return (
                              <article
                                key={a.id}
                                className={`cp-allocation${late ? ' cp-late' : ''}`}
                                draggable={!locked}
                                onDragStart={(e) => e.dataTransfer.setData(dragType, a.id)}
                              >
                                <button type="button" className="cp-card-title" disabled={locked} title={c('editAllocation')} onClick={() => editAllocation(a)}>
                                  <strong>{a.issue}</strong>
                                  <span className="cp-card-name"><b>{hours(a.minutes)}</b> {i?.title}</span>
                                </button>
                                <small>
                                  {i?.status || '-'}
                                  {i?.start && ` · ${c('start')} ${dateLabel(i.start, d)}`}
                                  {i?.due && !late && ` · ${c('due')} ${dateLabel(i.due, d)}`}
                                  {!!i?.versions.length && ` · ${i.versions.join(', ')}`}
                                </small>
                                {late && <small className="cp-overdue">{c('plannedLate')} {dateLabel(i.due, d)}</small>}
                                {a.note && <p>{a.note}</p>}
                                <button type="button" className="icon cp-card-open" title={c('open')} aria-label={`${c('open')} · ${a.issue}`} disabled={!user} onClick={() => openIssue(a.issue)}>
                                  <ExternalLink />
                                </button>
                              </article>
                            );
                          })}
                          <button
                            type="button"
                            className="cp-add-cell"
                            title={c('add')}
                            aria-label={`${c('add')} · ${m.name} · ${weekdayLabel(d)} ${dayLabel(d)}`}
                            disabled={locked}
                            onClick={() => addAllocation('', m.id, d)}
                          >
                            <Plus />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {timeline && <JiraTimelineMissing items={timeline.missing} names={new Map(members.map((m) => [m.id, m.name]))} />}
      <Legend />
    </section>
  );
}
