import { tr } from './i18n';
import { ticketAction } from '../shared/tickets';
import { detail, mutate, report, search, week, type JiraConnection } from '../shared/jira';
import type { User } from './model';

export const isExtension = location.protocol === 'chrome-extension:';
const siteKey = 'ja-browser-site';
const enabledKey = 'ja-browser-connect';
const sitePattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.atlassian\.net$/;
const launch = new URLSearchParams(location.hash.slice(1));
export function normalizeSite(input: string) {
  const raw = input.trim();
  let url: URL;
  try {
    url = new URL(raw.includes('://') ? raw : 'https://' + raw);
  } catch {
    throw Error(tr('errors:site'));
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password)
    throw Error(tr('errors:site'));
  const site = url.hostname;
  if (!sitePattern.test(site)) throw Error(tr('errors:site'));
  return site;
}
export function preferredSite() {
  const hint = launch.get('site') || '';
  return sitePattern.test(hint) ? hint : localStorage.getItem(siteKey) || '';
}
function sitePermission(site: string) {
  return { origins: ['https://' + site + '/*'] };
}
type Account = User & { timeZone?: string; locale?: string; currentIssue?: string };
type BrowserSession = JiraConnection & { user: Account };
let active: BrowserSession | undefined;
let sessionRequest: Promise<BrowserSession> | undefined;

async function jiraRequest(
  origin: string,
  path: string,
  method: string,
  body: unknown,
  expectedUser: string,
) {
  if (!/^https:\/\/[a-z0-9-]+\.atlassian\.net$/.test(origin)) return { status: 409 };
  const read =
    method === 'GET' &&
    (path === '/myself' ||
      /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/worklog(?:\/\d+|\?startedAfter=\d+&startedBefore=\d+&maxResults=100&startAt=\d+)$/.test(
        path,
      ));
  const query = method === 'POST' && path === '/search/jql';
  const extra =
    /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/(editmeta|transitions\?expand=transitions.fields|comment\?orderBy=-created&maxResults=20)$/.test(
      path,
    ) && method === 'GET';
  const write =
    (method === 'PUT' && /^\/issue\/[A-Z][A-Z0-9_]*-\d+$/.test(path)) ||
    (method === 'POST' && /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/(transitions|comment)$/.test(path)) ||
    (method === 'POST' && /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/worklog\?adjustEstimate=leave$/.test(path)) ||
    (['PUT', 'DELETE'].includes(method) &&
      /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/worklog\/\d+\?adjustEstimate=leave$/.test(path));
  const issue = method === 'GET' && /^\/issue\/[A-Z][A-Z0-9_]*-\d+\?fields=[a-zA-Z0-9_,]+$/.test(path);
  if (!read && !query && !write && !issue && !extra) return { status: 400 };
  const options: RequestInit = {
    credentials: 'include',
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(25000),
    headers: { Accept: 'application/json' },
  };
  try {
    if (write) {
      const check = await fetch(origin + '/rest/api/3/myself', options);
      if (!check.ok) return { status: check.status || 401 };
      if (!expectedUser || (await check.json()).accountId !== expectedUser) return { status: 409 };
    }
    const res = await fetch(origin + '/rest/api/3' + path, {
      ...options,
      method,
      headers: body
        ? { Accept: 'application/json', 'Content-Type': 'application/json' }
        : options.headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) return { status: res.status || 401 };
    if (res.status === 204) return { status: 204, data: null };
    if (!res.headers.get('content-type')?.includes('application/json')) return { status: 401 };
    const data = await res.json();
    if (path === '/myself') {
      const { accountId, displayName, active, timeZone, locale } = data;
      return { status: 200, data: { accountId, displayName, active, timeZone, locale } };
    }
    // Keep other authors' worklogs out of the extension while preserving pagination offsets.
    if (Array.isArray(data.worklogs))
      data.worklogs = data.worklogs.map((row: any) =>
        row.author?.accountId === expectedUser ? row : {},
      );
    return { status: res.status, data };
  } catch {
    return { status: 0 };
  }
}
async function request(site: string, path: string, method = 'GET', body: unknown = null, account = '') {
  const result = await jiraRequest('https://' + site, path, method, body, account);
  if (result && result.status >= 200 && result.status < 300) return result.data;
  const messages: Record<number, string> = {
    0: tr('errors:network'),
    400: tr('errors:rejected'),
    401: tr('errors:session'),
    403: tr('errors:policy'),
    404: path === '/myself' ? tr('errors:jiraProduct') : tr('errors:missing'),
    409: tr('errors:changed'),
    429: tr('errors:rateLimit'),
  };
  throw Error(messages[result?.status ?? 0] || tr('errors:http') + ' ' + result?.status);
}
async function start(site: string): Promise<BrowserSession> {
  const issue = launch.get('issue') || '';
  const currentIssue =
    launch.get('site') === site && /^[A-Z][A-Z0-9_]*-\d+$/.test(issue) ? issue : undefined;
  const me = await request(site, '/myself');
  if (!me.active || !me.accountId) throw Error(tr('errors:inactive'));
  const user: Account = {
    id: me.accountId,
    name: me.displayName,
    site,
    method: 'browser',
    scope: crypto.randomUUID(),
    timeZone: me.timeZone,
    locale: me.locale,
    currentIssue,
  };
  return {
    user,
    sent: new Map(),
    request: (path, method, body) => request(site, path, method, body, user.id),
  };
}
export async function browserApi(route: string, b: any) {
  if (route === 'session' || route === 'connect') {
    if (route === 'session' && active) return active.user;
    const input = route === 'connect' ? String(b.site || '') : preferredSite();
    if (!input && route === 'session') return null;
    const site = normalizeSite(input);
    if (route === 'session') {
      if (localStorage.getItem(enabledKey) === 'off' || localStorage.getItem('ja-csv-active') === 'yes')
        return null;
      if (
        site !== localStorage.getItem(siteKey) ||
        !(await chrome.permissions.contains(sitePermission(site)))
      )
        return null;
    } else {
      if (!(await chrome.permissions.request(sitePermission(site))))
        throw Error(tr('connect:sitePermission'));
    }
    sessionRequest ??= start(site).finally(() => {
      sessionRequest = undefined;
    });
    active = await sessionRequest;
    localStorage.setItem(siteKey, active.user.site);
    localStorage.setItem(enabledKey, 'on');
    if (route === 'connect') localStorage.removeItem('ja-csv-active');
    return active.user;
  }
  if (route === 'disconnect') {
    localStorage.setItem(enabledKey, 'off');
    active = undefined;
    return null;
  }
  const s = active;
  if (
    !s ||
    b.scope !== s.user.scope ||
    localStorage.getItem(enabledKey) === 'off' ||
    localStorage.getItem(siteKey) !== s.user.site
  )
    throw Error(tr('errors:reconnect'));
  const me = await s.request('/myself');
  if (me.accountId !== s.user.id) throw Error(tr('errors:accountChanged'));
  if (route === 'week') return week(s, b.start, b.end);
  if (route === 'report') return report(s, b.start, b.end);
  if (route === 'ticket') return ticketAction(s, b);
  if (route === 'detail') return detail(s, b.key);
  if (route === 'issues') return search(s, b.jql, b.all === true);
  if (route === 'worklog') return mutate(s, b);
  throw Error(tr('errors:unsupported'));
}
