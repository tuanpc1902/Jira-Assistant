import { tr } from './i18n';
import type { User } from './model';
import type { CapacityIssue, Plan } from '../shared/capacity';

const c = (key: string) => tr('capacity:' + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;

export function CapacityWorkView({ visibleIssues, plan, week, user, openIssue, addAllocation }: {
  visibleIssues: CapacityIssue[];
  plan: Plan;
  week: string;
  user: User | null;
  openIssue: (key: string) => void;
  addAllocation: (issue?: string, person?: string, date?: string) => void;
}) {
  const futureByIssue = new Map<string, Plan['allocations']>();
  for (const a of plan.allocations) {
    if (a.date < week) continue;
    const list = futureByIssue.get(a.issue);
    if (list) list.push(a);
    else futureByIssue.set(a.issue, [a]);
  }
  return (
<section className="workspace-card cp-work">
        <h2>{c('work')}</h2>
        <p className="muted">{c('workHelp')}</p>
        <div className="cp-matrix-scroll" tabIndex={0} role="region" aria-label={c('work')}>
          <table className="cp-matrix">
            <thead><tr><th>{c('issue')}</th><th>{c('status')}</th><th>{c('person')}</th><th>{c('jiraRemaining')}</th><th>{c('planned')}</th><th>{c('shortage')}</th><th>{c('due')}</th><th>{c('attention')}</th><th>{c('add')}</th></tr></thead>
            <tbody>{visibleIssues.map((i) => {
              const future = futureByIssue.get(i.key) ?? [];
              const planned = future.reduce((sum, row) => sum + row.minutes, 0);
              const short = i.remaining === null ? null : Math.max(0, i.remaining - planned);
              const late = !!i.due && future.some((row) => row.date > i.due);
              const warning = i.category === 'done' ? '' : i.remaining === null ? c('unknown') : late ? c('plannedLate') : short ? c('needsAllocation') : !i.assignee ? c('unassigned') : '';
              return <tr key={i.key}><th scope="row"><button type="button" className="plain" disabled={!user} onClick={() => openIssue(i.key)}>{i.key} · {i.title}</button></th><td>{i.status}</td><td>{i.assignee?.name || c('unassigned')}</td><td>{i.remaining === null ? c('unknown') : hours(i.remaining)}</td><td>{hours(planned)}</td><td>{short === null ? '-' : hours(short)}</td><td>{i.due || '-'}</td><td>{warning || '-'}</td><td><button type="button" disabled={!plan.members.length} onClick={() => addAllocation(i.key, i.assignee?.id)}>{c('add')}</button></td></tr>;
            })}</tbody>
          </table>
        </div>
      </section>
  );
}
