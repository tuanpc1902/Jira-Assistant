import { tr } from './i18n';
import type { User } from './model';
import type { CapacityIssue } from '../shared/capacity';

const c = (key: string) => tr('capacity:' + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;

export function CapacityUnplanned({ unplanned, latePlanned, busy, blocked, memberCount, view, user, onSuggest, addAllocation, openIssue }: {
  unplanned: Array<CapacityIssue & { left: number | null }>;
  latePlanned: CapacityIssue[];
  busy: boolean;
  blocked: boolean;
  memberCount: number;
  view: 'people' | 'work' | 'heatmap' | 'schedule';
  user: User | null;
  onSuggest: () => void;
  addAllocation: (issue?: string, person?: string, date?: string) => void;
  openIssue: (key: string) => void;
}) {
  return (
      <details
        className="workspace-card cp-unplanned"
        open={view === 'schedule'}
      >
        <summary>
          {c('unplanned')} ({unplanned.length}) · {c('plannedLate')} ({latePlanned.length})
        </summary>
        <div className="cp-unplanned-toolbar">
          <button type="button" disabled={busy || blocked || !unplanned.length || !memberCount} onClick={onSuggest}>{c('suggestSchedule')}</button>
        </div>
        <div className="cp-unplanned-list">
          {unplanned.length ? (
            unplanned.map((i) => (
              <article key={i.key}>
                <div>
                  <strong>
                    {i.key} · {i.title}
                  </strong>
                  <small>
                    {i.assignee?.name || '-'} · {i.status} ·{' '}
                    {i.left === null ? c('unknown') : hours(i.left)}
                  </small>
                </div>
                <button
                  disabled={busy || blocked || !memberCount}
                  onClick={() => {
                    addAllocation(i.key, i.assignee?.id);
                  }}
                >
                  {c('assign')}
                </button>
              </article>
            ))
          ) : (
            <p>{c('noData')}</p>
          )}
        </div>
        {!!latePlanned.length && <div className="cp-late-planned"><h3>{c('plannedLate')}</h3><ul>{latePlanned.map((issue) => <li key={issue.key}><button type="button" className="plain" disabled={!user} onClick={() => openIssue(issue.key)}>{issue.key} · {issue.title}</button><span>{c('due')}: {issue.due}</span></li>)}</ul></div>}
      </details>
  );
}
