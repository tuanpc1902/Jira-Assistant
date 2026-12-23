import { ExternalLink } from 'lucide-react';
import { tr } from './i18n';
import type { Issue } from './model';
import { groupBoardIssues } from './issueBoardData';
import './issue-board.css';

export function IssueBoard({ issues, openIssue, link }: {
  issues: Issue[];
  openIssue: (key: string) => void;
  link: (key: string) => string;
}) {
  const groups = groupBoardIssues(issues);
  const columns = ['new', 'indeterminate', 'done', 'other'] as const;
  return <section className="issue-board" aria-label={tr('ticket:boardView')}>
    <p className="muted">{tr('ticket:boardReadOnly')} · {tr('ticket:shownCount')}: {issues.length}</p>
    <div className="issue-board-columns">
      {columns.filter(column => column !== 'other' || groups.other.length > 0).map(column =>
        <section className="issue-board-column" key={column} aria-label={tr(`ticket:board_${column}`)}>
          <h2>{tr(`ticket:board_${column}`)} <small>{groups[column].length}</small></h2>
          {groups[column].length ? <ul>{groups[column].map(issue =>
            <li key={issue.key} className="issue-board-card">
              <div className="issue-board-card-meta">
                <a href={link(issue.key)} target="_blank" rel="noreferrer">{issue.key} <ExternalLink size={12} aria-hidden="true" /></a>
                {issue.status && <span className={`ticketstate ${column}`}>{issue.status}</span>}
              </div>
              <button type="button" className="issue-detail-link" onClick={() => openIssue(issue.key)}>{issue.title}</button>
              <small className="muted">{[issue.project, issue.priority, issue.due && `${tr('ticket:due')} ${issue.due}`].filter(Boolean).join(' · ')}</small>
            </li>
          )}</ul> : <p className="muted">{tr('ticket:noMatch')}</p>}
        </section>
      )}
    </div>
  </section>;
}
