export type IssueJqlFields = {
  project: string;
  assignee: 'current' | 'unassigned' | 'any' | 'custom';
  assigneeText: string;
  status: string;
  issueType: string;
  summary: string;
  includeDone: boolean;
};

export type IssueJqlPreset = { id: string; name: string; jql: string };

const quoted = (value: string) => `"${value.trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

export function buildIssueJql(fields: IssueJqlFields) {
  const clauses: string[] = [];
  if (fields.project.trim()) clauses.push(`project = ${quoted(fields.project)}`);
  if (fields.assignee === 'current') clauses.push('assignee = currentUser()');
  else if (fields.assignee === 'unassigned') clauses.push('assignee IS EMPTY');
  else if (fields.assignee === 'custom' && fields.assigneeText.trim()) clauses.push(`assignee = ${quoted(fields.assigneeText)}`);
  if (fields.status.trim()) clauses.push(`status = ${quoted(fields.status)}`);
  if (fields.issueType.trim()) clauses.push(`issuetype = ${quoted(fields.issueType)}`);
  if (fields.summary.trim()) clauses.push(`summary ~ ${quoted(fields.summary)}`);
  if (!fields.includeDone) clauses.push('statusCategory != Done');
  return `${clauses.join(' AND ')} ORDER BY updated DESC`;
}

export function readIssueJqlPresets(raw: string | null): IssueJqlPreset[] {
  try {
    const value = JSON.parse(raw || '[]');
    if (!Array.isArray(value)) return [];
    return value
      .filter((item): item is IssueJqlPreset => !!item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.jql === 'string' && item.name.length <= 100 && item.jql.length <= 4000)
      .slice(0, 30);
  } catch {
    return [];
  }
}
