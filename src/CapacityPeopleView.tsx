import { tr } from './i18n';
import type { User } from './model';
import { available, bookedLookup, level, percent, type Allocation, type Member } from '../shared/capacity';
import { MemberAvatar } from './capacityUi';

const c = (key: string) => tr('capacity:' + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;

export function CapacityPeopleView({ members, fullMemberRows, rows, weekDays, busy, blocked, user, openMember, openIssue, goToSchedule }: {
  members: Member[];
  fullMemberRows: Allocation[];
  rows: Allocation[];
  weekDays: string[];
  busy: boolean;
  blocked: boolean;
  user: User | null;
  openMember: (member: Member) => void;
  openIssue: (key: string) => void;
  goToSchedule: () => void;
}) {
  const booked = bookedLookup(fullMemberRows);
  const issuesByMember = new Map<string, Set<string>>();
  for (const a of rows) {
    const keys = issuesByMember.get(a.member);
    if (keys) keys.add(a.issue);
    else issuesByMember.set(a.member, new Set([a.issue]));
  }
  return (

        <div className="cp-people">
          {members.map((m) => {
            const used = booked(m.id),
              cap = weekDays.reduce((n, d) => n + available(m, d), 0);
            const status = weekDays.some(
              (d) => booked(m.id, d) > available(m, d),
            )
              ? 'over'
              : level(used, cap);
            return (
              <article key={m.id} className={`cp-person cp-${status}`}>
                <div className="cp-person-heading">
                  <MemberAvatar value={m} />
                  <div>
                    <strong>{m.name}</strong>
                    <small>
                      {m.group || '-'} · {c(status)}
                    </small>
                  </div>
                  <div className="cp-person-total">
                    <strong>{percent(used, cap)}</strong>
                    <small>
                      {hours(used)} / {hours(cap)}
                    </small>
                  </div>
                  <button
                    disabled={busy || blocked}
                    onClick={() => openMember(m)}
                  >
                    {c('edit')}
                  </button>
                </div>
                <div className="cp-track">
                  <i
                    style={{
                      width: `${cap ? Math.min(100, (used / cap) * 100) : used ? 100 : 0}%`,
                    }}
                  />
                </div>
                <div className="cp-person-footer">
                  <span>
                    {used > cap ? c('excess') : c('available')}:{' '}
                    {hours(Math.abs(cap - used))}
                  </span>
                  <div>
                    {[...(issuesByMember.get(m.id) ?? [])].map((key) => (
                      <button
                        className="cp-issue-link"
                        key={key}
                        disabled={!user}
                        onClick={() => openIssue(key)}
                      >
                        {key}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cp-person-days">
                  {weekDays.map((d) => (
                    <button
                      key={d}
                      title={`${d}: ${hours(booked(m.id, d))} / ${hours(available(m, d))}`}
                      className={`cp-${level(booked(m.id, d), available(m, d))}`}
                      disabled={busy || blocked}
                      onClick={() => {
                        goToSchedule();
                      }}
                    >
                      <span>{d.slice(5)}</span>
                      <strong>{hours(booked(m.id, d))}</strong>
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      
  );
}
