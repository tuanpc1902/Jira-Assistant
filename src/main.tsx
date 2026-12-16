import { tr } from './i18n';
import { Calendar } from './Calendar';
import { Report } from './Report';
import { CapacityPlanner } from './CapacityPlanner';
import { AssistantReview } from './AssistantReview';
import { TicketDetails } from './TicketDetails';
import { CalendarRange, Monitor, Languages } from 'lucide-react';
import { language, setLanguage } from './i18n';
import { useCallback, useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BookOpenCheck,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FilePenLine,
  FileCheck2,
  Info,
  ListChecks,
  MoreHorizontal,
  Moon,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Send,
  Sun,
  Trash2,
  TriangleAlert,
  Users,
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
import { AccountAvatar, Connection, Editor, Kind, LoadingStatus, Modal, Picker, Stopwatch, TicketSearchInput, ticketSuggestions, timePassed } from './components';
import { inCsvMode, savedIssues, setCsvMode } from './offline';
import { isExtension } from './browserJira';
import { validateWorklogPolicy } from './worklogPolicy';
import { recordWorklogAction } from './worklogAudit';
import { readWorkStore, submitWorklogDraft } from './worklogStorage';
import { Problem } from '../shared/jira.ts';
import { buildIssueJql, emptyDevTeamFilter, readIssueJqlPresets, validDevTeamFilter, type IssueJqlFields, type IssueJqlPreset } from './jqlBuilder';
import { DevTeamFields } from './DevTeamFields';
import { PanelLeftClose, Settings } from 'lucide-react';
import { useUIPreferences, WorkspaceSettings } from './WorkspaceSettings';
import './dashboard.css';

type ToastTone = 'success' | 'info' | 'warning' | 'error';
type ToastAction = { label: string; onSelect: () => void };
type ToastItem = {
  id: number;
  message: string;
  tone: ToastTone;
  duration: number;
  count: number;
  action?: ToastAction;
};
type ToastOptions = { tone?: ToastTone; action?: ToastAction };

const toastDurations: Record<ToastTone, number> = {
  success: 4800,
  info: 6000,
  warning: 9000,
  error: 0,
};

function ToastCard({ item, queued, dismiss }: { item: ToastItem; queued: number; dismiss: (id: number) => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const remaining = useRef(item.duration);
  const startedAt = useRef<number | null>(null);
  const paused = hovered || focused;

  useEffect(() => {
    if (!item.duration || paused) return;
    startedAt.current = performance.now();
    const timer = window.setTimeout(() => dismiss(item.id), remaining.current);
    return () => window.clearTimeout(timer);
  }, [dismiss, item.duration, item.id, paused]);

  function pauseTimer() {
    if (!paused && item.duration && startedAt.current !== null) {
      remaining.current = Math.max(0, remaining.current - (performance.now() - startedAt.current));
    }
  }

  const Icon = item.tone === 'success'
    ? CircleCheck
    : item.tone === 'warning'
      ? TriangleAlert
      : item.tone === 'error'
        ? CircleAlert
        : Info;

  return (
    <div
      className={`toast toast--${item.tone}`}
      role={item.tone === 'error' ? 'alert' : 'status'}
      aria-live={item.tone === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      onPointerEnter={() => { pauseTimer(); setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => { pauseTimer(); setFocused(true); }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="toast-main">
        <Icon aria-hidden="true" className="toast-icon" />
        <div className="toast-copy">
          <strong className="toast-title">{tr(`common:toast-${item.tone}`)}</strong>
          <div className="toast-content-row">
            <div className="toast-message">
              {item.message}
              {item.count > 1 && (
                <span className="toast-repeat" aria-label={`${item.count} ${tr('common:times')}`}>
                  ×{item.count}
                </span>
              )}
              {queued > 0 && (
                <span className="toast-queued" aria-label={`${queued} ${tr('common:notificationsWaiting')}`}>
                  +{queued}
                </span>
              )}
            </div>
            {item.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  dismiss(item.id);
                  item.action?.onSelect();
                }}
              >
                {item.action.label}<span aria-hidden="true"> →</span>
              </button>
            )}
          </div>
        </div>
        <button type="button" className="icon toast-close" aria-label={tr('common:close')} onClick={() => dismiss(item.id)}>
          <X aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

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
function ThemeSwitch({ change, theme, changeTheme }: {
  change: (v: 'vi' | 'en') => void;
  theme: string;
  changeTheme: (v: string) => void;
}) {
  return (
    <>
      <Preference
        label={tr('common:theme')}
        value={theme}
        options={['system', 'light', 'dark'].map((v) => [v, tr('common:' + v)])}
        change={changeTheme}
      >
        {theme === 'system' ? <Monitor /> : theme === 'dark' ? <Moon /> : <Sun />}
      </Preference>
      <button type="button" className="icon dashboard-language" title={tr('dashboard:switchLanguage')} aria-label={tr('dashboard:switchLanguage')} onClick={() => change(language === 'vi' ? 'en' : 'vi')}><img src={language === 'vi' ? '/assets/flag-vn.svg' : '/assets/flag-us.svg'} alt="" /></button>
    </>
  );
}
function App() {
  const ui = useUIPreferences();
  const [theme, chooseTheme] = useState(preference);
  const [settingsOpen, showSettings] = useState(false);
  function changeTheme(value: string) {
    preference = ['light', 'dark'].includes(value) ? value : 'system';
    try { localStorage.setItem('ja-theme', preference); } catch {}
    chooseTheme(preference);
    sync();
  }
  const [user, set] = useState<User | null | undefined>();
  const [error, setError] = useState('');
  const [connecting, showConnection] = useState(() => location.hash.startsWith('#oauth-'));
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
  if (user === undefined) return <div className="loading app-opening"><LoadingStatus label={tr('common:opening')} skeleton="dashboard" /></div>;
  if (!user && !inCsvMode())
    return (
      <main className="welcome-shell">
        <header className="welcome-header">
          <a className="welcome-brand" href="/" aria-label="Jira Assistant">
            <img src="/assets/sindri-mark.png" alt="" />
            <span>Jira Assistant</span>
          </a>
          <div className="row welcome-tools">
            <ThemeSwitch theme={theme} changeTheme={changeTheme} change={(v) => { setLanguage(v); redraw(v); }} />
            <button type="button" className="icon" title={tr('dashboard:settings')} aria-label={tr('dashboard:settings')} onClick={() => showSettings(true)}><Settings /></button>
          </div>
        </header>
        <section className="welcome-content" aria-labelledby="welcome-title">
          <div className="welcome-copy">
            <h1 id="welcome-title">{tr('welcome:title')}</h1>
            <p className="welcome-description">{tr('welcome:description')}</p>
            <button type="button" className="button button-primary welcome-cta" onClick={() => showConnection(true)}>
              <Cloud aria-hidden="true" />{tr('connect:connect')}<ChevronRight aria-hidden="true" />
            </button>
            {error && <p className="welcome-error" role="alert">{error}</p>}
          </div>
          <aside className="welcome-preview" aria-label={tr('welcome:previewLabel')}>
            <div className="welcome-preview-top"><span><span className="welcome-online-dot" />{tr('welcome:previewStatus')}</span><span>•••</span></div>
            <div className="welcome-preview-title"><div className="welcome-preview-logo"><img src="/assets/sindri-mark.png" alt="" /></div><div><strong>Jira Assistant</strong><small>{tr('welcome:previewSubtitle')}</small></div></div>
            <div className="welcome-preview-rule" />
            <div className="welcome-preview-metric"><div><small>{tr('welcome:previewMetric')}</small><strong>08:00 <span>/ 08:00</span></strong></div><div className="welcome-preview-ring"><CircleCheck aria-hidden="true" /></div></div>
            <div className="welcome-preview-bar"><i /></div>
            <div className="welcome-preview-task"><span><Check aria-hidden="true" /></span><div><small>JIRA-248</small><strong>{tr('welcome:previewTask')}</strong></div><b>2h 30m</b></div>
            <div className="welcome-preview-task is-muted"><span><Clock3 aria-hidden="true" /></span><div><small>JIRA-251</small><strong>{tr('welcome:previewDraft')}</strong></div><b>1h 15m</b></div>
          </aside>
        </section>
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
        {settingsOpen && (
          <Modal title={tr('dashboard:settings')} close={() => showSettings(false)}>
            <WorkspaceSettings
              {...ui}
              theme={theme}
              changeTheme={changeTheme}
              changeLanguage={(value) => { setLanguage(value); redraw(value); }}
            />
          </Modal>
        )}
      </main>
    );
  return (
    <Work
      key={user?.scope || 'csv'}
      user={user}
      ui={ui}
      theme={theme}
      changeTheme={changeTheme}
      changeLanguage={(value) => { setLanguage(value); redraw(value); }}
      setUser={(u) => {
        setError('');
        showConnection(true);
        set(u);
      }}
    />
  );
}

function readDashboardPage(key: string) {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isInteger(value) && value >= 0 && value <= 7 ? value : 0;
  } catch { return 0; }
}
function Work({ user, setUser, ui, theme, changeTheme, changeLanguage }: {
  user: User | null;
  setUser: (v: User | null) => void;
  ui: ReturnType<typeof useUIPreferences>;
  theme: string;
  changeTheme: (v: string) => void;
  changeLanguage: (v: 'vi' | 'en') => void;
}) {
  const [, redraw] = useState(language);
  const [pageInfoOpen, setPageInfoOpen] = useState(false);
  const pageInfoRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (theme !== 'system') return;
    const updateThemeIcon = () => redraw(language);
    scheme.addEventListener('change', updateThemeIcon);
    return () => scheme.removeEventListener('change', updateThemeIcon);
  }, [theme]);
  const darkTheme = document.documentElement.dataset.theme === 'dark';
  const tabs = [tr('common:worklog'), tr('ticket:issues'), tr('common:sheet'), tr('common:calendar'), tr('report:title'), tr('capacity:title'), tr('dashboard:settings'), tr('assistant:title')];
  const descriptions = [tr('worklog:subtitle'), tr('ticket:subtitle'), tr('worklog:sheetIntro'), tr('calendar:subtitle'), tr('report:subtitle'), tr('capacity:subtitle'), tr('dashboard:settingsSubtitle'), tr('assistant:subtitle')];
  const tabIcons = [BookOpenCheck, ListChecks, CalendarDays, CalendarRange, ChartNoAxesCombined, Users, Settings, FileCheck2];
  const offline = !user && inCsvMode();
  const localAction = tr('csv:save');
  const selectedPageKey = `ja-dashboard-page-v1:${user ? `${encodeURIComponent(user.site)}:${encodeURIComponent(user.id)}` : 'offline'}`;
  const [now, setNow] = useState(Date.now()),
    today = day(now);
  const [date, select] = useState(today),
    [tab, go] = useState(() => readDashboardPage(selectedPageKey));
  useEffect(() => { setPageInfoOpen(false); }, [tab]);
  useEffect(() => {
    try { localStorage.setItem(selectedPageKey, String(tab)); } catch { /* Keep the selection for this page session. */ }
  }, [selectedPageKey, tab]);
  const first = monday(date),
    days = weekdays().map((_, i) => add(first, i)),
    next = add(first, 7);
  const key = 'ja-v1-' + (user ? user.site + '-' + user.id : 'offline-csv');
  const [startingStore] = useState(() => readWorkStore(localStorage.getItem(key)));
  const [store, setStore] = useState<Store>(startingStore.store);
  const [damagedStore, setDamagedStore] = useState(startingStore.damaged);
  const current = useRef(store);
  const [server, setServer] = useState<Log[]>([]),
    [issues, setIssues] = useState<Issue[]>(() => (user ? [] : savedIssues()));
  const [loading, load] = useState(!!user),
    [ready, mark] = useState(!user),
    [syncError, fail] = useState(''),
    [refresh, reload] = useState(0);
  const [query, type] = useState(''),
    [queryError, hint] = useState(''),
    [results, found] = useState<Issue[] | null>(null);
  const [searching, setSearching] = useState(false);
  const searchVersion = useRef(0);
  const presetStorageKey = `ja-jql-presets-v1:${encodeURIComponent(user?.site || 'offline')}:${encodeURIComponent(user?.id || 'local')}`;
  const [jqlBuilderOpen, setJqlBuilderOpen] = useState(false),
    [jqlFields, setJqlFields] = useState<IssueJqlFields>({ project: '', assignee: 'current', assigneeText: '', devTeam: emptyDevTeamFilter, status: '', issueType: '', summary: '', includeDone: false }),
    [jqlPresets, setJqlPresets] = useState<IssueJqlPreset[]>(() => readIssueJqlPresets(localStorage.getItem(presetStorageKey))),
    [jqlPresetName, setJqlPresetName] = useState(''),
    [selectedJqlPreset, setSelectedJqlPreset] = useState('');
  const builtJql = buildIssueJql(jqlFields);
  const jqlMode = !!user && query.trimStart().startsWith('jql:');
  useEffect(() => {
    try { localStorage.setItem(presetStorageKey, JSON.stringify(jqlPresets)); } catch { /* Presets remain available in this tab. */ }
  }, [presetStorageKey, jqlPresets]);
  const [syncMode, setMode] = useState(() => {
    const saved = localStorage.getItem('ja-sync');
    return saved === '3000' || saved === '5000' ? saved : 'manual';
  });
  function changeSyncMode(value: string) {
    const next = value === '3000' || value === '5000' ? value : 'manual';
    localStorage.setItem('ja-sync', next);
    setMode(next);
    stopPolling(false);
  }
  const [pollFailed, stopPolling] = useState(false);
  const [popup, show] = useState(!user && location.hash.startsWith('#oauth-') ? 'connect' : ''),
    [editing, edit] = useState<Log | null>(null),
    [menu, open] = useState('');
  const toastSequence = useRef(1);
  const [toasts, setToasts] = useState<ToastItem[]>(() => {
    if (!user || location.hash !== '#oauth-connected') return [];
    return [{
      id: 0,
      message: tr('connect:connected') + ' ' + user.site + ' · OAuth',
      tone: 'success',
      duration: toastDurations.success,
      count: 1,
    }];
  });
  const tell = useCallback((message: string, options: ToastOptions = {}) => {
    if (!message) {
      setToasts([]);
      return;
    }
    const tone = options.tone || 'info';
    const item: ToastItem = {
      id: toastSequence.current++,
      message,
      tone,
      duration: toastDurations[tone],
      count: 1,
      action: options.action,
    };
    setToasts((current) => {
      const duplicate = current.find((entry) => entry.message === message && entry.tone === tone);
      if (duplicate) {
        return current.map((entry) => entry.id === duplicate.id ? { ...entry, count: entry.count + 1 } : entry);
      }
      const next = [...current, item];
      if (next.length <= 4) return next;
      const priority: Record<ToastTone, number> = { info: 0, success: 1, warning: 2, error: 3 };
      let discard = 1;
      for (let index = 2; index < next.length; index++) {
        if (priority[next[index].tone] < priority[next[discard].tone]) discard = index;
      }
      if (priority[tone] <= priority[next[discard].tone]) return current;
      return next.filter((_, index) => index !== discard);
    });
  }, []);
  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);
  const [busy, wait] = useState(false),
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
    const previous = localStorage.getItem(key);
    if (previous !== null && readWorkStore(previous).damaged) {
      localStorage.setItem(`${key}:recovery:${Date.now()}`, previous);
    }
    localStorage.setItem(key, JSON.stringify(v));
    current.current = v;
    setStore(v);
    setDamagedStore(false);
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
    function changed(e: StorageEvent) {
      if (e.key === key && e.newValue) {
        const { store: state, damaged } = readWorkStore(e.newValue);
        setDamagedStore(damaged);
        if (damaged) return;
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
      tell(tr('timer:stop'), { tone: 'warning' });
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
    tell(tr('timer:rounded'), { tone: 'info' });
  }
  async function send(l: Log, action: string) {
    const validate = () => {
      const policyError = validateWorklogPolicy(l);
      if (policyError) throw new Problem(400, policyError);
    };
    if (!user) {
      if (action === 'create') validate();
      return { ...l, synced: true };
    }
    const payload = { ...l, scope: user.scope, action };
    const journalKey = `${key}:worklog-attempt:${l.id}`;
    const create = () => submitWorklogDraft(localStorage, journalKey, { key: l.key, start: l.start },
      async (attempt) => {
        if (!attempt.reconcile) validate();
        return api<Log>('worklog', { ...payload, ...attempt });
      });
    const result = action !== 'create' ? await api<Log | null>('worklog', payload)
      : navigator.locks ? await navigator.locks.request(journalKey, create) : await create();
    recordWorklogAction(user.id, {
      id: result?.id || l.id,
      issue: result?.key || l.key,
      action: action as 'create' | 'edit' | 'delete',
      occurredAt: Date.now(),
      duration: result?.seconds ?? l.seconds,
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
      tell(remove ? tr('worklog:removed') : l.synced ? tr('worklog:updated') : tr('worklog:saved'), {
        tone: 'success',
        action: remove ? undefined : { label: tr('common:viewTimesheet'), onSelect: () => go(2) },
      });
    });
  }
  function postFromCalendar(entry: Log) {
    return perform(async () => {
      const draftStore = current.current;
      save({ ...draftStore, logs: [...draftStore.logs.filter((row) => row.id !== entry.id), entry] });
      const result = await send(entry, 'create');
      setServer((list) => [...list.filter((row) => row.id !== result.id), result]);
      const state = current.current;
      save({ ...state, logs: state.logs.filter((row) => row.id !== entry.id) });
      changeDate(day(entry.start));
      reload((n) => n + 1);
      tell(tr('worklog:sent'), {
        tone: 'success',
        action: { label: tr('common:viewTimesheet'), onSelect: () => go(2) },
      });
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
      tell(user ? tr('worklog:sent') : tr('csv:saved'), {
        tone: 'success',
        action: { label: tr('common:viewTimesheet'), onSelect: () => go(2) },
      });
    });
  }
  function review(list: Log[]) {
    choose(list.map((l) => l.id));
    show('review');
  }
  function link(k: string) {
    return 'https://' + user?.site + '/browse/' + encodeURIComponent(k);
  }
  async function search(searchText = query) {
    if (!user) {
      found(
        issues.filter((i) => (i.key + ' ' + i.title).toLowerCase().includes(searchText.trim().toLowerCase())),
      );
      return;
    }
    const version = ++searchVersion.current;
    hint('');
    setSearching(true);
    try {
      const q = searchText.trim();
      const jql = !q
        ? defaults
        : /^[a-z][a-z0-9_]*-\d+$/i.test(q)
          ? 'key = ' + q.toUpperCase()
          : q.startsWith('jql:')
            ? q.slice(4)
            : 'summary ~ ' + JSON.stringify(q) + ' ORDER BY updated DESC';
      const r = await api<{ items: Issue[]; more: boolean }>('issues', { scope: user.scope, jql });
      if (version !== searchVersion.current) return;
      found(r.items);
      hint(r.more ? tr('ticket:limit') : '');
    } catch (e) {
      if (version === searchVersion.current) hint(errorText(e));
    } finally {
      if (version === searchVersion.current) setSearching(false);
    }
  }
  function runJql(jql: string) {
    const value = `jql: ${jql}`;
    type(value);
    void search(value);
  }
  function saveJqlPreset() {
    const name = jqlPresetName.trim();
    if (!name || !user) return;
    const preset = { id: crypto.randomUUID(), name, jql: builtJql };
    setJqlPresets([preset, ...jqlPresets.filter((row) => row.name !== name)].slice(0, 30));
    setSelectedJqlPreset(preset.id);
    setJqlPresetName('');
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
  const loadingWeek = loading && !!readyState && !syncError;
  const currentIssues = results ?? issues;
  const byTicket = Array.from(new Set(logs.map((x) => x.key)));
  const progress = Math.min(1, weektime / 144000);
  const dateIndex = days.indexOf(date);
  const percent = Math.min(1, dailytime / 28800);
  const BrandElement = ui.settings.sidebar === 'icon' ? 'button' : 'div';

  return (
    <div className="app-shell dashboard-shell" data-nav={ui.settings.sidebar} data-content-width={ui.settings.contentWidth}
      onClick={(event) => {
        open('');
        if (!pageInfoRef.current?.contains(event.target as Node)) setPageInfoOpen(false);
      }}>
      <a className="dashboard-skip" href="#workspace-content">{tr('dashboard:skip')}</a>
      <div className="dashboard-sidebar">
        <div className="dashboard-sidebar-head">
          <BrandElement className="brand-lockup dashboard-brand" title={ui.settings.sidebar === 'icon' ? tr('dashboard:expand') : undefined} aria-label={ui.settings.sidebar === 'icon' ? tr('dashboard:expand') : undefined} onClick={ui.settings.sidebar === 'icon' ? () => ui.change({ sidebar: 'detail' }) : undefined}>
            <img
              className="brand-mark"
              width="38"
              height="38"
              src="/assets/sindri-mark.png"
              alt=""
            />
            <div>
              <div className="brand-name">Jira Assistant</div>
            </div>
          </BrandElement>
          <button type="button" className="dashboard-toggle" aria-label={tr('dashboard:collapse')} title={tr('dashboard:collapse')} onClick={() => ui.change({ sidebar: 'icon' })}>
            <PanelLeftClose aria-hidden="true" />
          </button>
        </div>
          <nav id="dashboard-navigation" className="dashboard-nav" aria-label={tr('common:nav')}>
            {[0, 1, 2, 3, 4, 5, 7, 6].map((i) => {
              const Icon = tabIcons[i];
              return (
                <button
                  key={i}
                  className={(tab === i ? 'dashboard-nav-item active' : 'dashboard-nav-item') + (i === 6 ? ' dashboard-settings-link' : '')}
                  aria-current={tab === i ? 'page' : undefined}
                  aria-label={tabs[i]}
                  title={tabs[i]}
                  onClick={(event) => { go(i); event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }}
                >
                  <Icon aria-hidden="true" />
                  <span className="dashboard-nav-label">{tabs[i]}</span>
                </button>
              );
            })}
          </nav>
          <div className="dashboard-sidebar-note"><span className="status-dot" /><span className="dashboard-nav-label">{offline ? tr('csv:device') : tr('dashboard:workspace')}</span></div>
      </div>
      <header className="dashboard-topbar">
          <div className="dashboard-breadcrumb">
            <span>{tr('dashboard:workspace')}</span><ChevronRight /><strong>{tabs[tab]}</strong>
            <span
              ref={pageInfoRef}
              className="dashboard-page-info"
              onPointerLeave={(event) => { if (event.pointerType !== 'touch') setPageInfoOpen(false); }}
              onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPageInfoOpen(false); }}
              onKeyDown={(event) => { if (event.key === 'Escape') setPageInfoOpen(false); }}
            >
              <button type="button" className="icon" aria-label={tr('dashboard:pageInfo')} aria-expanded={pageInfoOpen}
                title={tr('dashboard:pageInfo')} onClick={() => setPageInfoOpen((open) => !open)}><Info /></button>
              {pageInfoOpen && <span className="dashboard-page-info-popover" role="tooltip">{descriptions[tab]}</span>}
            </span>
          </div>
          <div className="dashboard-header-actions">
            {tab === 2 && <button type="button" onClick={csv} disabled={!!readyState || !logs.length}><Download />{tr('csv:export')}</button>}
            {tab < 4 && <button type="button" className="button-primary" onClick={() => create()}><Plus />{tr('worklog:add')}</button>}
            {offline && <button type="button" onClick={() => show('connect')}><Cloud />{tr('csv:device')}</button>}
          </div>
          <div className="row dashboard-account">
            <button type="button"
            className="icon dashboard-language"
            title={tr('dashboard:switchLanguage')}
            aria-label={tr('dashboard:switchLanguage')}
            onClick={() => {
              changeLanguage(language === 'vi' ? 'en' : 'vi');
              redraw(language); tell('');
              }}>
                <img src={language === 'vi' ? '/assets/flag-vn.svg' : '/assets/flag-us.svg'} alt="" />
                </button>
            <button type="button" className="icon dashboard-theme-toggle" title={tr(darkTheme ? 'dashboard:themeLight' : 'dashboard:themeDark')} aria-label={tr(darkTheme ? 'dashboard:themeLight' : 'dashboard:themeDark')} aria-pressed={darkTheme} onClick={() => changeTheme(darkTheme ? 'light' : 'dark')}>
              {darkTheme ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </button>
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
                <RefreshCw className={loading || searching ? 'spin' : ''} />
              </button>
            )}
            <button type="button" className="dashboard-jira-account" title={tr('connect:account')} aria-label={user ? `${tr('connect:account')}: ${user.name}, ${user.site}` : tr('connect:connect')} onClick={() => show('connect')}>
              {user ? <AccountAvatar user={user} /> : <Cloud aria-hidden="true" />}
              <span className="dashboard-account-text"><strong>{user ? user.name : tr('connect:connect')}</strong>{user && <small>{user.site}</small>}</span>
            </button>
            <button className="icon dashboard-settings-shortcut" aria-label={tr('dashboard:settings')} title={tr('dashboard:settings')} onClick={() => go(6)}><Settings /></button>
          </div>
      </header>
      <main id="workspace-content" className="dashboard-main" tabIndex={-1}>
        {damagedStore && <div className="warning" role="alert">{tr('errors:worklogStorage')}</div>}
        {timerIdle && !!timer?.running && <div className="warning timer-idle-warning"><span>{tr('timerIdle:message')}</span><button onClick={pauseIdleTimer}>{tr('timerIdle:pause')}</button></div>}
        {tab < 5 && user?.currentIssue && (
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
            zoom={ui.settings.zoom}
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
                      ? loading ? null : tr('connect:unsynced')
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
              {!loadingWeek && !daily.length && (
                <div className="empty">
                  <Clock3 />
                  <strong>
                    {syncError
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
                      tell(tr('worklog:copied'), { tone: 'success' });
                    } catch {
                      tell(tr('common:clipboard'), { tone: 'error' });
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
              <TicketSearchInput
                value={query}
                onChange={type}
                help={tr(user ? 'ticket:searchExampleJql' : 'ticket:searchExample')}
                suggestions={jqlMode
                  ? jqlPresets.filter(({ name, jql }) => `${name} ${jql}`.toLowerCase().includes(query.trimStart().slice(4).trim().toLowerCase()))
                    .slice(0, 5).map(({ id, name, jql }) => ({ key: id, title: `${name} · ${jql}` }))
                    .concat(query.trim() === 'jql:' ? [{ key: 'example', title: 'project = ABC ORDER BY updated DESC' }] : [])
                  : ticketSuggestions(issues, query).map((issue) => ({ ...issue, prefix: issue.key }))}
                onSelect={(key) => {
                  if (jqlMode) {
                    const jql = key === 'example' ? 'project = ABC ORDER BY updated DESC' : jqlPresets.find((preset) => preset.id === key)?.jql;
                    if (jql) type(`jql: ${jql}`);
                  } else {
                    type(key);
                    void search(key);
                  }
                }}
              />
              <button className="button button-primary">{tr('common:search')}</button>
              {results && (
                <button
                  type="button"
                  onClick={() => {
                    searchVersion.current++;
                    setSearching(false);
                    found(null);
                    type('');
                    hint('');
                  }}
                >
                  {tr('common:reset')}
                </button>
              )}
            </form>
            <div className="issue-jql-toolbar">
              <button type="button" aria-expanded={jqlBuilderOpen} onClick={() => setJqlBuilderOpen((open) => !open)} disabled={!user}>
                {tr('ticket:jqlBuilder')}
              </button>
              <label>
                <select value={selectedJqlPreset} onChange={(e) => setSelectedJqlPreset(e.target.value)}>
                  <option value="">{tr('ticket:chooseSavedFilter')}</option>
                  {jqlPresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
                </select>
              </label>
              <button type="button" disabled={!user || !selectedJqlPreset} onClick={() => {
                const preset = jqlPresets.find((row) => row.id === selectedJqlPreset);
                if (preset) runJql(preset.jql);
              }}>{tr('ticket:runSavedFilter')}</button>
            </div>
            {jqlBuilderOpen && user && (
              <form className="issue-jql-builder" onSubmit={(e) => { e.preventDefault(); runJql(builtJql); }}>
                <div className="issue-jql-fields">
                  <label>{tr('ticket:projectKey')}<input maxLength={100} value={jqlFields.project} onChange={(e) => setJqlFields({ ...jqlFields, project: e.target.value })} /><small className="muted">{tr('ticket:jqlProjectExample')}</small></label>
                  <label>{tr('ticket:assignee')}<select value={jqlFields.assignee} onChange={(e) => setJqlFields({ ...jqlFields, assignee: e.target.value as IssueJqlFields['assignee'] })}><option value="current">{tr('ticket:assigneeMe')}</option><option value="unassigned">{tr('ticket:unassigned')}</option><option value="custom">{tr('ticket:assigneeCustom')}</option><option value="any">{tr('ticket:anyAssignee')}</option></select></label>
                  {jqlFields.assignee === 'custom' && <label>{tr('ticket:assigneeValue')}<input maxLength={255} value={jqlFields.assigneeText} onChange={(e) => setJqlFields({ ...jqlFields, assigneeText: e.target.value })} /></label>}
                  <label>{tr('ticket:status')}<input maxLength={100} value={jqlFields.status} onChange={(e) => setJqlFields({ ...jqlFields, status: e.target.value })} /><small className="muted">{tr('ticket:jqlStatusExample')}</small></label>
                  <label>{tr('ticket:issueType')}<input maxLength={100} value={jqlFields.issueType} onChange={(e) => setJqlFields({ ...jqlFields, issueType: e.target.value })} /><small className="muted">{tr('ticket:jqlTypeExample')}</small></label>
                  <label>{tr('ticket:summaryContains')}<input maxLength={255} value={jqlFields.summary} onChange={(e) => setJqlFields({ ...jqlFields, summary: e.target.value })} /></label>
                  <DevTeamFields filter={jqlFields.devTeam} change={devTeam => setJqlFields({ ...jqlFields, devTeam })} />
                  <label className="issue-jql-check"><input type="checkbox" checked={jqlFields.includeDone} onChange={(e) => setJqlFields({ ...jqlFields, includeDone: e.target.checked })} />{tr('ticket:includeDone')}</label>
                </div>
                <pre className="issue-jql-preview">{builtJql}</pre>
                <div className="issue-jql-save">
                  <input maxLength={100} value={jqlPresetName} onChange={(e) => setJqlPresetName(e.target.value)} placeholder={tr('ticket:filterName')} />
                  <button type="button" disabled={!jqlPresetName.trim() || (!!jqlFields.devTeam.value.trim() && !validDevTeamFilter(jqlFields.devTeam))} onClick={saveJqlPreset}>{tr('ticket:saveFilter')}</button>
                  <button className="button button-primary">{tr('ticket:runBuilder')}</button>
                </div>
              </form>
            )}
            {queryError && <p className="muted">{queryError}</p>}
            {currentIssues.map((i) => (
              <div key={i.key} className="issue">
                <Kind kind={i.kind} />
                <div className="desc">
                  <div className="issue-title-row">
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
                  </div>
                  <small>
                    {i.kind}
                    {i.priority ? ' · ' + i.priority : ''}
                  </small>
                  <div className="issue-context">
                    {i.project && <span className="issue-project" title={i.project}>{i.project}</span>}
                    {!offline && (
                      <span className="issue-assignee" title={i.assigneeInfo?.name || tr('ticket:unassigned')}>
                        <span className="issue-avatar" aria-hidden="true">
                          {i.assigneeInfo?.avatarUrl ? (
                            <img src={i.assigneeInfo.avatarUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                          ) : (
                            (i.assigneeInfo?.name || tr('ticket:unassigned')).slice(0, 2).toUpperCase()
                          )}
                        </span>
                        <span>{i.assigneeInfo?.name || tr('ticket:unassigned')}</span>
                      </span>
                    )}
                    {i.due && (
                      <span>{tr('ticket:due')} · {new Date(i.due + 'T00:00:00').toLocaleDateString(document.documentElement.lang)}</span>
                    )}
                    {i.updated && Number.isFinite(Date.parse(i.updated)) && (
                      <span>{tr('ticket:updated')} · {new Date(i.updated).toLocaleDateString(document.documentElement.lang)}</span>
                    )}
                  </div>
                  {!!i.labels?.length && (
                    <div className="issue-labels" aria-label={tr('ticket:labels')}>
                      {i.labels.slice(0, 4).map((tag) => <span key={tag}>{tag}</span>)}
                      {i.labels.length > 4 && <span>+{i.labels.length - 4}</span>}
                    </div>
                  )}
                  {(i.estimate != null || i.spent != null || i.remaining != null) && (
                    <div className="issue-time">
                      {i.estimate != null && <span>{tr('ticket:estimateShort')} <b>{fmt(i.estimate)}</b></span>}
                      {i.spent != null && <span>{tr('ticket:spentShort')} <b>{fmt(i.spent)}</b></span>}
                      {i.remaining != null && <span>{tr('ticket:remainingShort')} <b>{fmt(i.remaining)}</b></span>}
                    </div>
                  )}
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
            {!searching && !loading && !queryError && !currentIssues.length && <p className="empty">{tr('ticket:noMatch')}</p>}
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
                    <td>{loadingWeek ? '—' : fmt(weektime)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        )}
        {tab === 4 && <Report user={user} drafts={store.logs} openIssue={details} recentIssues={issues} createDraft={(issue, start = Date.now(), seconds = 1800, note = '') => create(issue, day(start), start, seconds, note)} />}
        {tab === 5 && <CapacityPlanner key={key} user={user} recentIssues={issues} openIssue={details} />}
        {tab === 6 && <WorkspaceSettings {...ui} theme={theme} changeTheme={changeTheme} changeLanguage={(value) => { changeLanguage(value); redraw(value); tell(''); }} syncMode={syncMode} changeSyncMode={changeSyncMode} showSync={!!user} />}
        <div hidden={tab !== 7}>
          <AssistantReview user={user} issues={issues} />
        </div>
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
          <div className="modal-scroll-body">
            <p>
              {editing.title} · {fmt(editing.seconds)} · {dateVN(day(editing.start))}
            </p>
            {user && editing.synced && <p className="warn">{tr('worklog:warning')}</p>}
            {err && <p className="warn">{err}</p>}
          </div>
          <footer>
            <button onClick={close}>{tr('common:cancel')}</button>
            <button disabled={busy} className="remove" onClick={() => void update(editing, true)}>
              {busy ? <LoadingStatus label={tr('common:processing')} /> : tr('worklog:delete')}
            </button>
          </footer>
        </Modal>
      )}
      {popup === 'review' && (
        <Modal title={user ? tr('worklog:send') : tr('csv:saveHours')} close={close}>
          <div className="modal-scroll-body">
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
          </div>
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
              {busy ? <LoadingStatus label={tr('worklog:sending')} /> : <>
                <Check />
                {(user ? tr('common:send') + ' ' : localAction + ' ') + fmt(total(reviewed))}
              </>}
            </button>
          </footer>
        </Modal>
      )}
      {toasts.length > 0 && (
        <div className="toast-region">
          <ToastCard key={toasts[0].id} item={toasts[0]} queued={toasts.length - 1} dismiss={dismissToast} />
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
