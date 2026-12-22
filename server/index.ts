import { loadWorklogRange } from '../shared/jira.ts';
import { ticketAction } from '../shared/tickets.ts';
import { capacityAction } from '../shared/capacityJira.ts';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { connect, favouriteFilters, Problem, search, searchOptions, searchUsers, week, type Session } from './client.ts';
import { detail, mutate, report, sprintDetails } from './jira.ts';
import { begin, finish, oauthConfig, receive } from './oauth.ts';
import { generateAiWorkspace, aiProviderStatus, generateAiBugTriage, generateAiCommentReview, generateAiConfigName, listAiProviderModels, testAiProvider } from './aiProviders.ts';

const port = 4317,
  host = '127.0.0.1';
const sessions = new Map<string, Session>();
const idleLimit = 8 * 60 * 60 * 1000;
const expire = () => {
  for (const [id, s] of sessions) if (Date.now() - s.lastSeen >= idleLimit) sessions.delete(id);
};
setInterval(expire, 60_000).unref();
const types: Record<string, string> = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.html': 'text/html; charset=utf-8',
  '.woff2': 'font/woff2',
};
createServer(async (req, res) => {
  const url = req.url ?? '/';
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https://*.atlassian.net https://*.prod.public.atl-paas.net; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'; form-action 'self'",
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const send = (data: any, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  };
  try {
    const redirect = (location: string) => {
      res.writeHead(303, { Location: location });
      res.end();
    };
    const sid = req.headers.cookie?.match(/(?:^|; )ja=([a-f0-9]{64})/)?.[1] ?? '';
    const login = (account: Session) => {
      const token = randomBytes(32).toString('hex');
      sessions.delete(sid);
      sessions.set(token, account);
      return `ja=${token}; HttpOnly; SameSite=Strict; Path=/api`;
    };
    if (req.headers.host === 'localhost:' + port && req.method === 'GET') {
      const origin = 'http://' + host + ':' + port;
      if (url.startsWith('/oauth/callback?')) {
        const handle = receive(new URL(url, origin).searchParams);
        return redirect(origin + (handle ? '/api/oauth/finish?handle=' + handle : '/#oauth-expired'));
      }
      return redirect(origin + '/');
    }
    if (req.headers.host !== host + ':' + port) throw new Problem(403, 'errors:local');
    if (req.method === 'GET') {
      if (url.startsWith('/api/oauth/finish?')) {
        const browser = req.headers.cookie?.match(/(?:^|; )ja_flow=([a-f0-9]{64})/)?.[1] ?? '';
        const clear = 'ja_flow=; Max-Age=0; Path=/api/oauth; HttpOnly; SameSite=Lax';
        try {
          const account = await finish(
            new URL(url, 'http://' + host).searchParams.get('handle') || '',
            browser,
          );
          res.setHeader('Set-Cookie', [clear, login(account)]);
          return redirect('/#oauth-connected');
        } catch (e) {
          res.setHeader('Set-Cookie', clear);
          const cause =
            e instanceof Error && ['expired', 'site', 'denied', 'resources'].includes(e.message)
              ? e.message
              : 'failure';
          return redirect('/#oauth-' + cause);
        }
      }
      const file = url === '/' ? 'index.html' : url.slice(1);
      if (!/^(index\.html|mark\.svg|assets\/[a-zA-Z0-9._-]+)$/.test(file) || !types[extname(file)])
        throw new Problem(404, 'errors:missingPage');
      const data = await readFile(join(import.meta.dirname, '../dist', file));
      res.writeHead(200, { 'Content-Type': types[extname(file)] });
      res.end(data);
      return;
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + host + ':' + port ||
      req.headers['content-type'] !== 'application/json'
    )
      throw new Problem(403, 'errors:invalid');
    let buf = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      buf += chunk;
      if (buf.length > 65000) throw new Problem(413, 'errors:large');
    }
    const b = JSON.parse(buf);
    expire();
    const s = sessions.get(sid);
    if (s) s.lastSeen = Date.now();
    if (url === '/api/session') return send(s?.user ?? null);
    if (url === '/api/ai-provider/status') return send(aiProviderStatus());
    if (url === '/api/ai-provider/test') return send(await testAiProvider(b?.provider, b?.model));
    if (url === '/api/ai-provider/models') return send(await listAiProviderModels(b?.provider));
    if (url === '/api/ai-provider/config-name') return send(await generateAiConfigName(b?.provider, b?.model, b?.kind, b?.content, b?.configuredModel));
    if (url === '/api/ai-provider/text-workspace') return send(await generateAiWorkspace(b?.provider, b?.model, b?.task, b?.content, b?.configuredModel));
    if (url === '/api/ai-provider/bug-triage') return send(await generateAiBugTriage(b?.provider, b?.model, b?.content, b?.fsExcerpt, b?.configuredModel));
    if (url === '/api/ai-provider/comment-review') return send(await generateAiCommentReview(b?.provider, b?.model, b?.context, b?.content, b?.configuredModel, b?.options));
    if (url === '/api/oauth/config') return send(await oauthConfig());
    if (url === '/api/oauth/start') {
      const flow = await begin(b.site);
      res.setHeader(
        'Set-Cookie',
        `ja_flow=${flow.browser}; HttpOnly; SameSite=Lax; Path=/api/oauth; Max-Age=600`,
      );
      return send({ location: flow.location });
    }
    if (url === '/api/connect') {
      const account = await connect(b);
      res.setHeader('Set-Cookie', login(account));
      return send(account.user);
    }
    if (!s || s.user.scope !== b.scope) throw new Problem(409, 'errors:changedSession');
    if (url === '/api/disconnect') {
      sessions.delete(sid);
      res.setHeader('Set-Cookie', 'ja=; Max-Age=0; Path=/api; HttpOnly; SameSite=Strict');
      return send(null);
    }
    if (url === '/api/issues') return send(await search(s, b.jql, b.all === true, b.pageToken ?? undefined));
    if (url === '/api/search-options') return send(await searchOptions(s));
    if (url === '/api/search-users') return send(await searchUsers(s, b.query));
    if (url === '/api/favourite-filters') return send(await favouriteFilters(s));
    if (url === '/api/sprint') return send(await sprintDetails(s, b.id));
    if (url === '/api/ticket') return send(await ticketAction(s, b));
    if (url === '/api/detail') return send(await detail(s, b.key, b.includeDevTeam === true));
    if (url === '/api/week') return send(await (b.withCoverage === true ? loadWorklogRange(s, b.start, b.end) : week(s, b.start, b.end)));
    if (url === '/api/report') return send(await report(s, b.start, b.end));
    if (url === '/api/capacity') return send(await capacityAction(s, b));
    if (url === '/api/worklog') return send(await mutate(s, b));
    throw new Problem(404, 'errors:missingPage');
  } catch (e) {
    if (e instanceof Problem) send({ error: e.message }, e.status);
    else send({ error: 'errors:request' }, 500);
  }
}).listen(port, host, () => {
  const address = `http://${host}:${port}`;
  console.log('Jira Assistant  ' + address);
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    spawn('explorer.exe', [address], { stdio: 'ignore', windowsHide: true }).on('error', () =>
      console.log('Open ' + address),
    );
  }
});
