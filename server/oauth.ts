import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { randomBytes } from 'node:crypto';
import { createSession, Problem, siteName, type Session } from './client.ts';

export const callback = 'http://localhost:4317/oauth/callback';
const scopes = ['read:jira-user', 'read:jira-work', 'write:jira-work', 'read:sprint:jira-software'];
const random = () => randomBytes(32).toString('hex');
type Flow = { site: string; browser: string; expires: number; code?: string; denied?: boolean };
const flows = new Map<string, Flow>();
setInterval(() => {
  for (const [key, v] of flows) if (v.expires < Date.now()) flows.delete(key);
}, 60000).unref();

async function credentials() {
  let file: Record<string, string | undefined> = {};
  try {
    file = parseEnv(await readFile(new URL('../.env', import.meta.url), 'utf8'));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw new Problem(500, 'errors:oauthRead');
  }
  const client_id = (process.env.ATLASSIAN_CLIENT_ID || file.ATLASSIAN_CLIENT_ID)?.trim();
  const client_secret = (process.env.ATLASSIAN_CLIENT_SECRET || file.ATLASSIAN_CLIENT_SECRET)?.trim();
  if (client_id && client_secret) return { client_id, client_secret };
}
export async function oauthConfig() {
  return { ready: !!(await credentials()), callback };
}
export async function begin(siteInput: unknown) {
  const site = siteName(siteInput);
  const config = await credentials();
  if (!config) throw new Problem(400, 'errors:oauthSetup');
  const browser = random(),
    state = random();
  flows.set(state, { browser, site, expires: Date.now() + 600000 });
  const params = new URLSearchParams({
    audience: 'api.atlassian.com',
    client_id: config.client_id,
    scope: [...scopes, 'offline_access'].join(' '),
    redirect_uri: callback,
    state,
    response_type: 'code',
    prompt: 'consent',
  });
  return { browser, location: 'https://auth.atlassian.com/authorize?' + params };
}

// The public callback is on localhost. Only a short-lived handle crosses back to the 127.0.0.1 app.
export function receive(params: URLSearchParams) {
  const state = params.get('state') || '';
  const flow = flows.get(state);
  if (!flow || flow.expires < Date.now() || flow.code || flow.denied) return null;
  flows.delete(state);
  const handle = random();
  flows.set(handle, {
    ...flow,
    code: params.get('code') || '',
    denied: params.has('error') || !params.get('code'),
    expires: Date.now() + 60000,
  });
  return handle;
}
async function token(grant: Record<string, string>) {
  const config = await credentials();
  if (!config) throw new Problem(401, 'errors:oauthMissing');
  let r: Response;
  try {
    r = await fetch('https://auth.atlassian.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ ...config, ...grant }),
    });
  } catch {
    throw new Problem(502, 'errors:atlassian');
  }
  if (!r.ok) throw new Problem(401, 'errors:oauthInvalid');
  const data = (await r.json()) as { access_token: string; expires_in: number; refresh_token?: string };
  if (!data.access_token || !(data.expires_in > 0)) throw new Problem(401, 'errors:noAccess');
  return data;
}
export async function finish(handle: string, browser: string): Promise<Session> {
  const flow = flows.get(handle);
  if (!flow || flow.browser !== browser || flow.expires < Date.now()) throw new Error('expired');
  flows.delete(handle);
  if (flow.denied) throw new Error('denied');
  if (!flow.code) throw new Error('expired');
  let grant = await token({ grant_type: 'authorization_code', code: flow.code, redirect_uri: callback });
  let expires = Date.now() + grant.expires_in * 1000;
  let pending: Promise<void> | undefined;
  async function authorization() {
    if (Date.now() >= expires - 90000) {
      if (!grant.refresh_token) throw new Problem(401, 'errors:oauthExpired');
      pending ??= token({ grant_type: 'refresh_token', refresh_token: grant.refresh_token })
        .then((fresh) => {
          grant = fresh;
          expires = Date.now() + fresh.expires_in * 1000;
        })
        .finally(() => {
          pending = undefined;
        });
      await pending;
    }
    return 'Bearer ' + grant.access_token;
  }
  const r = await fetch('https://api.atlassian.com/oauth/token/accessible-resources', {
    headers: { Authorization: await authorization(), Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
  });
  if (!r.ok) throw new Error('resources');
  const resources = (await r.json()) as { id: string; url: string; scopes: string[] }[];
  const selected = resources.find(
    (x) =>
      x.url?.toLowerCase().replace(/\/$/, '') === 'https://' + flow.site &&
      scopes.every((scope) => x.scopes?.includes(scope)),
  );
  if (!selected || !/^[0-9a-f-]{36}$/i.test(selected.id)) throw new Error('site');
  return createSession(
    flow.site,
    'https://api.atlassian.com/ex/jira/' + selected.id + '/rest/api/3',
    authorization,
    'oauth',
  );
}
