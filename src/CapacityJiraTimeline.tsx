import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { tr } from './i18n';
import type { User } from './model';
import { available, type Member } from '../shared/capacity';
import { dayLoad } from './capacitySelectors';
import { hours, dateLabel, MemberAvatar } from './capacityUi';
import type { TimelineIssue, TimelineLaneItem, TimelineMember } from './capacityTimeline';

const c = (key: string) => tr('capacity:' + key);
const manDays = (value: number) => `${Number(value.toFixed(2))} ${c('jiraManDays')}`;

// Rows of one person in the Jira timeline: day totals first, then one row per lane of bars. A bar
// is a cell spanning the days it covers, so it lines up with the day columns and the zoom.
export function JiraTimelineRows({ member, row, weekDays, today, closed, groupRow, user, openIssue }: {
  member: Member;
  row: TimelineMember | undefined;
  weekDays: string[];
  today: string;
  closed: boolean;
  groupRow: ReactNode;
  user: User | null;
  openIssue: (key: string) => void;
}) {
  const lanes = row?.lanes ?? [];
  const load = (date: string) => row?.load.get(date) ?? 0;
  const total = weekDays.reduce((sum, date) => sum + load(date), 0);
  const capacity = weekDays.reduce((sum, date) => sum + available(member, date), 0);
  const todayClass = (date: string) => (date === today ? 'cp-today' : undefined);
  return (
    <>
      {groupRow}
      <tr hidden={closed} className="cp-jira-member">
        <th scope="row" rowSpan={1 + lanes.length}>
          <span className="cp-member-identity">
            <MemberAvatar value={member} small />
            <span>
              <strong>{member.name}</strong>
              <small>{hours(total)} / {hours(capacity)}</small>
            </span>
          </span>
        </th>
        {weekDays.map((d) => {
          const used = load(d);
          const { capacity: dayCapacity, reduced, state } = dayLoad(member, d, used);
          const exception = member.exceptions[d];
          const reason = exception ? exception.reason || (reduced ? c('leave') : '') : '';
          return (
            <td key={d} className={todayClass(d)}>
              <div className={`cp-day-total cp-${state}${reduced ? ' cp-reduced' : ''}`} title={`${hours(used)} / ${hours(dayCapacity)} · ${c(state)}${reason ? ` · ${reason}` : ''}`}>
                {used || dayCapacity ? `${hours(used)} / ${hours(dayCapacity)}` : !reason && '-'}
                {reason && <small>{reason}</small>}
              </div>
            </td>
          );
        })}
      </tr>
      {lanes.map((lane, index) => {
        const cells: ReactNode[] = [];
        let column = 0;
        for (const item of lane) {
          for (; column < item.first; column++) cells.push(<td key={weekDays[column]} className={todayClass(weekDays[column])} />);
          cells.push(
            <td key={item.bar.issue.key} colSpan={item.span} className="cp-jira-cell">
              <JiraBar item={item} week={weekDays[0]} user={user} openIssue={openIssue} />
            </td>,
          );
          column += item.span;
        }
        for (; column < weekDays.length; column++) cells.push(<td key={weekDays[column]} className={todayClass(weekDays[column])} />);
        return <tr key={index} hidden={closed} className="cp-jira-lane">{cells}</tr>;
      })}
    </>
  );
}

function JiraBar({ item, week, user, openIssue }: { item: TimelineLaneItem; week: string; user: User | null; openIssue: (key: string) => void }) {
  const { bar, before, after } = item;
  const { issue } = bar;
  const deadline = issue.devDue || issue.due;
  const late = bar.phase === 'development' && !!deadline && bar.to > deadline;
  const placement = bar.phase === 'development'
    ? `${c('start')} ${dateLabel(bar.from, week)} · ${manDays(issue.manDays ?? 0)}`
    : `${c('jiraDevDue')} ${dateLabel(bar.from, week)}`;
  const detail = [
    issue.status || '-',
    placement,
    ...(bar.phase === 'development' && issue.devDue ? [`${c('jiraDevDue')} ${dateLabel(issue.devDue, week)}`] : []),
    ...(issue.versions.length ? [issue.versions.join(', ')] : []),
  ].join(' · ');
  const classes = ['cp-jira-bar', `cp-jira-${bar.phase}`, before && 'cp-jira-before', after && 'cp-jira-after', late && 'cp-late'].filter(Boolean).join(' ');
  return (
    <article className={classes} title={`${issue.key} — ${issue.title}\n${detail}`}>
      <div className="cp-jira-body">
        <p className="cp-jira-head">
          <strong>{issue.key}</strong>
          <b>{hours(bar.minutes)}</b>
        </p>
        <span className="cp-card-name">{issue.title}</span>
        <small>{detail}</small>
        {late && <small className="cp-overdue">{c('jiraPastDue')} {dateLabel(deadline, week)}</small>}
      </div>
      <button type="button" className="icon cp-card-open" title={c('open')} aria-label={`${c('open')} · ${issue.key}`} disabled={!user} onClick={() => openIssue(issue.key)}>
        <ExternalLink />
      </button>
    </article>
  );
}

// Tickets of the people shown that their phase cannot place: listed so they are not silently lost.
export function JiraTimelineMissing({ items, names }: { items: TimelineIssue[]; names: Map<string, string> }) {
  if (!items.length) return null;
  return (
    <details className="cp-jira-missing">
      <summary>{c('jiraMissingTitle').replace('{{count}}', String(items.length))}</summary>
      <ul>
        {items.map((item) => (
          <li key={item.issue.key}>
            <strong>{item.issue.key}</strong>
            <span>{item.issue.title}</span>
            <small>{names.get(item.member) ?? item.member} · {item.issue.status || '-'} · {c('jiraMissing_' + item.missing)}</small>
          </li>
        ))}
      </ul>
    </details>
  );
}
