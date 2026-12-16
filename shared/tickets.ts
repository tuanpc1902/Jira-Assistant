import { requireAssignedIssue, requireValue, text, type JiraConnection } from './jira.ts';

export type Field = {
  id: string;
  name: string;
  kind: 'date' | 'datetime' | 'number' | 'string' | 'textarea' | 'option';
  required: boolean;
  options?: { id: string; name: string }[];
};
export type Move = { id: string; name: string; to: string; fields: Field[]; unsupported: string[] };
export type Comment = {
  id: string;
  author: string;
  created: string;
  body: unknown;
  visibility?: { type: 'group' | 'role'; value: string };
};
export type CommentPage = { comments: Comment[]; total: number };
export type Options = {
  fields: Field[];
  values: Record<string, string>;
  moves: Move[];
  comments: Comment[];
  totalComments: number;
  unavailable: string[];
};

function editable(meta: Record<string, any>, transition = false) {
  const fields: Field[] = [],
    unsupported: string[] = [];
  for (const [id, f] of Object.entries(meta)) {
    const kind = f.schema?.type;
    const date = kind === 'date' || kind === 'datetime';
    const schedule = /\bETA\b|estimated time of arrival|start date|due date|dev(?:elopment)?[ -]due/i.test(f.name);
    const options = f.allowedValues
      ?.filter?.((x: any) => x?.id)
      .map((x: any) => ({ id: String(x.id), name: x.name || x.value }));
    const supported =
      /^(customfield_\d+|duedate|priority|resolution|summary)$/.test(id) &&
      (f.operations?.includes('set') || (transition && !f.operations)) &&
      ((id === 'summary' && kind === 'string') ||
        (date && (id === 'duedate' || schedule)) ||
        (transition && f.schema.custom?.endsWith(':textarea')) ||
        ((schedule || transition) &&
          ['number', 'string'].includes(kind) &&
          !f.schema.custom?.endsWith(':textarea')) ||
        (options?.length && ['option', 'priority', 'resolution'].includes(kind)));
    if (supported)
      fields.push({
        id,
        name: f.name || id,
        kind: date ? kind : options?.length ? 'option' : f.schema.custom?.endsWith(':textarea') ? 'textarea' : kind,
        required: !!f.required && !(transition && f.hasDefaultValue),
        options,
      });
    else if (transition && f.required && !f.hasDefaultValue) unsupported.push(f.name || id);
  }
  return { fields, unsupported };
}
async function moves(s: JiraConnection, path: string): Promise<Move[]> {
  const data = await s.request(path + '/transitions?expand=transitions.fields');
  return data.transitions.map((m: any) => ({
    id: String(m.id),
    name: m.name,
    to: m.to.name,
    ...editable(m.fields || {}, true),
  }));
}
async function editFields(s: JiraConnection, path: string) {
  const meta = await s.request(path + '/editmeta');
  const { fields } = editable(meta.fields);
  const values: Record<string, string> = {};
  if (fields.length) {
    const { fields: current } = await s.request(path + '?fields=' + fields.map((f) => f.id).join(','));
    for (const f of fields) {
      const v = current[f.id];
      values[f.id] = String(v?.id ?? v ?? '');
    }
  }
  return { fields, values };
}
function encode(f: Field, v: unknown) {
  requireValue(typeof v === 'string' && v.length <= 1000 && (!f.required || !!v.trim()), 'errors:value');
  if (!v) return null;
  if (f.kind === 'option') {
    requireValue(
      f.options?.some((o) => o.id === v),
      'errors:option',
    );
    return { id: v };
  }
  if (f.kind === 'date') {
    requireValue(
      /^\d{4}-\d\d-\d\d$/.test(v) &&
        Number.isFinite(Date.parse(v)) &&
        new Date(v).toISOString().slice(0, 10) === v,
      'errors:date',
    );
  }
  if (f.kind === 'datetime') {
    requireValue(
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v) && Number.isFinite(Date.parse(v)),
      'errors:dateTime',
    );
    return v.replace('Z', '+0000');
  }
  if (f.kind === 'number') {
    requireValue(!!v.trim() && Number.isFinite(Number(v)), 'errors:number');
    return Number(v);
  }
  return v;
}
export async function ticketAction(s: JiraConnection, b: any) {
  const { key, action } = b;
  requireValue(typeof key === 'string' && /^[A-Z][A-Z0-9_]*-\d+$/.test(key), 'errors:key');
  const path = '/issue/' + key;
  if (action === 'comments') {
    requireValue(Number.isSafeInteger(b.startAt) && b.startAt >= 0 && b.startAt <= 100000, 'errors:comment');
    return s.request(path + `/comment?orderBy=-created&maxResults=20&startAt=${b.startAt}`).then((r): CommentPage => ({
      comments: r.comments.map((c: any) => ({
        id: c.id,
        author: c.author?.displayName || '',
        created: c.created,
        body: c.body,
        visibility: c.visibility?.type && c.visibility?.value
          ? { type: c.visibility.type, value: c.visibility.value }
          : undefined,
      })),
      total: Number(r.total) || 0,
    }));
  }
  if (action === 'options') {
    const unavailable: string[] = [];
    const partial = async <T>(fn: Promise<T>, name: string, fallback: T) => {
      try {
        return await fn;
      } catch {
        unavailable.push(name);
        return fallback;
      }
    };
    const [edit, transitions, comments] = await Promise.all([
      partial(editFields(s, path), 'fields', { fields: [], values: {} }),
      partial(moves(s, path), 'moves', []),
      partial(
        s.request(path + '/comment?orderBy=-created&maxResults=20').then((r) => ({
          comments: r.comments.map((c: any) => ({
            id: c.id,
            author: c.author?.displayName || '',
            created: c.created,
            body: c.body,
            visibility: c.visibility?.type && c.visibility?.value
              ? { type: c.visibility.type, value: c.visibility.value }
              : undefined,
          })),
          total: Number(r.total) || 0,
        })),
        'comments',
        { comments: [], total: 0 },
      ),
    ]);
    return { ...edit, moves: transitions, comments: comments.comments, totalComments: comments.total, unavailable } satisfies Options;
  }
  if (action === 'comment') {
    requireValue(
      typeof b.body === 'string' && b.body.trim() && b.body.length <= 10000,
      'errors:comment',
    );
    requireValue(
      (b.visibilityType === '' || b.visibilityType === 'group' || b.visibilityType === 'role') &&
        (b.visibilityType === '' || (typeof b.visibilityValue === 'string' && !!b.visibilityValue.trim() && b.visibilityValue.length <= 255)),
      'errors:comment',
    );
    const content = b.body
      .trim()
      .split(/\r?\n/)
      .map((line: string) => ({
        type: 'paragraph',
        content: line ? [{ type: 'text', text: line }] : [],
      }));
    await requireAssignedIssue(s, key);
    await s.request(path + '/comment', 'POST', {
      body: { type: 'doc', version: 1, content },
      ...(b.visibilityType ? { visibility: { type: b.visibilityType, value: b.visibilityValue.trim() } } : {}),
    });
    return null;
  }
  requireValue(
    ['fields', 'move'].includes(action) && b.values && typeof b.values === 'object',
    'errors:unsupported',
  );
  let allowed: Field[];
  if (action === 'move') {
    const move = (await moves(s, path)).find((m) => m.id === b.id);
    requireValue(move && !move.unsupported.length, 'errors:transition');
    allowed = move.fields;
    requireValue(
      allowed.every((f) => !f.required || Object.hasOwn(b.values, f.id)),
      'errors:value',
    );
  } else {
    const current = await editFields(s, path);
    allowed = current.fields;
    requireValue(
      Object.keys(b.values).length &&
        Object.keys(b.values).every((id) => current.values[id] === b.original?.[id]),
      'errors:modified',
    );
  }
  const fields: Record<string, unknown> = {};
  for (const [id, value] of Object.entries(b.values)) {
    const field = allowed.find((f) => f.id === id);
    requireValue(field, 'errors:field');
    fields[id] = encode(field, value);
  }
  await requireAssignedIssue(s, key);
  if (action === 'move')
    await s.request(path + '/transitions', 'POST', { transition: { id: b.id }, fields });
  else await s.request(path, 'PUT', { fields });
  return null;
}
