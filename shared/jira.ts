import { mapWithConcurrency } from './concurrency.ts';

export class Problem extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function requireValue(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Problem(400, message);
}

export interface JiraConnection {
  user: { id: string };
  // null means Jira might have accepted the create; only reads may follow.
  sent: Map<string, Promise<ReturnType<typeof log>> | null>;
  request: (path: string, method?: string, data?: unknown) => Promise<any>;
  requestAgile?: (path: string, method?: string, data?: unknown) => Promise<any>;
}
function api(s: JiraConnection, path: string, method?: string, data?: unknown) {
  return s.request(path, method, data);
}
function issue(x: any) {
  const f = x.fields;
  return {
    key: x.key,
    title: f.summary,
    status: f.status?.name,
    category: f.status?.statusCategory?.key,
    project: f.project?.name,
    assigneeInfo: f.assignee
      ? {
          id: String(f.assignee.accountId || f.assignee.key || f.assignee.displayName || ''),
          name: String(f.assignee.displayName || f.assignee.accountId || ''),
          avatarUrl: /^https:\/\//i.test(f.assignee.avatarUrls?.['48x48'] || '')
            ? f.assignee.avatarUrls['48x48']
            : undefined,
        }
      : undefined,
    labels: f.labels,
    updated: f.updated,
    due: f.duedate,
    kind: f.issuetype?.name,
    priority: f.priority?.name,
    estimate: f.timeoriginalestimate,
    spent: f.timespent,
    remaining: f.timeestimate,
  };
}
export async function search(s: JiraConnection, jql: string, all = false, pageToken?: string) {
  requireValue(typeof jql === 'string' && jql.length > 0 && jql.length <= 4000, 'errors:jql');
  requireValue(pageToken === undefined || (typeof pageToken === 'string' && pageToken.length <= 2000), 'errors:value');
  let nextPageToken: string | undefined = pageToken || undefined;
  const items = [];
  do {
    const r = await api(s, '/search/jql', 'POST', {
      jql,
      maxResults: all ? 100 : 50,
      nextPageToken,
      fields: ['summary', 'status', 'issuetype', 'priority', 'timeoriginalestimate', 'timespent', 'timeestimate', 'project', 'assignee', 'labels', 'updated', 'duedate'],
    });
    items.push(...r.issues.map(issue));
    nextPageToken = r.nextPageToken;
  } while (all && nextPageToken);
  return { items, more: !!nextPageToken, next: nextPageToken };
}
// Choices for the issue filter, read from Jira. Each list is loaded on its own, so one that the
// account cannot read (400/403/404) is reported in `unavailable` instead of failing the rest. A
// lost session or connection still fails the whole call, so the screen can say so.
export async function searchOptions(s: JiraConnection) {
  const names = (rows: any[]) => [...new Set(rows.map((row) => row?.name).filter((name): name is string => typeof name === 'string' && !!name))];
  const unavailable: string[] = [];
  const load = async <T>(name: string, read: () => Promise<T>, empty: T) => {
    try {
      return await read();
    } catch (error) {
      if (!(error instanceof Problem) || ![400, 403, 404].includes(error.status)) throw error;
      unavailable.push(name);
      return empty;
    }
  };
  const projects = await load('projects', async () => {
    const rows: { key: string; name: string }[] = [];
    for (let startAt = 0, page = 0; page < 5; page++) {
      const r = await api(s, `/project/search?maxResults=100&startAt=${startAt}&orderBy=name`);
      const values = Array.isArray(r?.values) ? r.values : [];
      rows.push(...values.filter((p: any) => typeof p?.key === 'string').map((p: any) => ({ key: p.key, name: String(p.name || p.key) })));
      if (r?.isLast !== false || !values.length) break;
      startAt += values.length;
    }
    return rows;
  }, [] as { key: string; name: string }[]);
  const statuses = await load('statuses', async () => names(await api(s, '/status')), [] as string[]);
  const issueTypes = await load('issueTypes', async () => names(await api(s, '/issuetype')), [] as string[]);
  const priorities = await load('priorities', async () => names(await api(s, '/priority')), [] as string[]);
  const labels = await load('labels', async () => {
    const r = await api(s, '/label?maxResults=1000');
    return (Array.isArray(r?.values) ? r.values : []).filter((label: unknown): label is string => typeof label === 'string');
  }, [] as string[]);
  return { projects, statuses, issueTypes, priorities, labels, unavailable };
}

// The account's starred Jira filters. A filter whose JQL is not returned is run by its id.
export async function favouriteFilters(s: JiraConnection) {
  const rows = await api(s, '/filter/favourite?expand=jql');
  return (Array.isArray(rows) ? rows : [])
    .filter((row: any) => /^\d+$/.test(String(row?.id ?? '')))
    .map((row: any) => ({
      id: String(row.id),
      name: String(row.name || row.id),
      jql: typeof row.jql === 'string' && row.jql.trim() ? row.jql : `filter = ${row.id}`,
    }));
}

export async function searchUsers(s: JiraConnection, query: unknown) {
  requireValue(typeof query === 'string' && query.trim().length >= 2 && query.length <= 255, 'errors:value');
  const users = await api(s, `/user/search?query=${encodeURIComponent(query.trim())}&maxResults=20`);
  return (Array.isArray(users) ? users : [])
    .filter((user: any) => user?.active !== false && typeof user?.accountId === 'string' && user.accountId)
    .map((user: any) => ({ id: user.accountId as string, name: String(user.displayName || user.accountId) }));
}

export async function sprintDetails(s: JiraConnection, id: unknown) {
  requireValue(typeof id === 'string' && /^\d{1,12}$/.test(id), 'errors:value');
  requireValue(typeof s.requestAgile === 'function', 'errors:scope');
  const value = await s.requestAgile(`/sprint/${id}`);
  return {
    id: Number(value.id),
    name: String(value.name || `Sprint ${id}`),
    state: String(value.state || 'unknown'),
    startDate: typeof value.startDate === 'string' ? value.startDate : '',
    endDate: typeof value.endDate === 'string' ? value.endDate : '',
    completeDate: typeof value.completeDate === 'string' ? value.completeDate : '',
    goal: typeof value.goal === 'string' ? value.goal : '',
  };
}
export async function detail(s: JiraConnection, key: string, includeDevTeam = false) {
  requireValue(typeof key === 'string' && /^[A-Z][A-Z0-9_]*-\d+$/.test(key), 'errors:key');
  const fields =
    'summary,status,issuetype,priority,timeoriginalestimate,timespent,description,assignee,reporter,parent,components,labels,duedate,updated,timeestimate,fixVersions,created,project';
  let teamFieldIds: string[] = [];
  if (includeDevTeam) {
    try {
      const allFields = await s.request('/field');
      teamFieldIds = Array.isArray(allFields)
        ? allFields.filter((field: any) =>
            /^customfield_\d{1,20}$/.test(field?.id) && field.searchable !== false &&
            (/^dev\s+team$/i.test(String(field.name || '').trim()) || field.schema?.custom === 'com.atlassian.teams:rm-teams-custom-field-team'),
          ).map((field: any) => field.id)
        : [];
    } catch {
      // Standard ticket details remain available if Jira field metadata is restricted.
    }
  }
  const requestedFields = [...fields.split(','), ...teamFieldIds].join(',');
  let data: any;
  try {
    data = await s.request('/issue/' + key + '?fields=' + requestedFields);
  } catch (error) {
    if (!teamFieldIds.length) throw error;
    teamFieldIds = [];
    data = await s.request('/issue/' + key + '?fields=' + fields);
  }
  const f = data.fields;
  const devTeams = teamFieldIds.flatMap((fieldId) => {
    const values = Array.isArray(f[fieldId]) ? f[fieldId] : [f[fieldId]];
    return values.flatMap((value: unknown) => {
      const name = typeof value === 'string' || typeof value === 'number'
        ? String(value)
        : value && typeof value === 'object'
          ? String((value as any).value ?? (value as any).name ?? (value as any).id ?? '')
          : '';
      return name.trim() && name.length <= 255 ? [name.trim()] : [];
    });
  });
  return {
    ...issue(data),
    // Keep Jira's Atlassian Document Format tree so the client can render its
    // paragraphs, marks, lists, tables and links instead of flattening it.
    description: f.description,
    assignee: f.assignee?.displayName,
    reporter: f.reporter?.displayName,
    parent: f.parent?.key,
    components: f.components?.map((c: any) => c.name),
    labels: f.labels,
    due: f.duedate,
    created: f.created,
    project: f.project?.name,
    updated: f.updated,
    remaining: f.timeestimate,
    versions: f.fixVersions?.map((v: any) => v.name),
    ...(includeDevTeam ? { devTeams: [...new Set(devTeams)] } : {}),
  };
}
// Containers whose children are blocks: each child reads as its own line.
const lineContainers = new Set([
  'doc', 'bulletList', 'orderedList', 'listItem', 'table', 'tableCell', 'tableHeader', 'taskList', 'decisionList',
  'panel', 'blockquote', 'expand', 'nestedExpand', 'layoutSection', 'layoutColumn',
]);
export function dateNodeText(node: any) {
  const date = new Date(Number(node.attrs?.timestamp));
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : '';
}
/** Readable text of a Jira document (ADF). The only converter: AI sources, worklog notes and triage share it. */
export function text(node: any): string {
  if (!node) return '';
  if (typeof node === 'string') return node;
  switch (node.type) {
    case 'hardBreak': return '\n';
    case 'mention':
    case 'status': return node.attrs?.text || '';
    case 'emoji': return node.attrs?.text || node.attrs?.shortName || '';
    case 'date': return dateNodeText(node);
    case 'inlineCard':
    case 'blockCard':
    case 'embedCard': return node.attrs?.url || '';
  }
  const body = node.text ?? node.content?.map(text)
    .join(node.type === 'tableRow' ? ' | ' : lineContainers.has(node.type) ? '\n' : '') ?? '';
  if (node.type === 'taskItem') return `[${node.attrs?.state === 'DONE' ? 'x' : ' '}] ${body}`;
  if (node.attrs?.title && ['expand', 'nestedExpand'].includes(node.type)) return `${node.attrs.title}\n${body}`;
  return body;
}
export function log(w: any, t: any) {
  return {
    id: String(w.id),
    key: t.key,
    title: t.title,
    start: Date.parse(w.started),
    seconds: w.timeSpentSeconds,
    note: text(w.comment),
    updated: w.updated,
    created: w.created,
    rich: !!w.comment?.content?.some(
      (p: any) =>
        p.type !== 'paragraph' || p.content?.some((n: any) => n.type !== 'text' || n.marks?.length),
    ),
    synced: true,
  };
}
// Issues whose worklogs are read at the same time. Jira Cloud rate-limits per account, so this
// stays small; a pool keeps all slots busy instead of waiting for the slowest issue of a batch.
export const worklogReadConcurrency = 4;
// Without a `total` from Jira the pages are followed until one comes back empty. This cap only
// guards against a response that never ends; reaching it marks the result as limited.
const worklogPagesWithoutTotal = 100;

// Reads the worklogs of one issue started in [start, end) that pass `keep`. `limited` is true
// when Jira reported more worklogs than it returned, or when the page cap stopped the reading.
export async function issueWorklogs(
  s: JiraConnection,
  key: string,
  start: number,
  end: number,
  keep: (worklog: any) => boolean,
) {
  const worklogs: any[] = [];
  let offset = 0;
  for (let page = 1; ; page++) {
    const r = await api(
      s,
      `/issue/${encodeURIComponent(key)}/worklog?startedAfter=${start - 1}&startedBefore=${end}&maxResults=100&startAt=${offset}`,
    );
    if (!Array.isArray(r?.worklogs)) throw new Problem(502, 'errors:response');
    for (const worklog of r.worklogs) if (keep(worklog)) worklogs.push(worklog);
    offset += r.worklogs.length;
    const total: number | undefined = Number.isSafeInteger(r.total) ? r.total : undefined;
    if (total !== undefined && offset >= total) return { worklogs, limited: false };
    if (!r.worklogs.length) return { worklogs, limited: total !== undefined };
    if (total === undefined && page >= worklogPagesWithoutTotal) return { worklogs, limited: true };
  }
}

function myWorklogsJql(start: number, end: number) {
  const date = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return `worklogAuthor = currentUser() AND worklogDate >= "${date(start - 86400000)}" AND worklogDate <= "${date(end + 86400000)}"`;
}

// Reads the current user's worklogs started in [start, end), keeping the issue order of the search.
async function readMyWorklogs(s: JiraConnection, start: number, end: number) {
  const { items, more } = await search(s, myWorklogsJql(start, end), true);
  const mine = (w: any) => {
    const started = Date.parse(w.started);
    return w.author?.accountId === s.user.id && started >= start && started < end;
  };
  const perIssue = await mapWithConcurrency(items, worklogReadConcurrency, async (ticket) => {
    const { worklogs, limited } = await issueWorklogs(s, ticket.key, start, end, mine);
    return { logs: worklogs.map((w) => log(w, ticket)), limited };
  });
  return {
    issues: items,
    logs: perIssue.flatMap((row) => row.logs),
    limited: more || perIssue.some((row) => row.limited),
  };
}

export async function week(s: JiraConnection, start: number, end: number) {
  return (await loadWorklogRange(s, start, end)).logs;
}

export async function loadWorklogRange(s: JiraConnection, start: number, end: number) {
  requireValue(
    Number.isSafeInteger(start) &&
      Number.isSafeInteger(end) &&
      end > start &&
      end - start <= 8 * 86400000,
    'errors:week',
  );
  const { logs, limited } = await readMyWorklogs(s, start, end);
  return { logs, limited };
}

export async function report(s: JiraConnection, start: number, end: number) {
  requireValue(
    Number.isSafeInteger(start) && Number.isSafeInteger(end) && end > start && end - start <= 366 * 86400000,
    'errors:week',
  );
  const { logs, issues } = await readMyWorklogs(s, start, end);
  return { logs, issues };
}

const draftProperty = 'jira-assistant.worklog-draft.v1';

export function worklogCreateRejected(error: unknown) {
  return error instanceof Problem && [400, 401, 403, 404, 409, 413, 422, 429].includes(error.status);
}

async function reconcileWorklog(s: JiraConnection, path: string, entry: { id: string; start: number; key: string; title: string }) {
  const { id, start } = entry;
  requireValue(Number.isSafeInteger(start) && start > 0 && start <= Date.now(), 'errors:start');
  let offset = 0;
  while (true) {
    const page = await api(s, `${path}?startedAfter=${Math.max(0, start - 1000)}&startedBefore=${start + 1000}&maxResults=100&startAt=${offset}&expand=properties`);
    const rows: any[] = page.worklogs;
    const match = rows.find((row) => row?.author?.accountId === s.user.id && row.id &&
      Number.isFinite(Date.parse(row.started)) && Number.isFinite(row.timeSpentSeconds) &&
      Array.isArray(row.properties) && row.properties.some((property: any) => property?.key === draftProperty && property.value?.id === id));
    if (match) return log(match, entry);
    offset += rows.length;
    if (!rows.length || offset >= page.total) break;
  }
  throw new Problem(503, 'errors:worklogUnconfirmed');
}

export async function mutate(s: JiraConnection, b: any) {
  const { key, id, seconds, start, note, updated, action } = b;
  requireValue(/^[A-Z][A-Z0-9_]*-\d+$/.test(key), 'errors:key');
  const path = '/issue/' + key + '/worklog';
  const create = action === 'create';
  if (create) {
    requireValue(/^[a-f0-9-]{36}$/.test(id), 'errors:draft');
    const previous = s.sent.get(id);
    if (previous) return previous;
    if (b.reconcile === true || previous === null) {
      const reading = reconcileWorklog(s, path, b);
      s.sent.set(id, reading);
      try { return await reading; }
      catch {
        s.sent.set(id, null);
        throw new Problem(503, 'errors:worklogUnconfirmed');
      }
    }
  }
  if (!create) {
    requireValue(/^\d+$/.test(id) && ['edit', 'delete'].includes(action), 'errors:worklog');
    const old = await api(s, path + '/' + id);
    requireValue(old.author?.accountId === s.user.id, 'errors:author');
    requireValue(old.updated === updated, 'errors:stale');
    if (action === 'delete') {
      return api(s, path + '/' + id + '?adjustEstimate=leave', 'DELETE');
    }
    requireValue(!log(old, b).rich, 'errors:rich');
  }
  requireValue(
    Number.isSafeInteger(seconds) && seconds >= 60 && seconds <= 86400 && seconds % 60 === 0,
    'errors:duration',
  );
  requireValue(
    Number.isSafeInteger(start) &&
      start > 0 &&
      start <= Date.now() &&
      typeof note === 'string' &&
      note.length <= 4000,
    'errors:start',
  );
  const comment = note.trim()
    ? {
        type: 'doc',
        version: 1,
        content: note.split('\n').map((line: string) => ({
          type: 'paragraph',
          content: line ? [{ type: 'text', text: line }] : [],
        })),
      }
    : undefined;
  const data = {
    timeSpentSeconds: seconds,
    started: new Date(start).toISOString().replace('Z', '+0000'),
    comment: comment ?? (create ? undefined : null),
  };
  const submit = async () => {
    const r = await api(
      s,
      path + (create ? '' : '/' + id) + '?adjustEstimate=leave',
      create ? 'POST' : 'PUT',
      create ? { ...data, properties: [{ key: draftProperty, value: { id } }] } : data,
    );
    if (create && (!r?.id || !Number.isFinite(Date.parse(r.started)) || !Number.isFinite(r.timeSpentSeconds))) {
      throw new Problem(502, 'errors:response');
    }
    return log(r, b);
  };
  if (!create) return submit();
  const sending = submit().catch((error) => {
    if (worklogCreateRejected(error)) throw error;
    return reconcileWorklog(s, path, b).catch(() => { throw new Problem(503, 'errors:worklogUnconfirmed'); });
  });
  s.sent.set(id, sending);
  try {
    return await sending;
  } catch (e) {
    if (worklogCreateRejected(e)) s.sent.delete(id);
    else s.sent.set(id, null);
    throw e;
  }
}
