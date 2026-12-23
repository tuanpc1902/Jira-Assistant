import { Plus } from 'lucide-react';
import { tr } from './i18n';
import { day, type User } from './model';
import type { CapacityIssue, Plan } from '../shared/capacity';
import { issueAttention } from './capacitySelectors';
import { dateLabel, hours } from './capacityUi';

const c = (key: string) => tr('capacity:' + key);
const urgent = new Set(['plannedLate', 'overDay']);

export function CapacityWorkView({ visibleIssues, overloaded, plan, week, empty, busy, blocked, user, openIssue, addAllocation }: {
  visibleIssues: CapacityIssue[];
  overloaded: Set<string>;
  plan: Plan;
  week: string;
  empty: string;
  busy: boolean;
  blocked: boolean;
  user: User | null;
  openIssue: (key: string) => void;
  addAllocation: (issue?: string, person?: string, date?: string) => void;
}) {
  const today = day(Date.now());
  const futureByIssue = new Map<string, Plan['allocations']>();
  for (const a of plan.allocations) {
    if (a.date < week) continue;
    const list = futureByIssue.get(a.issue);
    if (list) list.push(a);
    else futureByIssue.set(a.issue, [a]);
  }
  return (
    <section className="workspace-card cp-work">
      <p className="cp-view-note">{c('workHelp')}</p>
      {visibleIssues.length ? (
        <div className="cp-scroll" tabIndex={0} role="region" aria-label={c('work')}>
          <table className="cp-matrix">
            <thead>
              <tr>
                <th>{c('issue')}</th>
                <th>{c('status')}</th>
                <th>{c('person')}</th>
                <th className="cp-number">{c('jiraRemaining')}</th>
                <th className="cp-number">{c('planned')}</th>
                <th className="cp-number">{c('remaining')}</th>
                <th>{c('due')}</th>
                <th>{c('attention')}</th>
                <th aria-label={c('add')} />
              </tr>
            </thead>
            <tbody>
              {visibleIssues.map((i) => {
                const future = futureByIssue.get(i.key) ?? [];
                const planned = future.reduce((sum, row) => sum + row.minutes, 0);
                const left = i.remaining === null ? null : Math.max(0, i.remaining - planned);
                const overdue = !!i.due && i.due < today && i.category !== 'done';
                return (
                  <tr key={i.key}>
                    <th scope="row">
                      <button type="button" className="plain cp-ticket" disabled={!user} title={c('open')} onClick={() => openIssue(i.key)}>
                        <b>{i.key}</b> {i.title}
                      </button>
                      {/* Takes over from the status and person columns when the page is narrow. */}
                      <small className="cp-ticket-meta">{[i.status, i.assignee?.name].filter(Boolean).join(' · ')}</small>
                    </th>
                    <td>{i.status}</td>
                    <td>{i.assignee?.name || '-'}</td>
                    <td className="cp-number">{i.remaining === null ? '-' : hours(i.remaining)}</td>
                    <td className="cp-number">{planned ? hours(planned) : '-'}</td>
                    <td className="cp-number"><strong>{left === null ? '-' : hours(left)}</strong></td>
                    <td className={overdue ? 'cp-overdue' : undefined}>
                      {i.due ? dateLabel(i.due, week) : '-'}
                      {overdue && <small>{c('overdue')}</small>}
                    </td>
                    <td>
                      <div className="cp-flags">
                        {issueAttention(i, future, overloaded.has(i.key)).map((reason) => (
                          <span key={reason} className={urgent.has(reason) ? 'cp-flag cp-over' : 'cp-flag'}>{c(reason)}</span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="icon"
                        title={c('add')}
                        aria-label={`${c('add')} · ${i.key}`}
                        disabled={busy || blocked || !plan.members.length}
                        onClick={() => addAllocation(i.key, i.assignee?.id)}
                      >
                        <Plus />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="cp-view-empty">{empty}</p>}
    </section>
  );
}
