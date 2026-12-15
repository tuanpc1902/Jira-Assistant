import { tr } from './i18n';
import { Calendar } from './Calendar';
import { Report } from './Report';
import { TicketDetails } from './TicketDetails';
import { CalendarRange, Monitor, Languages } from 'lucide-react';
import { language, setLanguage } from './i18n';
import { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BookOpenCheck,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FilePenLine,
  Info,
  ListChecks,
  MoreHorizontal,
  Moon,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import '@fontsource-variable/inter/index.css';
import './style.css';
import {
  type User,
  type Issue,
  type Log,
  type Store,
  day,
  add,
  monday,
  local,
  fmt,
  total,
  short,
  weekdays,
  clock,
  api,
  errorText,
  label,
  defaults,
  dateVN,
  overlaps,
} from './model';
import { Connection, Editor, Kind, Modal, Picker, Stopwatch, timePassed } from './components';
import { inCsvMode, savedIssues, setCsvMode } from './offline';
import { isExtension } from './browserJira';
import { validateWorklogPolicy } from './worklogPolicy';
import { recordWorklogAction } from './worklogAudit';

function applyTheme(dark: boolean) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
}
const scheme = matchMedia('(prefers-color-scheme: dark)');
let preference = localStorage.getItem('ja-theme') || 'system';
function sync() {
  applyTheme(preference === 'system' ? scheme.matches : preference === 'dark');
}
scheme.addEventListener('change', sync);
sync();
function Preference({
  label,
  value,
  options,
  change,
  children,
}: {
  label: string;
  value: string;
  options: [string, string][];
  change: (v: string) => void;
  children: React.ReactNode;
}) {
  const root = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (root.current && !root.current.contains(e.target as Node)) root.current.open = false;
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  function close() {
    if (root.current) {
      root.current.open = false;
      root.current.querySelector('summary')?.focus();
    }
  }
  return (
    <details
      ref={root}
      className="pref-menu"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <summary title={label} aria-label={label}>
        {children}
      </summary>
      <div className="pref-list" role="group" aria-label={label}>
        {options.map(([id, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => {
              change(id);
              close();
            }}
          >
            {text}
            {value === id && <Check />}
          </button>
        ))}
      </div>
    </details>
  );
}
function ThemeSwitch({ change }: { change: (v: 'vi' | 'en') => void }) {
  const [theme, choose] = useState(preference);
  return (
    <>
      <Preference
        label={tr('common:theme')}
        value={theme}
        options={['system', 'light', 'dark'].map((v) => [v, tr('common:' + v)])}
        change={(v) => {
          preference = v;
          localStorage.setItem('ja-theme', v);
          choose(v);
          sync();
        }}
      >
        {theme === 'system' ? <Monitor /> : theme === 'dark' ? <Moon /> : <Sun />}
      </Preference>
      <Preference
        label={tr('common:language')}
        value={language}
        options={[
          ['vi', 'Tiếng Việt'],
          ['en', 'English'],
        ]}
        change={(v) => change(v === 'en' ? 'en' : 'vi')}
      >
        {language.toUpperCase()}
      </Preference>
    </>
  );
}
function App() {
  const [user, set] = useState<User | null | undefined>();
  const [error, setError] = useState('');
  const [connecting, showConnection] = useState(true);
  const [, redraw] = useState(language);
  useEffect(() => {
    localStorage.removeItem('ja-v1-demo');
    localStorage.removeItem('ja-demo-tickets');
    api<User | null>('session')
      .then(set)
      .catch((e) => {
        setError(errorText(e));
        set(null);
      });
  }, []);
  if (user === undefined) return <div className="loading">{tr('common:opening')}</div>;
  if (!user && !inCsvMode())
    return (
      <main className="wrap">
        <div className="between">
          <h1>Jira Assistant</h1>
          <div className="row">
            <ThemeSwitch
              change={(v) => {
                setLanguage(v);
                redraw(v);
              }}
            />
          </div>
        </div>
        <button className="button button-primary" onClick={() => showConnection(true)}>
          {tr('connect:connect')}
        </button>
        {connecting && (
          <Connection
            user={null}
            offline={false}
            initialError={error}
            done={(u) => {
              setError('');
              set(u);
            }}
            close={() => showConnection(false)}
            change={(items) => {
              setCsvMode(items);
              location.reload();
            }}
          />
        )}
      </main>
    );
  return (
    <Work
      key={user?.scope || 'csv'}
      user={user}
      setUser={(u) => {
        setError('');
        showConnection(true);
        set(u);
      }}
    />
  );
}
function Work({ user, setUser }: { user: User | null; setUser: (v: User | null) => void }) {
  const [, redraw] = useState(language);
  const tabs = [tr('common:worklog'), tr('ticket:issues'), tr('common:sheet'), tr('common:calendar'), tr('report:title')];
  const titles = [tr('worklog:title'), tr('ticket:title'), tr('worklog:weekly'), tr('calendar:title'), tr('report:title')];
  const offline = !user && inCsvMode();
  const localAction = tr('csv:save');
  const [now, setNow] = useState(Date.now()),
    today = day(now);
  const [date, select] = useState(today),
    [tab, go] = useState(0);
  const first = monday(date),
    days = weekdays().map((_, i) => add(first, i)),
    next = add(first, 7);
  const key = 'ja-v1-' + (user ? user.site + '-' + user.id : 'offline-csv');
  const [store, setStore] = useState<Store>(() => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : { logs: [] };
  });
  const current = useRef(store);
  const [server, setServer] = useState<Log[]>([]),
    [issues, setIssues] = useState<Issue[]>(() => (user ? [] : savedIssues()));
  const [loading, load] = useState(false),
    [ready, mark] = useState(!user),
    [syncError, fail] = useState(''),
    [refresh, reload] = useState(0);
  const [query, type] = useState(''),
    [queryError, hint] = useState(''),
    [results, found] = useState<Issue[] | null>(null);
  const [syncMode, setMode] = useState(() => localStorage.getItem('ja-sync') || 'manual');
  const [pollFailed, stopPolling] = useState(false);
  const [popup, show] = useState(!user && location.hash.startsWith('#oauth-') ? 'connect' : ''),
    [editing, edit] = useState<Log | null>(null),
    [menu, open] = useState('');
  const [notice, tell] = useState(
      user && location.hash === '#oauth-connected'
        ? tr('connect:connected') + ' ' + user.site + ' · OAuth'
        : '',
    ),
    [busy, wait] = useState(false),
    [err, error] = useState('');
  const [chosen, choose] = useState<string[]>([]);
  const [ticket, viewTicket] = useState('');
  const [timerIdle, setTimerIdle] = useState(false);
  function details(key: string) {
    viewTicket(key);
    show('ticket');
  }
  const timer = store.timer;
  useEffect(() => {
    if (!timer?.running) {
      setTimerIdle(false);
      return;
    }
    let lastActivity = Date.now();
    const activity = () => {
      lastActivity = Date.now();
      setTimerIdle(false);
    };
    const checkIdle = () => setTimerIdle(Date.now() - lastActivity >= 45 * 60 * 1000);
    const events = ['pointerdown', 'keydown', 'mousemove', 'touchstart'];
    events.forEach((name) => window.addEventListener(name, activity, { passive: true }));
    const interval = window.setInterval(checkIdle, 30_000);
    return () => {
      events.forEach((name) => window.removeEventListener(name, activity));
      window.clearInterval(interval);
    };
  }, [timer?.running, timer?.start]);
  function pauseIdleTimer() {
    const active = current.current.timer;
    if (!active?.running) return;
    save({ ...current.current, timer: { ...active, elapsed: timePassed(active), running: 0 } });
    setTimerIdle(false);
  }
  useEffect(() => {
    if (user && location.hash.startsWith('#oauth-')) history.replaceState(null, '', '/');
  }, [user]);
  const lock = useRef(false);
  function save(v: Store) {
    localStorage.setItem(key, JSON.stringify(v));
    current.current = v;
    setStore(v);
  }
  function close() {
    if (lock.current) return;
    show('');
    edit(null);
    error('');
    open('');
  }
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => tell(''), 4200);
    return () => clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    function changed(e: StorageEvent) {
      if (e.key === key && e.newValue) {
        const state = JSON.parse(e.newValue);
        current.current = state;
        setStore(state);
      }
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [key]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    stopPolling(false);
    load(true);
    fail('');
    const req = { scope: user.scope, start: local(first), end: local(next) };
    const weekRequest = api<Log[]>('week', req)
      .then((items) => {
        if (active) {
          setServer(items);
          mark(true);
        }
      })
      .catch((e) => {
        if (active) {
          fail(errorText(e));
          mark(false);
          stopPolling(true);
        }
      });
    const issueRequest = api<{ items: Issue[] }>('issues', { scope: user.scope, jql: defaults })
      .then((r) => {
        if (active) {
          setIssues(r.items);
        }
      })
      .catch((e) => {
        if (active) {
          hint(errorText(e));
          stopPolling(true);
        }
      });
    Promise.all([weekRequest, issueRequest]).finally(() => {
      if (active) load(false);
    });
    return () => {
      active = false;
    };
  }, [first, user, refresh]);
  useEffect(() => {
    const delay = Number(syncMode);
    if (!user || loading || busy || popup || pollFailed || ![3000, 5000].includes(delay)) return;
    const timer = setInterval(() => {
      if (!document.hidden) reload((n) => n + 1);
    }, delay);
    return () => clearInterval(timer);
  }, [user, loading, busy, popup, pollFailed, syncMode]);
  const logs = [...server, ...store.logs]
    .filter((l) => day(l.start) >= first && day(l.start) < next)
    .sort((a, b) => a.start - b.start);
  const rows = (d: string) => logs.filter((l) => day(l.start) === d);
  const logged = (ls: Log[]) => total(ls.filter((l) => l.synced));
  const daily = rows(date),
    drafts = logs.filter((l) => !l.synced),
    weektime = logged(logs),
    dailytime = logged(daily);
  const reviewed = drafts.filter((l) => chosen.includes(l.id));
  function changeDate(d: string) {
    select(d);
    open('');
    if (monday(d) !== first && user) {
      mark(false);
      setServer([]);
    }
  }
  function pick(i: Issue) {
    if (timer) {
      tell(tr('timer:stop'));
      return;
    }
    const start = Date.now();
    save({
      ...current.current,
      timer: { key: i.key, title: i.title, start, elapsed: 0, running: start },
    });
    show('');
    go(0);
    changeDate(day(start));
  }
  function create(i?: Issue, d = date, selectedStart?: number, duration = 3600, note = '') {
    const start = d === day(Date.now()) ? Math.floor(Date.now() / 60000) * 60000 : local(d, '09:00');
    edit({
      id: crypto.randomUUID(),
      key: i?.key || '',
      title: i?.title || '',
      start: selectedStart ?? start,
      seconds: duration,
      note,
      synced: false,
    });
    show('editor');
  }
  function stop() {
    if (!timer) return;
    const elapsed = timePassed(timer);
    const seconds = Math.max(60, Math.round(elapsed / 60000) * 60);
    const l = {
      id: crypto.randomUUID(),
      key: timer.key,
      title: timer.title,
      start: timer.start,
      seconds,
      note: '',
      synced: false,
    };
    save({ logs: [...current.current.logs, l] });
    changeDate(day(timer.start));
    edit(l);
    show('editor');
    tell(tr('timer:rounded'));
  }
  async function send(l: Log, action: string) {
    if (action === 'create') {
      const policyError = validateWorklogPolicy(l);
      if (policyError) throw Error(policyError);
    }
    if (!user) return { ...l, synced: true };
    const result = await api<Log | null>('worklog', { ...l, scope: user.scope, action });
    recordWorklogAction(user.id, {
      id: result?.id || l.id,
      issue: l.key,
      action: action as 'create' | 'edit' | 'delete',
      occurredAt: Date.now(),
      duration: l.seconds,
    });
    return result as Log;
  }
  async function perform(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    error('');
    try {
      await fn();
      show('');
      edit(null);
      open('');
    } catch (e) {
      error(errorText(e));
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function update(l: Log, remove = false) {
    return perform(async () => {
      const state = current.current;
      const action = remove ? 'delete' : 'edit';
      const item = l.synced && user ? await send(l, action) : l;
      if (l.synced && user) {
        reload((n) => n + 1);
        setServer((list) => [...list.filter((r) => r.id !== l.id), ...(remove ? [] : [item])]);
      } else
        save({ ...state, logs: [...state.logs.filter((r) => r.id !== l.id), ...(remove ? [] : [l])] });
      changeDate(day(l.start));
      tell(remove ? tr('worklog:removed') : l.synced ? tr('worklog:updated') : tr('worklog:saved'));
    });
  }
  function postFromCalendar(entry: Log) {
    return perform(async () => {
      const result = await send(entry, 'create');
      setServer((list) => [...list.filter((row) => row.id !== result.id), result]);
      const state = current.current;
      save({ ...state, logs: state.logs.filter((row) => row.id !== entry.id) });
      changeDate(day(entry.start));
      reload((n) => n + 1);
      tell(tr('worklog:sent'));
    });
  }
  function submit() {
    return perform(async () => {
      for (const l of reviewed) {
        if (!current.current.logs.some((r) => r.id === l.id && !r.synced)) continue;
        try {
          const saved = await send(l, 'create');
          if (user) setServer((items) => [...items.filter((i) => i.id !== saved.id), saved]);
          const state = current.current;
          save({
            ...state,
            logs: [...state.logs.filter((r) => r.id !== l.id), ...(user ? [] : [saved])],
          });
        } catch (e) {
          throw new Error(errorText(e) + ' ' + tr('worklog:partial'));
        }
      }
      tell(user ? tr('worklog:sent') : tr('csv:saved'));
    });
  }
  function review(list: Log[]) {
    choose(list.map((l) => l.id));
    show('review');
  }
  function link(k: string) {
    return 'https://' + user?.site + '/browse/' + encodeURIComponent(k);
  }
  async function search() {
    if (!user) {
      found(
        issues.filter((i) => (i.key + ' ' + i.title).toLowerCase().includes(query.trim().toLowerCase())),
      );
      return;
    }
    hint(tr('ticket:searching'));
    try {
      const q = query.trim();
      const jql = !q
        ? defaults
        : /^[a-z][a-z0-9_]*-\d+$/i.test(q)
          ? 'key = ' + q.toUpperCase()
          : q.startsWith('jql:')
            ? q.slice(4)
            : 'summary ~ ' + JSON.stringify(q) + ' ORDER BY updated DESC';
      const r = await api<{ items: Issue[]; more: boolean }>('issues', { scope: user.scope, jql });
      found(r.items);
      hint(r.more ? tr('ticket:limit') : '');
    } catch (e) {
      hint(errorText(e));
    }
  }
  function csv() {
    const body = [
      [
        tr('calendar:day'),
        tr('ticket:issues'),
        tr('ticket:summary'),
        tr('worklog:start'),
        tr('worklog:minutes'),
        tr('ticket:status'),
        tr('worklog:note'),
      ],
      ...logs.map((r) => [
        day(r.start),
        label(r.key),
        r.title,
        clock(r.start),
        String(r.seconds / 60),
        r.synced ? (offline ? tr('csv:onDevice') : tr('worklog:logged')) : tr('worklog:draft'),
        r.note,
      ]),
    ];
    const data = body
      .map((a) =>
        a.map((v) => '"' + v.replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""') + '"').join(','),
      )
      .join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF', data], { type: 'text/csv;charset=utf-8' }));
    a.download = 'worklog-' + first + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const readyState = user && !ready;
  const currentIssues = results ?? issues;
  const byTicket = Array.from(new Set(logs.map((x) => x.key)));
  const progress = Math.min(1, weektime / 144000);
  const dateIndex = days.indexOf(date);
  const percent = Math.min(1, dailytime / 28800);

  return (
    <div className="app-shell" onClick={() => open('')}>
      <header className="topbar">
        <div className="wrap bar">
          <div className="brand-lockup">
            <img
              className="brand-mark"
              width="38"
              height="38"
              src="/assets/sindri-mark.png"
              alt="Sindri"
            />
            <div>
              <div className="brand-name">Jira Assistant</div>
              <div className="brand-caption">
                {isExtension ? tr('common:extension') : tr('common:workspace')}
              </div>
            </div>
          </div>
          <nav className="main-nav" aria-label={tr('common:nav')}>
            {[BookOpenCheck, ListChecks, CalendarDays, CalendarRange, ChartNoAxesCombined].map((Icon, i) => (
              <button
                key={i}
                className={tab === i ? 'nav-tab active' : 'nav-tab'}
                aria-current={tab === i ? 'page' : undefined}
                onClick={() => go(i)}
              >
                <Icon />
                {tabs[i]}
              </button>
            ))}
          </nav>
          <div className="row account">
            <ThemeSwitch
              change={(v) => {
                setLanguage(v);
                redraw(v);
                tell('');
              }}
            />
            {user && (
              <Preference
                label={tr('connect:syncMode')}
                value={syncMode}
                options={[
                  ['manual', tr('connect:manual')],
                  ['3000', tr('connect:auto3')],
                  ['5000', tr('connect:auto5')],
                ]}
                change={(v) => {
                  localStorage.setItem('ja-sync', v);
                  setMode(v);
                  stopPolling(false);
                }}
              >
                {syncMode === 'manual' ? <Clock3 /> : Number(syncMode) / 1000 + 's'}
              </Preference>
            )}
            {user && (
              <button
                className="icon"
                title={tr('connect:sync')}
                aria-label={tr('connect:sync')}
                disabled={loading}
                onClick={() => {
                  reload(refresh + 1);
                  found(null);
                  type('');
                }}
              >
                <RefreshCw className={loading ? 'spin' : ''} />
              </button>
            )}
            <button className="connect button button-secondary" onClick={() => show('connect')}>
              <Cloud />
              <span>{user ? user.site : tr('connect:connect')}</span>
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {timerIdle && !!timer?.running && <div className="warning timer-idle-warning"><span>{tr('timerIdle:message')}</span><button onClick={pauseIdleTimer}>{tr('timerIdle:pause')}</button></div>}
        <div className="section-heading heading">
          <div>
            <div className="row">
              <h1>{titles[tab]}</h1>
              {offline && (
                <button className="sample" onClick={() => show('connect')}>
                  {tr('csv:device')}
                </button>
              )}
            </div>
            <div className="subtitle">
              {tab === 0
                ? tr('worklog:subtitle')
                : tab === 1
                  ? tr('ticket:subtitle')
                  : tab === 3
                    ? tr('calendar:subtitle')
                    : tab === 4
                      ? tr('report:subtitle')
                      : tr('worklog:sheetIntro')}
            </div>
          </div>
          <div className="row actions">
            {tab === 2 && (
              <button onClick={csv} disabled={!!readyState || !logs.length}>
                <Download />
                {tr('csv:export')}
              </button>
            )}
            {tab !== 4 && <button className="button button-primary" onClick={() => create()}>
              <Plus />
              {tr('worklog:add')}
            </button>}
          </div>
        </div>
        {user?.currentIssue && (
          <div className="between current-ticket">
            <span>
              {tr('ticket:current')} <strong>{user.currentIssue}</strong>
            </span>
            <button className="plain" onClick={() => details(user.currentIssue!)}>
              {tr('ticket:view')} <ChevronRight />
            </button>
          </div>
        )}
        {syncError && (
          <div className="warning">
            {syncError} <button onClick={() => reload(refresh + 1)}>{tr('common:retry')}</button>
          </div>
        )}
        {tab === 3 && (
          <Calendar
            now={now}
            date={date}
            days={days}
            logs={logs}
            select={changeDate}
            create={(d, start, seconds) => create(undefined, d, start, seconds)}
            edit={(l) => {
              changeDate(day(l.start));
              if (l.rich && user) {
                window.open(link(l.key), '_blank', 'noopener');
                return;
              }
              edit(l);
              show('editor');
            }}
          >
            <div className="row calendar-summary">
              <small>
                {tr('worklog:loggedWeek')} · {readyState ? '-' : fmt(weektime)} / 40h
              </small>
              <button
                className="plain"
                disabled={!!readyState || !drafts.length}
                onClick={() => review(drafts)}
              >
                <CloudUpload />
                {tr('worklog:review')}
                {drafts.length})
              </button>
            </div>
          </Calendar>
        )}
        {tab < 3 && tab !== 1 && (
          <section className="workspace-card week">
            <div className="between weekhead">
              <div className="row datepicker">
                <button
                  className="icon"
                  aria-label={tr('calendar:last')}
                  onClick={() => changeDate(add(date, -7))}
                >
                  <ChevronLeft />
                </button>
                <strong>
                  {short(first)} - {dateVN(days[6])}
                </strong>
                <button
                  className="icon"
                  aria-label={tr('calendar:nextWeek')}
                  onClick={() => changeDate(add(date, 7))}
                >
                  <ChevronRight />
                </button>
                <button className="today" onClick={() => changeDate(today)}>
                  {tr('calendar:today')}
                </button>
              </div>
              <div className="row legend">
                <i />
                {tr('worklog:logged')} <i />
                {tr('worklog:draft')}
              </div>
            </div>
            <div className="weekbody">
              <div className="metric">
                <div
                  className="ring"
                  style={{
                    background: `conic-gradient(var(--accent) ${progress * 360}deg,var(--border) 0deg)`,
                  }}
                >
                  <div>{readyState ? '-' : Math.round((100 * weektime) / 144000) + '%'}</div>
                </div>
                <div>
                  <small>{tr('worklog:loggedWeek')}</small>
                  <div className="hours">
                    {readyState ? '-' : fmt(weektime)} <span>/ 40h</span>
                  </div>
                  <small>
                    {readyState
                      ? loading
                        ? tr('common:loading')
                        : tr('connect:unsynced')
                      : weektime < 144000
                        ? tr('worklog:left') + ' ' + fmt(144000 - weektime)
                        : tr('worklog:target')}
                  </small>
                </div>
              </div>
              <div className="days">
                {days.map((d, i) => {
                  const ls = rows(d),
                    count = logged(ls),
                    all = total(ls);
                  return (
                    <button
                      key={d}
                      title={
                        dateVN(d) +
                        ' ' +
                        tr('worklog:loggedHint') +
                        ' ' +
                        fmt(count) +
                        ' ' +
                        tr('worklog:draftHint') +
                        ' ' +
                        fmt(all - count)
                      }
                      className={'day ' + (date === d ? 'on ' : '') + (i > 4 ? 'offday' : '')}
                      onClick={() => changeDate(d)}
                    >
                      <span>
                        {weekdays()[i]} <b>{Number(d.slice(-2))}</b>
                      </span>
                      <div className="track">
                        <i style={{ width: Math.min(100, count / 288) + '%' }} />
                        <i
                          style={{
                            width: Math.max(0, Math.min(100 - count / 288, (all - count) / 288)) + '%',
                          }}
                        />
                      </div>
                      <strong>{readyState ? '-' : all ? fmt(all) : '-'}</strong>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}
        {tab === 0 && (
          <div className="columns">
            <section className="workspace-card entries">
              <div className="between entryhead">
                <div>
                  <h2>
                    {date === today ? tr('calendar:today') : weekdays()[dateIndex]}, {short(date)}
                  </h2>
                  <small>
                    {daily.length} {tr('worklog:entries')}
                    {dailytime < 28800 && !readyState
                      ? ' ' +
                        tr('worklog:remaining') +
                        ' ' +
                        fmt(28800 - dailytime) +
                        ' ' +
                        tr('worklog:goal')
                      : ''}
                  </small>
                </div>
                <div className="daytotal">
                  <div className="hours">
                    {readyState ? '-' : fmt(dailytime)} <span>/ 8h</span>
                  </div>
                  <div className="track">
                    <i style={{ width: percent * 100 + '%' }} />
                  </div>
                </div>
              </div>
              {daily.map((l) => (
                <div className="logrow" key={l.id}>
                  <div className="interval">
                    <b>{clock(l.start)}</b>
                    <small>{clock(l.start + l.seconds * 1000)}</small>
                  </div>
                  <div className="desc">
                    {user && (
                      <a href={link(l.key)} target="_blank" rel="noreferrer">
                        {l.key}
                      </a>
                    )}
                    {offline && <small>{l.key}</small>}
                    <strong>{l.title}</strong>
                    <small>{l.note || tr('worklog:noNote')}</small>
                  </div>
                  <span className={l.synced ? 'status' : 'status draft'}>
                    {l.synced ? <CircleCheck /> : <FilePenLine />}
                    {l.synced ? tr('worklog:logged') : tr('worklog:draft')}
                  </span>
                  <strong className="duration">{fmt(l.seconds)}</strong>
                  <div className="menubox">
                    <button
                      aria-label={tr('common:actions') + ' ' + l.title}
                      className="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        open(menu === l.id ? '' : l.id);
                      }}
                    >
                      <MoreHorizontal />
                    </button>
                    {menu === l.id && (
                      <div className="menu">
                        {l.rich ? (
                          <a href={link(l.key)} target="_blank" rel="noreferrer">
                            {tr('worklog:editJira')}
                          </a>
                        ) : (
                          <button
                            onClick={() => {
                              edit(l);
                              show('editor');
                            }}
                          >
                            <Pencil />
                            {tr('common:edit')}
                          </button>
                        )}
                        {!l.synced && (
                          <button disabled={!!readyState} onClick={() => review([l])}>
                            <Send />
                            {user ? tr('worklog:sendDraft') : localAction}
                          </button>
                        )}
                        <button
                          className="danger"
                          onClick={() => {
                            edit(l);
                            show('delete');
                          }}
                        >
                          <Trash2 />
                          {tr('common:delete')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {!daily.length && (
                <div className="empty">
                  <Clock3 />
                  <strong>
                    {loading
                      ? tr('worklog:loading')
                      : syncError
                        ? tr('worklog:failed')
                        : tr('worklog:empty')}
                  </strong>
                  <button onClick={() => create()}>
                    <Plus />
                    {tr('worklog:newDraft')}
                  </button>
                </div>
              )}
              <div className="between ledgerfoot">
                <button
                  className="plain"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        [
                          dateVN(date),
                          ...daily.map(
                            (l) =>
                              '- ' +
                              [
                                label(l.key),
                                l.title,
                                fmt(l.seconds),
                                l.note,
                                !l.synced ? tr('worklog:draftLabel') : '',
                              ]
                                .filter(Boolean)
                                .join(' · '),
                          ),
                        ].join('\n'),
                      );
                      tell(tr('worklog:copied'));
                    } catch {
                      tell(tr('common:clipboard'));
                    }
                  }}
                  disabled={!daily.length}
                >
                  <Copy />
                  {tr('worklog:copy')}
                </button>
                <button
                  className="button button-secondary"
                  disabled={!drafts.length || !!readyState}
                  onClick={() => review(drafts)}
                >
                  <CloudUpload />
                  {user ? tr('worklog:submit') : localAction} ({drafts.length})
                </button>
              </div>
            </section>
            <aside>
              <Stopwatch
                timer={timer}
                change={(t) => save({ ...current.current, timer: t })}
                choose={() => show('picker')}
                finish={stop}
              />
              <section className="workspace-card tasks">
                <div className="between">
                  <h3>{tr('ticket:my')}</h3>
                  <button className="plain" onClick={() => go(1)}>
                    {tr('common:all')} <ChevronRight />
                  </button>
                </div>
                {issues.slice(0, 4).map((t) => (
                  <div key={t.key} className="task">
                    <Kind kind={t.kind} />
                    <button className="tasktext" onClick={() => (offline ? create(t) : details(t.key))}>
                      {(user || offline) && <small>{t.key}</small>}
                      {t.title}
                    </button>
                    <button
                      className="icon"
                      aria-label={tr('worklog:time') + ' ' + t.title}
                      title={tr('worklog:time')}
                      onClick={() => pick(t)}
                    >
                      <Play />
                    </button>
                  </div>
                ))}
                {!issues.length && <p className="muted">{queryError || tr('ticket:noOpen')}</p>}
              </section>
            </aside>
          </div>
        )}

        {tab === 1 && (
          <section className="workspace-card issues">
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                void search();
              }}
            >
              <div className="inputicon search">
                <Search />
                <input
                  value={query}
                  onChange={(e) => type(e.target.value)}
                  placeholder={user ? tr('ticket:lookup') : tr('ticket:filter')}
                />
              </div>
              <button className="button button-primary">{tr('common:search')}</button>
              {results && (
                <button
                  type="button"
                  onClick={() => {
                    found(null);
                    type('');
                    hint('');
                  }}
                >
                  {tr('common:reset')}
                </button>
              )}
            </form>
            {queryError && <p className="muted">{queryError}</p>}
            {currentIssues.map((i) => (
              <div key={i.key} className="issue">
                <Kind kind={i.kind} />
                <div className="desc">
                  {user && (
                    <a target="_blank" rel="noreferrer" href={link(i.key)}>
                      {i.key} <ExternalLink size={12} />
                    </a>
                  )}
                  {offline && <small>{i.key}</small>}
                  {!offline ? (
                    <button className="issue-detail-link" onClick={() => details(i.key)}>
                      {i.title}
                    </button>
                  ) : (
                    <strong>{i.title}</strong>
                  )}
                  <small>
                    {i.kind}
                    {i.priority ? ' · ' + i.priority : ''}
                    {i.estimate ? ' ' + tr('ticket:estimate') + ' ' + fmt(i.estimate) : ''}
                    {i.spent ? ' ' + tr('ticket:total') + ' ' + fmt(i.spent) : ''}
                  </small>
                </div>
                <span className={'ticketstate ' + i.category}>{i.status}</span>
                <button
                  className="icon"
                  title={tr('worklog:start')}
                  aria-label={tr('worklog:start')}
                  onClick={() => pick(i)}
                >
                  <Play />
                </button>
                <button onClick={() => create(i)}>
                  <Plus />
                  {tr('worklog:add')}
                </button>
              </div>
            ))}
            {!currentIssues.length && <p className="empty">{tr('ticket:noMatch')}</p>}
          </section>
        )}
        {tab === 2 && (
          <section className="workspace-card sheet">
            <div className="between entryhead">
              <h2>{tr('worklog:total')}</h2>
              <button
                className="button button-secondary"
                disabled={!drafts.length || !!readyState}
                onClick={() => review(drafts)}
              >
                {tr('worklog:review')}
                {drafts.length})
              </button>
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>{tr('ticket:issues')}</th>
                    {days.map((d, i) => (
                      <th key={d}>
                        {weekdays()[i]}
                        <br />
                        {short(d)}
                      </th>
                    ))}
                    <th>{tr('common:sum')}</th>
                  </tr>
                </thead>
                <tbody>
                  {byTicket.map((k) => {
                    const group = logs.filter((l) => l.key === k);
                    return (
                      <tr key={k}>
                        <td>
                          {label(k) && <small>{k} </small>}
                          {group[0].title}
                        </td>
                        {days.map((d) => {
                          const n = logged(group.filter((l) => day(l.start) === d));
                          return (
                            <td key={d}>
                              <button
                                className="plain"
                                onClick={() => {
                                  changeDate(d);
                                  go(0);
                                }}
                              >
                                {n ? fmt(n) : '-'}
                              </button>
                            </td>
                          );
                        })}
                        <td>{fmt(logged(group))}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td>{tr('common:total')}</td>
                    {days.map((d) => (
                      <td key={d}>{fmt(logged(rows(d)))}</td>
                    ))}
                    <td>{fmt(weektime)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        )}
        {tab === 4 && <Report user={user} drafts={store.logs} openIssue={details} recentIssues={issues} createDraft={(issue, start = Date.now(), seconds = 1800, note = '') => create(issue, day(start), start, seconds, note)} />}
      </main>
      {popup === 'ticket' && user && (
        <TicketDetails
          changed={(i) => {
            const replace = (a: Issue[]) =>
              a.map((t) =>
                t.key === i.key
                  ? { ...t, status: i.status, category: i.category, priority: i.priority }
                  : t,
              );
            setIssues(replace);
            found((old) => old && replace(old));
            if (user) reload((n) => n + 1);
          }}
          ticket={ticket}
          user={user}
          close={close}
          logTime={(i) => create(i)}
          start={(i) => {
            close();
            pick(i);
          }}
        />
      )}
      {popup === 'connect' && (
        <Connection
          user={user}
          offline={offline}
          change={(items) => {
            setCsvMode(items);
            history.replaceState(null, '', isExtension ? '/index.html' : '/');
            location.reload();
          }}
          close={close}
          done={(u) => {
            close();
            setUser(u);
          }}
        />
      )}
      {popup === 'picker' && <Picker user={user} issues={issues} select={pick} close={close} />}
      {popup === 'editor' && editing && (
        <Editor
          err={err}
          item={editing}
          user={user}
          issues={issues}
          close={close}
          logs={logs}
          remove={
            tab === 3 && logs.some((row) => row.id === editing.id) ? () => show('delete') : undefined
          }
          post={tab === 3 && user && !editing.synced ? postFromCalendar : undefined}
          save={(l) => update(l)}
          busy={busy}
        />
      )}
      {popup === 'delete' && editing && (
        <Modal title={tr('worklog:deleteConfirm')} close={close}>
          <p>
            {editing.title} · {fmt(editing.seconds)} · {dateVN(day(editing.start))}
          </p>
          {user && editing.synced && <p className="warn">{tr('worklog:warning')}</p>}
          {err && <p className="warn">{err}</p>}
          <footer>
            <button onClick={close}>{tr('common:cancel')}</button>
            <button disabled={busy} className="remove" onClick={() => void update(editing, true)}>
              {tr('worklog:delete')}
            </button>
          </footer>
        </Modal>
      )}
      {popup === 'review' && (
        <Modal title={user ? tr('worklog:send') : tr('csv:saveHours')} close={close}>
          <p className="muted">
            {user
              ? tr('worklog:as') +
                ' ' +
                user.name +
                ' ' +
                tr('worklog:on') +
                ' ' +
                user.site +
                tr('worklog:keep')
              : tr('csv:only')}
          </p>
          <small>
            {tr('worklog:during')} {short(first)} - {short(days[6])}
          </small>
          {user && reviewed.some((l) => l.start > Date.now()) && (
            <p className="warn">{tr('worklog:future')}</p>
          )}
          {drafts.map((l) => (
            <label className="review" key={l.id}>
              <input
                disabled={busy}
                type="checkbox"
                checked={chosen.includes(l.id)}
                onChange={() =>
                  choose(chosen.includes(l.id) ? chosen.filter((id) => id !== l.id) : [...chosen, l.id])
                }
              />
              <div className="desc">
                <strong>
                  {label(l.key)} {l.title}
                </strong>
                <small>
                  {short(day(l.start))} · {clock(l.start)} · {l.note}
                </small>
                {logs.some((x) => overlaps(x, l)) && (
                  <small className="danger">{tr('worklog:conflict')}</small>
                )}
              </div>
              <b>{fmt(l.seconds)}</b>
            </label>
          ))}
          {err && <p className="warn">{err}</p>}
          <footer>
            <button onClick={close}>{tr('common:cancel')}</button>
            <button
              disabled={
                !reviewed.length ||
                busy ||
                !!readyState ||
                (!!user && reviewed.some((l) => l.start > Date.now()))
              }
              className="button button-primary"
              onClick={submit}
            >
              <Check />
              {busy
                ? tr('worklog:sending')
                : (user ? tr('common:send') + ' ' : localAction + ' ') + fmt(total(reviewed))}
            </button>
          </footer>
        </Modal>
      )}
      {notice && (
        <div role="status" className="toast">
          <Info />
          {notice}
          <button className="icon" onClick={() => tell('')}>
            <X />
          </button>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
