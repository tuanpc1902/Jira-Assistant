import { randomUUID } from 'node:crypto';
import { Problem, requireValue, type JiraConnection } from '../shared/jira.ts';
export { favouriteFilters, Problem, requireValue, search, searchOptions, searchUsers, week } from '../shared/jira.ts';
type Account = { site: string; name: string; id: string; scope: string; method: 'oauth' | 'token'; avatarUrl?: string };
export type Session = JiraConnection & {
  base: string;
  auth: () => Promise<string>;
  user: Account;
  lastSeen: number;
};

async function json(url: string, auth?: string, method = 'GET', data?: unknown) {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(22000),
      headers: {
        Accept: 'application/json',
        ...(auth ? { Authorization: auth } : {}),
        ...(data ? { 'Content-Type': 'application/json' } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
  } catch {
    throw new Problem(502, 'errors:offline');
  }
  if (!res.ok) {
    const errors: Record<number, string> = {
      400: 'errors:badRequest',
      401: auth?.startsWith('Bearer ') ? 'errors:oauthScope' : 'errors:token',
      403: 'errors:scope',
      404: 'errors:notFound',
      429: 'errors:limit',
    };
    throw new Problem(res.status, errors[res.status] ?? 'errors:request');
  }
  if (res.status === 204 || (method === 'PUT' && /\/properties\/jira-assistant\.capacity(?:-calendar)?\.v1$/.test(url))) return null;
  try {
    return (await res.json()) as any;
  } catch {
    throw new Problem(502, 'errors:response');
  }
}
export function siteName(value: unknown) {
  const site = String(value)
    .trim()
    .toLowerCase()
    .replace(/^https:\/\//, '')
    .replace(/\/$/, '');
  requireValue(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.atlassian\.net$/.test(site), 'errors:site');
  return site;
}
export async function connect(input: any): Promise<Session> {
  const site = siteName(input.site);
  requireValue(
    /^[^\s:]+@[^\s:]+$/.test(input.email) && typeof input.token === 'string' && input.token.trim(),
    'errors:email',
  );
  let base = 'https://' + site;
  if (input.scoped) {
    const { cloudId } = await json(base + '/_edge/tenant_info');
    requireValue(/^[a-f0-9-]{36}$/i.test(cloudId), 'errors:cloud');
    base = 'https://api.atlassian.com/ex/jira/' + cloudId;
  }
  const auth = 'Basic ' + Buffer.from(input.email.trim() + ':' + input.token.trim()).toString('base64');
  return createSession(site, base + '/rest/api/3', async () => auth, 'token');
}
export async function createSession(
  site: string,
  base: string,
  auth: Session['auth'],
  method: Account['method'],
): Promise<Session> {
  const me = await json(base + '/myself', await auth());
  requireValue(me.accountId && me.active, 'errors:disabled');
  const photo = me.avatarUrls?.['48x48'];
  const avatarUrl = typeof photo === 'string' && /^https:\/\//i.test(photo) ? photo : undefined;
  return {
    base,
    auth,
    user: { site, name: me.displayName, id: me.accountId, scope: randomUUID(), method, avatarUrl },
    request: async (path, verb, data) => json(base + path, await auth(), verb, data),
    requestAgile: async (path, verb, data) => {
      const agileBase = base.replace(/\/rest\/api\/3$/, '/rest/agile/1.0');
      requireValue(agileBase !== base, 'errors:request');
      return json(agileBase + path, await auth(), verb, data);
    },
    sent: new Map(),
    lastSeen: Date.now(),
  };
}
