import { tr } from './i18n';
import { useState, useEffect, useRef, type ReactNode } from 'react';
import { isExtension, preferredSite, normalizeSite } from './browserJira';
import { OAuth, CsvPanel } from './alternatives';
import {
  X,
  Check,
  Search,
  Eye,
  EyeOff,
  AlertTriangle,
  Cloud,
  ChevronDown,
  Bookmark,
  Bug,
  SquareCheck,
  Pause,
  Play,
  Square,
  RotateCcw,
  Timer as TimerIcon,
} from 'lucide-react';
import {
  type Issue,
  type Store,
  type Log,
  type Timer,
  type User,
  clock,
  day,
  local,
  duration,
  fmt,
  api,
  label,
  errorText,
  overlaps,
  pad,
} from './model';
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <div className="between modalhead">
        <h2>{title}</h2>
        <button type="button" className="icon" onClick={close} aria-label={tr('common:close')}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Kind({ kind }: { kind?: string }) {
  return (
    <span className={'kind ' + (kind === 'Bug' ? 'bug' : kind === 'Story' ? 'story' : '')}>
      {kind === 'Bug' ? <Bug /> : kind === 'Story' ? <Bookmark /> : <SquareCheck />}
    </span>
  );
}
export function Connection({
  done,
  close,
  user,
  offline,
  change,
  initialError = '',
}: {
  initialError?: string;
  done: (u: User | null) => void;
  close: () => void;
  user: User | null;
  offline: boolean;
  change: (items?: Issue[]) => void;
}) {
  const [method, switchTo] = useState(
    isExtension ? tr('connect:tab') : offline && !location.hash.startsWith('#oauth-') ? 'CSV' : 'OAuth',
  );
  const [site, setSite] = useState(() => (isExtension ? preferredSite() : ''));
  let signInUrl: string | undefined;
  if (isExtension) {
    try {
      signInUrl = 'https://' + normalizeSite(site) + '/jira';
    } catch {}
  }
  const [err, setErr] = useState(initialError),
    [pending, wait] = useState(false),
    [see, show] = useState(false);
  return (
    <Modal title={user ? tr('connect:account') : tr('connect:cloud')} close={() => !pending && close()}>
      {!user && (
        <div className={isExtension ? 'switch' : 'switch methods'}>
          {(isExtension ? [tr('connect:tab'), 'CSV'] : ['OAuth', 'API token', 'CSV']).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={method === m}
              disabled={pending}
              className={method === m ? 'selected' : ''}
              onClick={() => {
                switchTo(m);
                setErr('');
              }}
            >
              {m}
            </button>
          ))}
        </div>
      )}
      {!user && method === 'OAuth' ? (
        <OAuth close={close} />
      ) : !user && method === 'CSV' ? (
        <CsvPanel active={offline} change={change} />
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            wait(true);
            setErr('');
            try {
              done(
                await api<User | null>(
                  user ? 'disconnect' : 'connect',
                  user ? { scope: user.scope } : values,
                ),
              );
            } catch (e) {
              setErr(errorText(e));
            } finally {
              wait(false);
            }
          }}
        >
          {user ? (
            <>
              <p>
                {user.name} · {user.site} ·{' '}
                {isExtension ? 'Chrome' : user.method === 'oauth' ? 'OAuth 2.0' : 'API token'}
              </p>
              {isExtension && (
                <div className="authSetup">
                  <b>{tr('connect:profile')}</b>
                  <small>
                    {tr('connect:timezone')} {user.timeZone || '-'}
                  </small>
                  <small>
                    {tr('connect:language')} {user.locale || '-'}
                  </small>
                  <small>
                    {tr('connect:device')} {Intl.DateTimeFormat().resolvedOptions().timeZone}
                  </small>
                </div>
              )}
              <p className="muted">
                {isExtension ? tr('connect:stop') : tr('connect:remove')} {tr('connect:retain')}
              </p>
            </>
          ) : isExtension ? (
            <>
              <label>
                {tr('connect:site')}
                <input
                  name="site"
                  value={site}
                  required
                  autoFocus
                  onChange={(e) => setSite(e.target.value)}
                  placeholder="company.atlassian.net"
                />
              </label>
              <p>{tr('connect:browser')}</p>
              {signInUrl && (
                <a href={signInUrl} target="_blank" rel="noreferrer">
                  {tr('connect:siteLogin')}
                </a>
              )}
            </>
          ) : (
            <>
              <p className="muted">{tr('connect:tokenIntro')}</p>
              <label>
                {tr('connect:site')}
                <input
                  required
                  autoFocus
                  name="site"
                  placeholder="company.atlassian.net"
                  autoComplete="off"
                />
              </label>
              <label>
                {tr('connect:email')}
                <input
                  required
                  type="email"
                  name="email"
                  placeholder="you@company.com"
                  autoComplete="username"
                />
              </label>
              <label>
                API token
                <div className="inputicon">
                  <input
                    type={see ? 'text' : 'password'}
                    required
                    name="token"
                    autoComplete="off"
                    placeholder={tr('connect:paste')}
                  />
                  <button
                    className="icon"
                    type="button"
                    aria-label={tr('connect:reveal')}
                    onClick={() => show(!see)}
                  >
                    {see ? <EyeOff /> : <Eye />}
                  </button>
                </div>
              </label>
              <label className="check">
                <input type="checkbox" name="scoped" defaultChecked />
                {tr('connect:scoped')}
              </label>
              <small>{tr('connect:memory')}</small>
            </>
          )}
          {err && <p className="warn">{err}</p>}
          <footer>
            <button type="button" disabled={pending} onClick={close}>
              {tr('common:cancel')}
            </button>
            <button
              disabled={pending || (isExtension && !user && !site)}
              className="button button-primary"
            >
              <Cloud />
              {pending
                ? tr('common:processing')
                : user
                  ? tr('connect:disconnect')
                  : tr('connect:connect')}
            </button>
          </footer>
        </form>
      )}
    </Modal>
  );
}
export function Picker({
  issues,
  select,
  user,
  close,
}: {
  issues: Issue[];
  select: (i: Issue) => void;
  user: User | null;
  close: () => void;
}) {
  const [q, setQ] = useState(''),
    [found, setFound] = useState(issues),
    [msg, setMsg] = useState('');
  useEffect(() => {
    const query = q.trim();
    if (!query || !user) {
      setFound(
        issues.filter((i) => (i.key + ' ' + i.title).toLowerCase().includes(query.toLowerCase())),
      );
      return;
    }
    let active = true;
    setMsg(tr('ticket:searching'));
    setFound([]);
    const id = setTimeout(() => {
      const jql = /^[a-z][a-z0-9_]*-\d+$/i.test(query)
        ? 'key = ' + query.toUpperCase()
        : 'summary ~ ' + JSON.stringify(query) + ' ORDER BY updated DESC';
      api<{ items: Issue[] }>('issues', { scope: user.scope, jql })
        .then((r) => {
          if (active) {
            setFound(r.items);
            setMsg('');
          }
        })
        .catch((e) => active && setMsg(errorText(e)));
    }, 420);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [q, user, issues]);
  return (
    <Modal title={tr('ticket:choose')} close={close}>
      <div className="inputicon search">
        <Search />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr('ticket:searchBy')}
        />
      </div>
      <div className="list">
        {found.map((i) => (
          <button key={i.key} className="option" onClick={() => select(i)}>
            <Kind kind={i.kind} />
            <span>
              {label(i.key) && <small>{i.key} · </small>}
              {i.title}
            </span>
          </button>
        ))}
        {!found.length && <p className="muted">{msg || tr('ticket:none')}</p>}
      </div>
    </Modal>
  );
}
type EditorProps = {
  remove?: () => void;
  post?: (l: Log) => Promise<void>;
  item: Log;
  issues: Issue[];
  user: User | null;
  logs: Log[];
  close: () => void;
  save: (l: Log) => Promise<void>;
  busy: boolean;
  err: string;
};
export function Editor({ remove, post, item, issues, user, logs, close, save, busy, err }: EditorProps) {
  const [r, set] = useState(item),
    [date, dateSet] = useState(day(item.start)),
    [time, timeSet] = useState(clock(item.start)),
    [to, toSet] = useState(clock(item.start + item.seconds * 1000)),
    [rest, restSet] = useState('0'),
    [str, type] = useState(fmt(item.seconds)),
    [range, mode] = useState(false),
    [pick, picking] = useState(false);
  const start = local(date, time);
  const seconds = range ? (local(date, to) - start) / 1000 - Number(rest) * 60 : duration(str);
  const entry = { ...r, start, seconds };
  const invalid =
    !date ||
    !time ||
    !Number.isFinite(start) ||
    !(seconds >= 60 && seconds <= 86400) ||
    seconds % 60 !== 0 ||
    Number(rest) < 0 ||
    !!(user && item.synced && start > Date.now());
  const conflicts = logs.filter((l) => overlaps(entry, l));
  return (
    <Modal
      title={
        item.synced ? tr('worklog:edit') : item.key ? tr('worklog:editDraft') : tr('worklog:create')
      }
      close={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid && r.key && !busy) {
            if (post) {
              if (start <= Date.now()) void post(entry);
            } else void save(entry);
          }
        }}
      >
        <label>
          {tr('ticket:issues')}
          <button
            type="button"
            disabled={item.synced}
            className="selector"
            onClick={() => picking(true)}
          >
            <span>
              {r.key ? [label(r.key), r.title].filter(Boolean).join(' · ') : tr('ticket:select')}
            </span>
            <ChevronDown />
          </button>
        </label>
        <div className="fields">
          <label>
            {tr('calendar:day')}
            <input
              required
              type="date"
              value={date}
              max={user && item.synced ? day(Date.now()) : undefined}
              onChange={(e) => dateSet(e.target.value)}
            />
          </label>
          <label>
            {tr('worklog:start')}
            <input required type="time" value={time} onChange={(e) => timeSet(e.target.value)} />
          </label>
        </div>
        <div className="switch">
          {[tr('worklog:duration'), tr('worklog:interval')].map((t, i) => (
            <button
              type="button"
              className={range === !!i ? 'selected' : ''}
              key={t}
              onClick={() => mode(!!i)}
            >
              {t}
            </button>
          ))}
        </div>
        {range ? (
          <div className="fields">
            <label>
              {tr('worklog:end')}
              <input required type="time" value={to} onChange={(e) => toSet(e.target.value)} />
            </label>
            <label>
              {tr('worklog:break')}
              <input
                type="number"
                min="0"
                required
                value={rest}
                onChange={(e) => restSet(e.target.value)}
              />
            </label>
          </div>
        ) : (
          <label>
            {tr('worklog:duration')}
            <input
              value={str}
              required
              onChange={(e) => type(e.target.value)}
              placeholder={tr('worklog:format')}
            />
          </label>
        )}
        <label>
          {tr('worklog:note')}
          <textarea
            maxLength={4000}
            value={r.note}
            placeholder={tr('worklog:prompt')}
            onChange={(e) => set({ ...r, note: e.target.value })}
          />
        </label>
        {invalid ? (
          <div className="warn">{tr('worklog:invalid')}</div>
        ) : (
          <div className="between">
            <small>{tr('worklog:worked')}</small>
            <strong>{fmt(seconds)}</strong>
          </div>
        )}
        {!invalid && conflicts.length > 0 && (
          <p className="warn">
            <AlertTriangle /> {tr('worklog:overlap')} {conflicts[0].title}
            {tr('worklog:check')}
          </p>
        )}
        {post && start > Date.now() && <p className="warn">{tr('calendar:future')}</p>}
        {err && <p className="warn">{err}</p>}
        <footer>
          <button type="button" onClick={close}>
            {tr('common:cancel')}
          </button>
          {remove && (
            <button className="danger" type="button" disabled={busy} onClick={remove}>
              {tr('common:delete')}
            </button>
          )}
          {post && (
            <button type="button" disabled={busy || invalid || !r.key} onClick={() => void save(entry)}>
              {tr('worklog:save')}
            </button>
          )}
          <button
            className="button button-primary"
            disabled={busy || invalid || !r.key || (!!post && start > Date.now())}
          >
            <Check />
            {post
              ? tr('worklog:submit')
              : item.synced
                ? user
                  ? tr('worklog:update')
                  : tr('ticket:save')
                : tr('worklog:save')}
          </button>
        </footer>
      </form>
      {pick && (
        <Picker
          issues={issues}
          user={user}
          close={() => picking(false)}
          select={(i) => {
            set({ ...r, key: i.key, title: i.title });
            picking(false);
          }}
        />
      )}
    </Modal>
  );
}

export function timePassed(t: Timer) {
  return t.elapsed + (t.running ? Math.max(0, Date.now() - t.running) : 0);
}
export function Stopwatch({
  timer,
  change,
  choose,
  finish,
}: {
  timer: Store['timer'];
  change: (t?: Timer) => void;
  choose: () => void;
  finish: () => void;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!timer?.running) return;
    const id = setInterval(() => tick((x) => x + 1), 500);
    return () => clearInterval(id);
  }, [timer]);
  const elapsed = timer ? Math.floor(timePassed(timer) / 1000) : 0;
  const text =
    pad(Math.floor(elapsed / 3600)) + ':' + pad(Math.floor(elapsed / 60) % 60) + ':' + pad(elapsed % 60);
  return (
    <section className="stopwatch">
      <div className="between">
        <h3>
          <TimerIcon />
          {tr('timer:title')}
        </h3>
        {timer && (
          <button
            className="glass icon"
            aria-label={tr('timer:cancel')}
            title={tr('timer:cancel')}
            onClick={() => {
              if (confirm(tr('timer:confirm'))) change();
            }}
          >
            <RotateCcw />
          </button>
        )}
      </div>
      <div className="between timerbody">
        <b>{text}</b>
        <div className="row">
          {timer && (
            <button
              className="stop"
              title={tr('timer:finish')}
              aria-label={tr('timer:finish')}
              onClick={finish}
            >
              <Square fill="currentColor" />
            </button>
          )}
          <button
            className="play"
            aria-label={timer?.running ? tr('timer:pause') : tr('worklog:start')}
            title={timer?.running ? tr('timer:pause') : tr('worklog:start')}
            onClick={() =>
              timer
                ? change({
                    ...timer,
                    elapsed: timePassed(timer),
                    running: timer.running ? 0 : Date.now(),
                  })
                : choose()
            }
          >
            {timer?.running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
        </div>
      </div>
      <button className="timerselect" onClick={choose} disabled={!!timer}>
        <span>
          {timer ? [label(timer.key), timer.title].filter(Boolean).join(' · ') : tr('timer:select')}
        </span>
        {!timer && <ChevronDown />}
      </button>
    </section>
  );
}
