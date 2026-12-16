import { Problem, requireAssignedIssue, requireValue, text, type JiraConnection } from './jira.ts';
import {
  capacityProperty,
  calendarProperty,
  validRemote,
  validSharedCalendar,
  type CapacityIssue,
  type CapacityResult,
  type SharedCalendar,
} from './capacity.ts';

export type CapacityDevTeams = {
  fieldId: string;
  operator: '=' | '~';
  teams: { value: string; label: string }[];
  defaultValue: string;
};

async function findMyDevTeams(s: JiraConnection): Promise<CapacityDevTeams | null> {
  const fields = await s.request('/field');
  const matches = Array.isArray(fields) ? fields.filter(field =>
    /^customfield_\d{1,20}$/.test(field?.id) && field.searchable !== false && /^dev team$/i.test(field.name?.trim()),
  ) : [];
  if (matches.length !== 1) return null;
  const field = matches[0];
  const operator = field.schema?.type === 'string' ? '~' : '=';
  const page = await s.request('/search/jql', 'POST', {
    jql: 'assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC',
    maxResults: 100,
    fields: [field.id],
  });
  const teams = new Map<string, string>();
  for (const issue of page.issues ?? []) {
    const raw = issue.fields?.[field.id];
    for (const item of Array.isArray(raw) ? raw : [raw]) {
      const value = item?.type === 'doc' ? text(item) : item?.id ?? item?.value ?? item?.name ?? item;
      if (!['string', 'number'].includes(typeof value)) continue;
      const key = String(value).trim();
      if (key && key.length <= 255) teams.set(key, String(item?.value ?? item?.name ?? key).trim() || key);
    }
  }
  return {
    fieldId: field.id.slice('customfield_'.length), operator,
    teams: Array.from(teams, ([value, label]) => ({ value, label })),
    defaultValue: teams.size === 1 && !page.nextPageToken && page.isLast !== false ? teams.keys().next().value ?? '' : '',
  };
}

export async function capacityAction(s: JiraConnection, b: any): Promise<any> {
  if (b.action === 'myDevTeams') return findMyDevTeams(s);
  if (b.action === 'groupSearch') {
    requireValue(typeof b.query === 'string' && b.query.trim().length <= 255, 'errors:value');
    const result = await s.request(`/groups/picker?query=${encodeURIComponent(b.query.trim())}&maxResults=50`);
    return {
      groups: (result.groups || []).slice(0, 50).map((g: any) => ({ id: String(g.groupId || g.name), name: String(g.name || '') })).filter((g: any) => g.name),
    };
  }
  if (b.action === 'groupMembers') {
    requireValue(typeof b.groupId === 'string' && b.groupId.length > 0 && b.groupId.length <= 255, 'errors:value');
    const members: Array<{ id: string; name: string; avatarUrl?: string }> = [];
    let startAt = 0;
    let total = 0;
    do {
      const page = await s.request(`/group/member?groupId=${encodeURIComponent(b.groupId)}&includeInactiveUsers=false&startAt=${startAt}&maxResults=100`);
      total = Number(page.total) || 0;
      for (const person of page.values || []) {
        if (!person.accountId || !person.active || !person.displayName) continue;
        const avatarUrl = person.avatarUrls?.['48x48'];
        members.push({ id: String(person.accountId), name: String(person.displayName), ...(typeof avatarUrl === 'string' && /^https:\/\//i.test(avatarUrl) ? { avatarUrl } : {}) });
        if (members.length >= 1000) break;
      }
      startAt += (page.values || []).length;
    } while (startAt < total && members.length < 1000);
    return { members, total, truncated: total > members.length };
  }
  if (b.action === 'actual') {
    requireValue(
      Array.isArray(b.keys) && b.keys.length > 0 && b.keys.length <= 100 &&
        b.keys.every((key: any) => typeof key === 'string' && /^[A-Z][A-Z0-9_]*-\d+$/.test(key)) &&
        new Set(b.keys).size === b.keys.length && Number.isSafeInteger(b.start) &&
        Number.isSafeInteger(b.end) && b.end > b.start && b.end - b.start <= 8 * 86400000,
      'capacity:actualRequest',
    );
    const totals: Record<string, Record<string, number>> = {};
    const names: Record<string, string> = {};
    const readIssue = async (key: string) => {
      let offset = 0;
      while (true) {
        const page = await s.request(`/issue/${encodeURIComponent(key)}/worklog?startedAfter=${b.start - 1}&startedBefore=${b.end}&maxResults=100&startAt=${offset}`);
        const worklogs = Array.isArray(page.worklogs) ? page.worklogs : [];
        for (const worklog of worklogs) {
          const started = Date.parse(worklog.started);
          const accountId = worklog.author?.accountId;
          if (!accountId || !Number.isFinite(started) || started < b.start || started >= b.end) continue;
          names[accountId] = worklog.author.displayName || accountId;
          totals[accountId] ??= {};
          totals[accountId][key] = (totals[accountId][key] || 0) + Math.max(0, Number(worklog.timeSpentSeconds) || 0);
        }
        offset += worklogs.length;
        if (!worklogs.length || offset >= Number(page.total || 0)) break;
      }
    };
    for (let i = 0; i < b.keys.length; i += 4)
      await Promise.all(b.keys.slice(i, i + 4).map(readIssue));
    return { totals, names };
  }
  if (b.action === 'calendar-load') {
    requireValue(typeof b.key === 'string' && /^[A-Z][A-Z0-9_]*-\d+$/.test(b.key), 'errors:key');
    try {
      const response = await s.request(`/issue/${encodeURIComponent(b.key)}/properties/${calendarProperty}`);
      if (response == null) return null;
      const value = response?.value;
      requireValue(validSharedCalendar(value), 'capacity:calendarInvalid');
      return value;
    } catch (e) {
      if (e instanceof Problem && e.status === 404) return null;
      throw e;
    }
  }
  if (b.action === 'calendar-sync') {
    requireValue(typeof b.key === 'string' && /^[A-Z][A-Z0-9_]*-\d+$/.test(b.key) && validSharedCalendar(b.value) && (b.expected === null || typeof b.expected === 'string'), 'capacity:calendarInvalid');
    requireValue(new TextEncoder().encode(JSON.stringify(b.value)).length <= 32000, 'capacity:calendarTooLarge');
    const path = `/issue/${encodeURIComponent(b.key)}/properties/${calendarProperty}`;
    const read = async (): Promise<SharedCalendar | null> => {
      try {
        const value = (await s.request(path))?.value;
        requireValue(value == null || validSharedCalendar(value), 'capacity:calendarInvalid');
        return value ?? null;
      } catch (e) {
        if (e instanceof Problem && e.status === 404) return null;
        throw e;
      }
    };
    const current = await read();
    if (current?.revision === b.value.revision) return current;
    requireValue((current?.revision ?? null) === b.expected, 'capacity:calendarConflict');
    await requireAssignedIssue(s, b.key);
    await s.request(path, 'PUT', b.value);
    const saved = await read();
    requireValue(saved?.revision === b.value.revision, 'capacity:calendarConflict');
    return saved;
  }
  if (b.action === 'load') {
    requireValue(
      typeof b.jql === 'string' && b.jql.trim() && b.jql.length <= 4000,
      'errors:jql',
    );
    const catalogOnly = b.catalogOnly === true;
    const warnings: string[] = [];
    let startId = '';
    try {
      const fields = await s.request('/field');
      startId =
        fields.find(
          (f: any) => f.schema?.type === 'date' && /^start date$/i.test(f.name),
        )?.id || '';
    } catch {
      warnings.push('capacity:fieldWarning');
    }
    const issues: CapacityIssue[] = [],
      plans: CapacityResult['plans'] = {};
    let token: string | undefined;
    do {
      const r = await s.request('/search/jql', 'POST', {
        jql: b.jql,
        maxResults: 100,
        nextPageToken: token,
        ...(catalogOnly ? {} : { properties: [capacityProperty] }),
        fields: [
          'summary',
          'assignee',
          'project',
          'status',
          'parent',
          'fixVersions',
          'duedate',
          'timeoriginalestimate',
          'timeestimate',
          'updated',
          ...(startId ? [startId] : []),
        ],
      });
      for (const i of r.issues) {
        const f = i.fields;
        issues.push({
          key: i.key,
          title: f.summary || i.key,
          project: f.project?.key || i.key.split('-')[0],
          assignee: f.assignee
            ? { id: f.assignee.accountId, name: f.assignee.displayName, avatarUrl: f.assignee.avatarUrls?.['48x48'] }
            : undefined,
          status: f.status?.name || '',
          category: f.status?.statusCategory?.key || '',
          parent: f.parent?.key || '',
          versions: (f.fixVersions || []).map((v: any) => v.name),
          due: f.duedate || '',
          start: startId ? f[startId] || '' : '',
          estimate: Math.round((f.timeoriginalestimate || 0) / 60),
          remaining:
            f.timeestimate == null ? null : Math.round(f.timeestimate / 60),
          updated: f.updated || '',
        });
        if (catalogOnly) continue;
        const value = i.properties?.[capacityProperty];
        if (value == null || validRemote(value, i.key))
          plans[i.key] = value || null;
        else warnings.push('capacity:propertyWarning');
      }
      token = r.nextPageToken;
    } while (token && issues.length < 1000);
    return {
      issues,
      plans,
      more: !!token,
      warnings: [...new Set(warnings)],
    } satisfies CapacityResult;
  }
  requireValue(
    b.action === 'sync' &&
      typeof b.key === 'string' &&
      /^[A-Z][A-Z0-9_]*-\d+$/.test(b.key) &&
      validRemote(b.value, b.key),
    'errors:value',
  );
  requireValue(
    new TextEncoder().encode(JSON.stringify(b.value)).length <= 32000,
    'capacity:tooLarge',
  );
  const path = `/issue/${b.key}/properties/${capacityProperty}`;
  const read = async () => {
    try {
      return (await s.request(path))?.value ?? null;
    } catch (e) {
      if (e instanceof Problem && e.status === 404) return null;
      throw e;
    }
  };
  const current = await read();
  if (current?.revision === b.value.revision) return current;
  requireValue(
    current === null || validRemote(current, b.key),
    'capacity:propertyWarning',
  );
  requireValue(
    (current?.revision ?? null) === b.expected,
    'capacity:remoteConflict',
  );
  await requireAssignedIssue(s, b.key);
  await s.request(path, 'PUT', b.value);
  const saved = await read();
  requireValue(saved?.revision === b.value.revision, 'capacity:remoteConflict');
  return saved;
}
