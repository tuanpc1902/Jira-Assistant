import type { Issue } from './model';

export const recentAssignedIssuesJql = 'created >= -30d AND assignee = currentUser() ORDER BY created DESC';

export function groupBoardIssues(issues: Issue[]) {
  const columns = { new: [] as Issue[], indeterminate: [] as Issue[], done: [] as Issue[], other: [] as Issue[] };
  for (const issue of issues) {
    const category = issue.category?.toLowerCase();
    if (category === 'new' || category === 'indeterminate' || category === 'done') {
      columns[category].push(issue);
    } else {
      columns.other.push(issue);
    }
  }
  return columns;
}
