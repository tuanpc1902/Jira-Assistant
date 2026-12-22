import { Fragment, useRef, type Dispatch, type SetStateAction } from 'react';
import { Plus } from 'lucide-react';
import { tr, language } from './i18n';
import { day, monday, type User } from './model';
import { available, bookedLookup, level, type Allocation, type CapacityIssue, type Member, type Plan } from '../shared/capacity';
import { Legend, MemberAvatar } from './capacityUi';

const c = (key: string) => tr('capacity:' + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;

export function CapacityScheduleView({ plan, members, weekDays, fullMemberRows, rows, issueMap, busy, blocked, user, setWeek, move, editAllocation, openIssue, addAllocation, zoom, setZoom, collapsedGroups, setCollapsedGroups }: {
  plan: Plan;
  members: Member[];
  weekDays: string[];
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
}) {
  const timeline = useRef<HTMLDivElement>(null);
  const booked = bookedLookup(fullMemberRows);
  return (

        <section className="workspace-card cp-schedule">
          <div className="cp-panel-head">
            <h2>{c('schedule')}</h2>
            <label>
              {c('zoom')}
              <input
                aria-label={c('zoom')}
                type="range"
                min="140"
                max="320"
                step="10"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </label>
            <button
              onClick={() => {
                setWeek(monday(day(Date.now())));
                if (timeline.current)
                  timeline.current.scrollLeft = Math.max(
                    0,
                    ((new Date().getDay() + 6) % 7) * zoom,
                  );
              }}
            >
              {c('recenter')}
            </button>
          </div>
          <p className="muted cp-hint">{c('drop')}</p>
          <div
            className="cp-timeline"
            ref={timeline}
            tabIndex={0}
            role="region"
            aria-label={c('schedule')}
          >
            <table
              style={{
                width: `calc(var(--cp-person-width, 220px) + ${7 * zoom}px)`,
                tableLayout: 'fixed',
              }}
            >
              <colgroup>
                <col style={{ width: 'var(--cp-person-width, 220px)' }} />
                {weekDays.map((d) => (
                  <col key={d} style={{ width: zoom }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th>{c('person')}</th>
                  {weekDays.map((d) => (
                    <th
                      key={d}
                      className={d === day(Date.now()) ? 'cp-today' : ''}
                    >
                      <strong>
                        {new Date(d + 'T12:00:00').toLocaleDateString(
                          language,
                          { weekday: 'short', month: 'short', day: 'numeric' },
                        )}
                      </strong>
                      {d === day(Date.now()) && (
                        <small>{tr('calendar:today')}</small>
                      )}
                      {plan.milestones
                        .filter((m) => m.date === d)
                        .map((m) => (
                          <span key={m.id} className="cp-milestone">
                            {m.kind}: {m.name}
                          </span>
                        ))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...members]
                  .sort(
                    (a, b) =>
                      a.group.localeCompare(b.group) ||
                      a.name.localeCompare(b.name),
                  )
                  .map((m, index, sorted) => (
                    <Fragment key={m.id}>
                      {(index === 0 || sorted[index - 1].group !== m.group) && (
                        <tr className="cp-group-row">
                          <th colSpan={8}>
                            <button
                              aria-expanded={!collapsedGroups.includes(m.group)}
                              onClick={() =>
                                setCollapsedGroups(
                                  collapsedGroups.includes(m.group)
                                    ? collapsedGroups.filter(
                                        (g) => g !== m.group,
                                      )
                                    : [...collapsedGroups, m.group],
                                )
                              }
                            >
                              {collapsedGroups.includes(m.group) ? '▸' : '▾'}{' '}
                              {m.group || c('people')} ·{' '}
                              {
                                sorted.filter(
                                  (person) => person.group === m.group,
                                ).length
                              }
                            </button>
                          </th>
                        </tr>
                      )}
                      <tr hidden={collapsedGroups.includes(m.group)}>
                        <th scope="row">
                          <span className="cp-member-identity"><MemberAvatar value={m} small /><strong>{m.name}</strong></span>
                          <small>{m.group}</small>
                          <span>
                            {hours(booked(m.id))} /{' '}
                            {hours(
                              weekDays.reduce((n, d) => n + available(m, d), 0),
                            )}
                          </span>
                        </th>
                        {weekDays.map((d) => (
                          <td
                            key={d}
                            className={d === day(Date.now()) ? 'cp-today' : ''}
                            onDragOver={(e) => {
                              if (!busy && !blocked) e.preventDefault();
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              move(
                                e.dataTransfer.getData(
                                  'application/x-capacity-allocation',
                                ),
                                m.id,
                                d,
                              );
                            }}
                          >
                            <div
                              className={`cp-day-total cp-${level(booked(m.id, d), available(m, d))}`}
                            >
                              {hours(booked(m.id, d))} /{' '}
                              {hours(available(m, d))}
                              {m.exceptions[d] && (
                                <small>
                                  {m.exceptions[d].reason || c('leave')}
                                </small>
                              )}
                            </div>
                            {rows
                              .filter((a) => a.member === m.id && a.date === d)
                              .map((a) => {
                                const i = issueMap.get(a.issue);
                                return (
                                  <article
                                    key={a.id}
                                    className={`cp-allocation${i?.due && a.date > i.due ? ' cp-late' : ''}`}
                                    draggable={!busy && !blocked}
                                    onDragStart={(e) =>
                                      e.dataTransfer.setData(
                                        'application/x-capacity-allocation',
                                        a.id,
                                      )
                                    }
                                  >
                                    <button
                                      className="cp-card-title"
                                      disabled={busy || blocked}
                                      onClick={() => editAllocation(a)}
                                    >
                                      <strong>
                                        {a.issue} · {hours(a.minutes)}
                                      </strong>
                                      <span>{i?.title || a.issue}</span>
                                    </button>
                                    <small>
                                      {i?.status || '-'}
                                      {i?.due ? ` · ${c('due')}: ${i.due}` : ''}
                                    </small>
                                    {i?.versions.length ? (
                                      <small>{i.versions.join(', ')}</small>
                                    ) : null}
                                    {i?.start && (
                                      <small>
                                        {c('start')}: {i.start}
                                      </small>
                                    )}
                                    {a.note && <p>{a.note}</p>}
                                    <div className="cp-card-actions">
                                      <button
                                        disabled={busy || blocked}
                                        onClick={() => editAllocation(a)}
                                      >
                                        {c('edit')}
                                      </button>
                                      <button
                                        disabled={!user}
                                        onClick={() => openIssue(a.issue)}
                                      >
                                        {c('open')}
                                      </button>
                                    </div>
                                  </article>
                                );
                              })}
                            <button
                              className="cp-add-cell"
                              aria-label={`${c('add')} · ${m.name} · ${d}`}
                              disabled={busy || blocked}
                              onClick={() => addAllocation('', m.id, d)}
                            >
                              <Plus />
                            </button>
                          </td>
                        ))}
                      </tr>
                    </Fragment>
                  ))}
              </tbody>
            </table>
          </div>
          <Legend />
        </section>
      
  );
}
