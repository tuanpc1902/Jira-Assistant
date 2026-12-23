import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { tr } from './i18n';
import { day, type User } from './model';
import { available, bookedLookup, level, percent, type Allocation, type Member } from '../shared/capacity';
import { dayLoad } from './capacitySelectors';
import { dayLabel, hours, MemberAvatar, weekdayLabel } from './capacityUi';

const c = (key: string) => tr('capacity:' + key);
// Issue keys shown per person before the rest is folded behind a "+n" button.
const issueLimit = 4;

export function CapacityPeopleView({ members, fullMemberRows, rows, weekDays, busy, blocked, user, openMember, openIssue, openDay }: {
  members: Member[];
  fullMemberRows: Allocation[];
  rows: Allocation[];
  weekDays: string[];
  busy: boolean;
  blocked: boolean;
  user: User | null;
  openMember: (member: Member) => void;
  openIssue: (key: string) => void;
  openDay: (member: string, date: string) => void;
}) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const today = day(Date.now());
  const booked = bookedLookup(fullMemberRows);
  const issuesByMember = new Map<string, Set<string>>();
  for (const a of rows) {
    const keys = issuesByMember.get(a.member);
    if (keys) keys.add(a.issue);
    else issuesByMember.set(a.member, new Set([a.issue]));
  }
  return (
    <section className="workspace-card cp-people" aria-label={c('people')}>
      <div className="cp-people-head" aria-hidden="true">
        <span>{c('person')}</span>
        <span>{c('weekLoad')}</span>
        <div className="cp-person-days">
          {weekDays.map((d) => (
            <span key={d} className={d === today ? 'cp-today' : undefined}>{weekdayLabel(d)}<b>{dayLabel(d)}</b></span>
          ))}
        </div>
        <span>{c('weekIssues')}</span>
      </div>
      {members.map((m) => {
        const used = booked(m.id);
        const cap = weekDays.reduce((n, d) => n + available(m, d), 0);
        const weekly = level(used, cap);
        // One overloaded day marks the person even when the week as a whole still has room.
        const overDays = weekDays.filter((d) => booked(m.id, d) > available(m, d)).length;
        const keys = [...(issuesByMember.get(m.id) ?? [])];
        const shown = expanded.includes(m.id) || keys.length <= issueLimit ? keys : keys.slice(0, issueLimit - 1);
        return (
          <article key={m.id} className={`cp-person cp-${overDays ? 'over' : weekly}`}>
            <div className="cp-person-who">
              <MemberAvatar value={m} />
              <div>
                <strong>{m.name}</strong>
                <small>{m.group || c('noGroup')}</small>
              </div>
            </div>
            <div className="cp-person-load">
              <div>
                <strong>{percent(used, cap)}</strong>
                <span>{hours(used)} / {hours(cap)}</span>
              </div>
              <div className={`cp-track cp-${weekly}`}>
                <i style={{ width: `${cap ? Math.min(100, (used / cap) * 100) : used ? 100 : 0}%` }} />
              </div>
              <div>
                <small className="cp-person-state">{overDays ? c('overDays').replace('{n}', String(overDays)) : c(weekly)}</small>
                {used !== cap && <small>{used > cap ? c('excess') : c('available')}: {hours(Math.abs(cap - used))}</small>}
              </div>
            </div>
            <div className="cp-person-days">
              {weekDays.map((d) => {
                const minutes = booked(m.id, d);
                const { capacity, state } = dayLoad(m, d, minutes);
                const reason = m.exceptions[d]?.reason;
                const label = `${weekdayLabel(d)} ${dayLabel(d)}: ${hours(minutes)} / ${hours(capacity)} · ${c(state)}${reason ? ` · ${reason}` : ''}`;
                return (
                  <button
                    key={d}
                    type="button"
                    className={`cp-${state}`}
                    title={`${label}. ${c('openSchedule')}`}
                    aria-label={`${label}. ${c('openSchedule')}`}
                    disabled={busy || blocked}
                    onClick={() => openDay(m.id, d)}
                  >
                    <span>{weekdayLabel(d)}</span>
                    <strong>{minutes || capacity ? hours(minutes) : '-'}</strong>
                  </button>
                );
              })}
            </div>
            <div className="cp-person-issues">
              {shown.map((key) => (
                <button type="button" className="cp-issue-link" key={key} disabled={!user} title={c('open')} onClick={() => openIssue(key)}>
                  {key}
                </button>
              ))}
              {shown.length < keys.length && (
                <button
                  type="button"
                  className="cp-issue-link"
                  aria-label={c('moreIssues').replace('{n}', String(keys.length - shown.length))}
                  onClick={() => setExpanded((ids) => [...ids, m.id])}
                >
                  +{keys.length - shown.length}
                </button>
              )}
              {!keys.length && <small>{c('noWeekIssues')}</small>}
            </div>
            <button
              type="button"
              className="icon cp-person-edit"
              title={c('rename')}
              aria-label={`${c('rename')} · ${m.name}`}
              disabled={busy || blocked}
              onClick={() => openMember(m)}
            >
              <Pencil />
            </button>
          </article>
        );
      })}
    </section>
  );
}
