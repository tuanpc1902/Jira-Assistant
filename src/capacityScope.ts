import { listClause, quoted, type DevTeamFilter } from './jqlBuilder.ts';

// The pickers in "Jira source". The JQL stays the only stored value: the pickers are read from it
// and write it back, so scopes and filters saved as JQL keep working.
export type ScopeFields = { projects: string[]; statuses: string[]; assignees: string[] };
export const statusOpen = 'group:open';
export const statusDone = 'group:done';
export const assigneeMe = 'currentUser()';
export const assigneeNone = 'EMPTY';
const sort = 'ORDER BY updated DESC';
export const defaultJql = `statusCategory != Done ${sort}`;

export function buildScopeJql({ projects, statuses, assignees }: ScopeFields) {
  const people = assignees.filter((id) => id !== assigneeNone).map((id) => (id === assigneeMe ? id : quoted(id)));
  const assigned = people.length > 1 ? `assignee in (${people.join(', ')})` : people.length ? `assignee = ${people[0]}` : '';
  const unassigned = assignees.includes(assigneeNone) ? 'assignee IS EMPTY' : '';
  return [
    [
      listClause('project', projects),
      assigned && unassigned ? `(${assigned} OR ${unassigned})` : assigned || unassigned,
      statuses.includes(statusOpen) ? 'statusCategory != Done'
        : statuses.includes(statusDone) ? 'statusCategory = Done' : listClause('status', statuses),
    ].filter(Boolean).join(' AND '),
    sort,
  ].filter(Boolean).join(' ');
}

// A status group already covers single statuses, so the choice made last replaces the other kind.
export function chooseStatuses(before: string[], after: string[]) {
  const group = after.find((value) => [statusOpen, statusDone].includes(value) && !before.includes(value));
  if (group) return [group];
  return after.length > 1 ? after.filter((value) => ![statusOpen, statusDone].includes(value)) : after;
}

const word = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s"'(),=!<>~]+/;
const unquoted = (value: string) => (/^["']/.test(value) ? value.slice(1, -1).replace(/\\([^])/g, '$1') : value);

// Cuts at ` AND ` and ` ORDER BY ` that are not inside quotes or parentheses.
function conditions(jql: string) {
  const parts = [''];
  let order: string | null = null;
  let depth = 0;
  for (const [token] of jql.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\border\s+by\b|\band\b|[^]/gi)) {
    if (order !== null) order += token;
    else if (/^order/i.test(token)) order = '';
    else if (!depth && /^and$/i.test(token)) parts.push('');
    else {
      if (token === '(') depth++;
      if (token === ')') depth--;
      parts[parts.length - 1] += token;
    }
  }
  return { parts: parts.map((part) => part.trim()), order: order?.trim() ?? '' };
}

function values(text: string, allowMe = false): string[] | null {
  const list = /^=\s*([^]+)$/.exec(text)?.[1] ?? /^in\s*\(([^]*)\)$/i.exec(text)?.[1];
  if (list === undefined) return null;
  const single = text.startsWith('=');
  const item = new RegExp(`\\s*(currentUser\\(\\)|${word.source})\\s*(,|$)`, 'iy');
  const found: string[] = [];
  while (item.lastIndex < list.length) {
    const match = item.exec(list);
    if (!match || (single && match[2])) return null;
    if (/^currentUser\(\)$/i.test(match[1])) {
      if (!allowMe) return null;
      found.push(assigneeMe);
    } else {
      const value = unquoted(match[1]).trim();
      if (!value || /^(empty|null)$/i.test(match[1])) return null;
      found.push(value);
    }
    if (!match[2]) return found;
  }
  return null;
}

const names: Record<string, keyof ScopeFields> = { project: 'projects', status: 'statuses', assignee: 'assignees' };

// Null when the pickers cannot show the whole JQL; it is then only shown and edited as JQL.
export function readScopeJql(jql: string): ScopeFields | null {
  const { parts, order } = conditions(jql);
  if (order && !/^updated\s+desc$/i.test(order)) return null;
  const fields: ScopeFields = { projects: [], statuses: [], assignees: [] };
  if (parts.length === 1 && !parts[0]) return fields;
  for (const part of parts) {
    const category = /^statusCategory\s*(!=|=)\s*"?done"?$/i.exec(part);
    const either = /^\(\s*(assignee\b[^]+)\s+or\s+assignee\s+is\s+empty\s*\)$/i.exec(part);
    const clause = /^(project|status|assignee)\b\s*([^]+)$/i.exec(either ? either[1] : part);
    const name: keyof ScopeFields | null = category ? 'statuses'
      : clause && names[clause[1].toLowerCase()];
    if (!name || fields[name].length) return null;
    const found = category ? [category[1] === '=' ? statusDone : statusOpen]
      : name === 'assignees' && /^is\s+empty$/i.test(clause![2]) && !either ? [assigneeNone]
        : values(clause![2].trim(), name === 'assignees');
    if (!found) return null;
    fields[name] = either ? [...found, assigneeNone] : found;
  }
  return fields;
}

// Jira names each team per field, so the picker needs both to tell two equal values apart.
export const teamKey = (team: Pick<DevTeamFilter, 'fieldId' | 'value'>) => `${team.fieldId}:${team.value}`;
