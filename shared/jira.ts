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
  sent: Map<string, Promise<any>>;
  request: (path: string, method?: string, data?: unknown) => Promise<any>;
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
    labels: f.labels,
    updated: f.updated,
    kind: f.issuetype?.name,
    priority: f.priority?.name,
    estimate: f.timeoriginalestimate,
    spent: f.timespent,
    remaining: f.timeestimate,
  };
}
export async function search(s: JiraConnection, jql: string, all = false) {
  requireValue(typeof jql === 'string' && jql.length > 0 && jql.length <= 4000, 'errors:jql');
  let nextPageToken: string | undefined;
  const items = [];
  do {
    const r = await api(s, '/search/jql', 'POST', {
      jql,
      maxResults: all ? 100 : 50,
      nextPageToken,
      fields: ['summary', 'status', 'issuetype', 'priority', 'timeoriginalestimate', 'timespent', 'timeestimate', 'project', 'labels', 'updated'],
    });
    items.push(...r.issues.map(issue));
    nextPageToken = r.nextPageToken;
  } while (all && nextPageToken);
  return { items, more: !!nextPageToken };
}
export async function detail(s: JiraConnection, key: string) {
  requireValue(typeof key === 'string' && /^[A-Z][A-Z0-9_]*-\d+$/.test(key), 'errors:key');
  const fields =
    'summary,status,issuetype,priority,timeoriginalestimate,timespent,description,assignee,reporter,parent,components,labels,duedate,updated,timeestimate,fixVersions,created,project';
  const data = await s.request('/issue/' + key + '?fields=' + fields);
  const f = data.fields;
  return {
    ...issue(data),
    description: text(f.description),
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
  };
}
export function text(node: any): string {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'mention') return node.attrs?.text || '';
  if (node.type === 'inlineCard') return node.attrs?.url || '';
  return (
    node.text ??
    node.content
      ?.map(text)
      .join(
        node.type === 'tableRow'
          ? ' | '
          : ['doc', 'bulletList', 'orderedList', 'listItem', 'table'].includes(node.type)
            ? '\n'
            : '',
      ) ??
    ''
  );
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
export async function week(s: JiraConnection, start: number, end: number) {
  requireValue(
    Number.isSafeInteger(start) &&
      Number.isSafeInteger(end) &&
      end > start &&
      end - start <= 8 * 86400000,
    'errors:week',
  );
  const date = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const { items } = await search(
    s,
    `worklogAuthor = currentUser() AND worklogDate >= "${date(start - 86400000)}" AND worklogDate <= "${date(end + 86400000)}"`,
    true,
  );
  const logs = [];
  for (let i = 0; i < items.length; i += 4) {
    const batch = await Promise.all(
      items.slice(i, i + 4).map(async (t) => {
        const rows = [];
        let offset = 0;
        while (true) {
          const r = await api(
            s,
            `/issue/${encodeURIComponent(t.key)}/worklog?startedAfter=${start - 1}&startedBefore=${end}&maxResults=100&startAt=${offset}`,
          );
          for (const w of r.worklogs) {
            if (
              w.author?.accountId === s.user.id &&
              Date.parse(w.started) >= start &&
              Date.parse(w.started) < end
            )
              rows.push(log(w, t));
          }
          offset += r.worklogs.length;
          if (offset >= r.total || !r.worklogs.length) break;
        }
        return rows;
      }),
    );
    logs.push(...batch.flat());
  }
  return logs;
}

export async function report(s: JiraConnection, start: number, end: number) {
  requireValue(
    Number.isSafeInteger(start) && Number.isSafeInteger(end) && end > start && end - start <= 366 * 86400000,
    'errors:week',
  );
  const date = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const { items } = await search(
    s,
    `worklogAuthor = currentUser() AND worklogDate >= "${date(start - 86400000)}" AND worklogDate <= "${date(end + 86400000)}"`,
    true,
  );
  const logs: ReturnType<typeof log>[] = [];
  for (let i = 0; i < items.length; i += 4) {
    const batch = await Promise.all(items.slice(i, i + 4).map(async (ticket) => {
      const rows: ReturnType<typeof log>[] = [];
      let offset = 0;
      while (true) {
        const page = await api(s, `/issue/${encodeURIComponent(ticket.key)}/worklog?startedAfter=${start - 1}&startedBefore=${end}&maxResults=100&startAt=${offset}`);
        for (const worklog of page.worklogs) {
          if (worklog.author?.accountId === s.user.id && Date.parse(worklog.started) >= start && Date.parse(worklog.started) < end)
            rows.push(log(worklog, ticket));
        }
        offset += page.worklogs.length;
        if (offset >= page.total || !page.worklogs.length) break;
      }
      return rows;
    }));
    logs.push(...batch.flat());
  }
  return { logs, issues: items };
}

export async function mutate(s: JiraConnection, b: any) {
  const { key, id, seconds, start, note, updated, action } = b;
  requireValue(/^[A-Z][A-Z0-9_]*-\d+$/.test(key), 'errors:key');
  const path = '/issue/' + key + '/worklog';
  const create = action === 'create';
  if (!create) {
    requireValue(/^\d+$/.test(id) && ['edit', 'delete'].includes(action), 'errors:worklog');
    const old = await api(s, path + '/' + id);
    requireValue(old.author?.accountId === s.user.id, 'errors:author');
    requireValue(old.updated === updated, 'errors:stale');
    if (action === 'delete') return api(s, path + '/' + id + '?adjustEstimate=leave', 'DELETE');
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
      data,
    );
    return log(r, b);
  };
  if (!create) return submit();
  requireValue(/^[a-f0-9-]{36}$/.test(id), 'errors:draft');
  const previous = s.sent.get(id);
  if (previous) return previous;
  const sending = submit();
  s.sent.set(id, sending);
  try {
    return await sending;
  } catch (e) {
    s.sent.delete(id);
    throw e;
  }
}
