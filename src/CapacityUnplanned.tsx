import { useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import { tr } from './i18n';
import type { User } from './model';
import type { CapacityIssue } from '../shared/capacity';
import { dateLabel, hours } from './capacityUi';

const c = (key: string) => tr('capacity:' + key);

export function CapacityUnplanned({ unplanned, latePlanned, week, busy, blocked, memberCount, view, user, onSuggest, addAllocation, openIssue }: {
  unplanned: Array<CapacityIssue & { left: number | null }>;
  latePlanned: CapacityIssue[];
  week: string;
  busy: boolean;
  blocked: boolean;
  memberCount: number;
  view: 'people' | 'work' | 'heatmap' | 'schedule';
  user: User | null;
  onSuggest: () => void;
  addAllocation: (issue?: string, person?: string, date?: string) => void;
  openIssue: (key: string) => void;
}) {
  const locked = busy || blocked || !memberCount;
  // Open beside Schedule and closed under the other views, until the person toggles it. Beside
  // Schedule on a wide page, closing it leaves a narrow strip on the right so the days get the room.
  const [scheduleOpen, setScheduleOpen] = useState(true);
  const [otherOpen, setOtherOpen] = useState(false);
  const schedule = view === 'schedule';
  return (
    <details
      className="workspace-card cp-unplanned"
      open={schedule ? scheduleOpen : otherOpen}
      onToggle={(event) => (schedule ? setScheduleOpen : setOtherOpen)(event.currentTarget.open)}
    >
      <summary title={c('unplanned')}>
        {c('unplanned')} ({unplanned.length})
        {!!latePlanned.length && <span className="cp-flag cp-over">{c('plannedLate')} ({latePlanned.length})</span>}
        <ChevronDown className="dropdown-chevron" aria-hidden="true" />
      </summary>
      <div className="cp-unplanned-bar">
        <p className="cp-view-note">{c('unplannedHelp')}</p>
        <button type="button" disabled={locked || !unplanned.length} onClick={onSuggest}><Sparkles />{c('suggestSchedule')}</button>
      </div>
      {unplanned.length ? (
        <ul className="cp-unplanned-list">
          {unplanned.map((i) => (
            <li key={i.key}>
              <div>
                <button type="button" className="plain cp-ticket" disabled={!user} title={c('open')} onClick={() => openIssue(i.key)}>
                  <b>{i.key}</b> {i.title}
                </button>
                <small>{i.assignee?.name || c('unassigned')} · {i.status} · {i.left === null ? c('unknown') : hours(i.left)}</small>
              </div>
              <button type="button" aria-label={`${c('assign')} · ${i.key}`} disabled={locked} onClick={() => addAllocation(i.key, i.assignee?.id)}>
                {c('assign')}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="cp-view-empty">{c('allPlanned')}</p>}
      {!!latePlanned.length && (
        <>
          <h3>{c('plannedLate')}</h3>
          <ul className="cp-unplanned-list">
            {latePlanned.map((issue) => (
              <li key={issue.key}>
                <button type="button" className="plain cp-ticket" disabled={!user} title={c('open')} onClick={() => openIssue(issue.key)}>
                  <b>{issue.key}</b> {issue.title}
                </button>
                <small>{c('due')} {dateLabel(issue.due, week)}</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
