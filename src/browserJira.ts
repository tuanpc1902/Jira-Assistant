import { tr } from './i18n';
import { capacityAction } from '../shared/capacityJira';
import { ticketAction } from '../shared/tickets';
import { loadWorklogRange, detail, mutate, Problem, report, favouriteFilters, search, searchOptions, searchUsers, sprintDetails, week, type JiraConnection } from '../shared/jira';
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
const gitScriptId = 'jira-assistant-git-panel';
// Optional panel on Jira issue pages. Registered only for the site the user granted access to,
// and removed on disconnect. Failure never affects the app itself.
async function syncGitPanel(site?: string) {
  const scripting = typeof chrome === 'undefined' ? undefined : chrome.scripting;
  if (!isExtension || !scripting) return;
  try {
    await scripting.unregisterContentScripts({ ids: [gitScriptId] }).catch(() => undefined);
    if (site)
      await scripting.registerContentScripts([{
        id: gitScriptId,
        js: ['jira-git.js'],
        matches: ['https://' + site + '/browse/*', 'https://' + site + '/jira/*', 'https://' + site + '/issues/*'],
        runAt: 'document_idle',
        persistAcrossSessions: true,
      }]);
  } catch {
    // The Git panel on Jira pages is optional.
  }
}
let active: BrowserSession | undefined;
let sessionRequest: Promise<BrowserSession> | undefined;

async function jiraRequest(
  origin: string,
  path: string,
  method: string,
  body: unknown,
  expectedUser: string,
  includeTeamWorklogs = false,
  agile = false,
) {
  if (!/^https:\/\/[a-z0-9-]+\.atlassian\.net$/.test(origin)) return { status: 409 };
  const read =
    method === 'GET' &&
    (path === '/myself' ||
      /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/worklog(?:\/\d+|\?startedAfter=\d+&startedBefore=\d+&maxResults=100&startAt=\d+(?:&expand=properties)?)$/.test(
        path,
      ));
  const query = method === 'POST' && path === '/search/jql';
  const extra =
      /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/(editmeta|transitions\?expand=transitions.fields|comment\?orderBy=-created&maxResults=20(?:&startAt=\d+)?)$/.test(
      path,
    ) && method === 'GET';
  const write =
    (method === 'PUT' && /^\/issue\/[A-Z][A-Z0-9_]*-\d+$/.test(path)) ||
    (method === 'POST' && /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/(transitions|comment)$/.test(path)) ||
    (method === 'POST' && /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/worklog\?adjustEstimate=leave$/.test(path)) ||
    (['PUT', 'DELETE'].includes(method) &&
      /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/worklog\/\d+\?adjustEstimate=leave$/.test(path));
  const issue = method === 'GET' && /^\/issue\/[A-Z][A-Z0-9_]*-\d+\?fields=[a-zA-Z0-9_,]+$/.test(path);
  const property = /^\/issue\/[A-Z][A-Z0-9_]*-\d+\/properties\/jira-assistant\.capacity(?:-calendar)?\.v1$/.test(path);
  const roster = method === 'GET' && (
    /^\/groups\/picker\?query=[^&#?]*&maxResults=50$/.test(path) ||
    /^\/group\/member\?groupId=[^&#?]+&includeInactiveUsers=false&startAt=\d+&maxResults=100$/.test(path)
  );
  const planner = (property && ['GET', 'PUT'].includes(method)) || (path === '/field' && method === 'GET') || roster;
  const sprint = agile && method === 'GET' && /^\/sprint\/\d{1,12}$/.test(path);
  // Read-only lists behind the issue filter: choices, people search and starred filters.
  const filters = method === 'GET' && (
    ['/status', '/issuetype', '/priority', '/label?maxResults=1000', '/filter/favourite?expand=jql'].includes(path) ||
    /^\/project\/search\?maxResults=100&startAt=\d+&orderBy=name$/.test(path) ||
    /^\/user\/search\?query=[^&#?]*&maxResults=20$/.test(path) ||
    /^\/user\/assignable\/search\?issueKey=[A-Z][A-Z0-9_]*-\d+&query=[^&#?]*&maxResults=20$/.test(path)
  );
  if (!read && !query && !write && !issue && !extra && !planner && !sprint && !filters) return { status: 400 };
  const options: RequestInit = {
    credentials: 'include',
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(25000),
    headers: { Accept: 'application/json' },
  };
  try {
    if (write || (property && method === 'PUT')) {
      const check = await fetch(origin + '/rest/api/3/myself', options);
      if (!check.ok) return { status: check.status || 401 };
      if (!expectedUser || (await check.json()).accountId !== expectedUser) return { status: 409 };
    }
    const res = await fetch(origin + (agile ? '/rest/agile/1.0' : '/rest/api/3') + path, {
      ...options,
      method,
      headers: body
        ? { Accept: 'application/json', 'Content-Type': 'application/json' }
        : options.headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (property && method === 'GET' && res.status === 404) return { status: 200, data: null };
    if (!res.ok) return { status: res.status || 401 };
    if (res.status === 204 || (property && method === 'PUT')) return { status: res.status, data: null };
    if (!res.headers.get('content-type')?.includes('application/json')) return { status: 401 };
    const data = await res.json();
    if (path === '/myself') {
      const { accountId, displayName, active, timeZone, locale } = data;
      const avatarUrl = data.avatarUrls?.['48x48'];
      return { status: 200, data: { accountId, displayName, active, timeZone, locale, avatarUrl } };
    }
    // Keep other authors' worklogs out of the extension while preserving pagination offsets.
    if (!includeTeamWorklogs && Array.isArray(data.worklogs))
      data.worklogs = data.worklogs.map((row: any) =>
        row.author?.accountId === expectedUser ? row : {},
      );
    return { status: res.status, data };
  } catch {
    return { status: 0 };
  }
}
async function request(site: string, path: string, method = 'GET', body: unknown = null, account = '', includeTeamWorklogs = false, agile = false) {
  const result = await jiraRequest('https://' + site, path, method, body, account, includeTeamWorklogs, agile);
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
  throw new Problem(result.status, messages[result.status] || tr('errors:http') + ' ' + result.status);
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
    avatarUrl: typeof me.avatarUrl === 'string' && /^https:\/\//i.test(me.avatarUrl) ? me.avatarUrl : undefined,
    timeZone: me.timeZone,
    locale: me.locale,
    currentIssue,
  };
  return {
    user,
    sent: new Map(),
    request: (path, method, body) => request(site, path, method, body, user.id),
    requestAgile: (path, method, body) => request(site, path, method, body, user.id, false, true),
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
    void syncGitPanel(active.user.site);
    if (route === 'connect') localStorage.removeItem('ja-csv-active');
    return active.user;
  }
  if (route === 'disconnect') {
    localStorage.setItem(enabledKey, 'off');
    active = undefined;
    void syncGitPanel();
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
  if (route === 'week') return b.withCoverage === true ? loadWorklogRange(s, b.start, b.end) : week(s, b.start, b.end);
  if (route === 'report') return report(s, b.start, b.end);
  if (route === 'sprint') return sprintDetails(s, b.id);
  if (route === 'capacity') {
    if (b.action === 'actual') {
      const aggregateSession: BrowserSession = {
        ...s,
        request: (path, method, body) => request(s.user.site, path, method, body, s.user.id, true),
      };
      return capacityAction(aggregateSession, b);
    }
    return capacityAction(s, b);
  }
  if (route === 'ticket') return ticketAction(s, b);
  if (route === 'detail') return detail(s, b.key, b.includeDevTeam === true);
  if (route === 'issues') return search(s, b.jql, b.all === true, b.pageToken ?? undefined);
  if (route === 'search-options') return searchOptions(s);
  if (route === 'search-users') return searchUsers(s, b.query);
  if (route === 'favourite-filters') return favouriteFilters(s);
  if (route === 'worklog') return mutate(s, b);
  throw Error(tr('errors:unsupported'));
}
