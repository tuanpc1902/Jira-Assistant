import { tr } from './i18n';
import { Calendar } from './Calendar';
import { TimesheetPage } from './TimesheetPage';
import { WorklogSidebar } from './WorklogSidebar';
import { WorklogWeek } from './WorklogWeek';
import { WorklogDay } from './WorklogDay';
import { DashboardSidebar } from './DashboardSidebar';
import { IssueSearchPage } from './IssueSearchPage';
import { useIssueSearch } from './useIssueSearch';
import { DailyReview } from './DailyReview';
import { WeeklyPlanning } from './WeeklyPlanning';
import { MeetingHub } from './MeetingHub';
import { useSessionStore } from './sessionStore';
import { CalendarRange, Monitor } from 'lucide-react';
import { language, setLanguage } from './i18n';
import { lazy, Suspense, useCallback, useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BookOpenCheck,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  Cloud,
  CloudUpload,
  Download,
  FileCheck2,
  Info,
  ListChecks,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  TriangleAlert,
  Users,
  ClipboardList,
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
import { AccountAvatar, LoadingStatus, Modal } from './uiPrimitives';
import { Connection } from './Connection';
import { Picker } from './IssuePicker';
import { Editor } from './WorklogEditor';
import { timePassed } from './Stopwatch';
import { inCsvMode, savedIssues, setCsvMode } from './offline';
import { isExtension } from './browserJira';
import { validateWorklogPolicy } from './worklogPolicy';
import { recordWorklogAction } from './worklogAudit';
import { readWorkStore, submitWorklogDraft } from './worklogStorage';
import { Problem } from '../shared/jira.ts';
import { Settings } from 'lucide-react';
import { useUIPreferences, WorkspaceSettings } from './WorkspaceSettings';
import './dashboard.css';

const Report = lazy(() => import('./Report').then(module => ({ default: module.Report })));
const CapacityPlanner = lazy(() => import('./CapacityPlanner').then(module => ({ default: module.CapacityPlanner })));
const AssistantReview = lazy(() => import('./AssistantReview').then(module => ({ default: module.AssistantReview })));
const TicketDetails = lazy(() => import('./TicketDetails').then(module => ({ default: module.TicketDetails })));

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
  const [welcomeGuideOpen, showWelcomeGuide] = useState(false);
  const [welcomeInfoOpen, showWelcomeInfo] = useState(false);
  const welcomeGuideButtonRef = useRef<HTMLButtonElement>(null);
  function closeWelcomeGuide() {
    showWelcomeGuide(false);
    requestAnimationFrame(() => welcomeGuideButtonRef.current?.focus());
  }
  function changeTheme(value: string) {
    preference = ['light', 'dark'].includes(value) ? value : 'system';
    try { localStorage.setItem('ja-theme', preference); } catch {}
    chooseTheme(preference);
    sync();
  }
  const user = useSessionStore((state) => state.user);
  const set = useSessionStore((state) => state.setUser);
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
            <span className="dashboard-page-info" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) showWelcomeInfo(false); }}>
              <button type="button" className="icon" title={tr('dashboard:pageInfo')} aria-label={tr('dashboard:pageInfo')}
                aria-expanded={welcomeInfoOpen} onClick={() => showWelcomeInfo(open => !open)}><Info aria-hidden="true" /></button>
              {welcomeInfoOpen && <span className="dashboard-page-info-popover" role="tooltip">{tr('welcome:description')}</span>}
            </span>
            <button ref={welcomeGuideButtonRef} type="button" className="icon" title={tr('guide:open')}
              aria-label={tr('guide:open')} aria-haspopup="dialog" onClick={() => { showWelcomeInfo(false); showWelcomeGuide(true); }}><BookOpenCheck aria-hidden="true" /></button>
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
        {welcomeGuideOpen && <Modal title={`${tr('guide:title')}: Jira Assistant`} close={closeWelcomeGuide}>
          <div className="dashboard-guide-content">
            <h3>{tr('guide:overview')}</h3><p>{tr('welcome:description')}</p>
            <h3>{tr('guide:steps')}</h3><ol>{[1, 2, 3].map(step => <li key={step}>{tr(`guide:welcomeStep${step}`)}</li>)}</ol>
            <h3>{tr('guide:note')}</h3><p>{tr('guide:welcomeNote')}</p>
          </div>
        </Modal>}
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
    return Number.isInteger(value) && value >= 0 && value <= 13 ? value : 0;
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
  const [guideOpen, setGuideOpen] = useState(false);
  const [pageInfoOpen, setPageInfoOpen] = useState(false);
  const guideButtonRef = useRef<HTMLButtonElement>(null);
  const pageInfoRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (theme !== 'system') return;
    const updateThemeIcon = () => redraw(language);
    scheme.addEventListener('change', updateThemeIcon);
    return () => scheme.removeEventListener('change', updateThemeIcon);
  }, [theme]);
  const darkTheme = document.documentElement.dataset.theme === 'dark';
  const tabs = [tr('common:worklog'), tr('ticket:issues'), tr('common:sheet'), tr('common:calendar'), tr('report:title'), tr('capacity:people'), tr('dashboard:settings'), tr('assistant:title'), tr('daily:title'), tr('capacity:work'), tr('capacity:heatmap'), tr('capacity:schedule'), tr('weekly:title'), tr('meeting:title')];
  const descriptions = [tr('worklog:subtitle'), tr('ticket:subtitle'), tr('worklog:sheetIntro'), tr('calendar:subtitle'), tr('report:subtitle'), tr('capacity:peopleHelp'), tr('dashboard:settingsSubtitle'), tr('assistant:subtitle'), tr('daily:subtitle'), tr('capacity:workHelp'), tr('capacity:heatmapHelp'), tr('capacity:scheduleHelp'), tr('weekly:subtitle'), tr('meeting:subtitle')];
  const tabIcons = [BookOpenCheck, ListChecks, CalendarDays, CalendarRange, ChartNoAxesCombined, Users, Settings, FileCheck2, ClipboardList, ListChecks, ChartNoAxesCombined, CalendarDays, CalendarDays, ClipboardList];
  const offline = !user && inCsvMode();
  const localAction = tr('csv:save');
  const selectedPageKey = `ja-dashboard-page-v1:${user ? `${encodeURIComponent(user.site)}:${encodeURIComponent(user.id)}` : 'offline'}`;
  const [now, setNow] = useState(Date.now()),
    today = day(now);
  const [date, select] = useState(today),
    [tab, go] = useState(() => readDashboardPage(selectedPageKey));
  const [assistantVisited, setAssistantVisited] = useState(tab === 7);
  useEffect(() => { setGuideOpen(false); setPageInfoOpen(false); }, [tab]);
  useEffect(() => { if (tab === 7) setAssistantVisited(true); }, [tab]);
  function closeGuide() {
    setGuideOpen(false);
    requestAnimationFrame(() => guideButtonRef.current?.focus());
  }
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
  const issueSearch = useIssueSearch(user, issues);
  const { queryError, hint, found, type, searching } = issueSearch;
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
  const dateIndex = days.indexOf(date);

  return (
    <div className="app-shell dashboard-shell" data-nav={ui.settings.sidebar} data-content-width={ui.settings.contentWidth}
      onClick={(event) => {
        open('');
        if (!pageInfoRef.current?.contains(event.target as Node)) setPageInfoOpen(false);
      }}>
      <a className="dashboard-skip" href="#workspace-content">{tr('dashboard:skip')}</a>
      <DashboardSidebar ui={ui} tabs={tabs} tabIcons={tabIcons} tab={tab} go={go} offline={offline} />
      <header className="dashboard-topbar">
          <div className="dashboard-breadcrumb">
            <span>{tr('dashboard:workspace')}</span><ChevronRight /><strong>{tabs[tab]}</strong>
            <span ref={pageInfoRef} className="dashboard-page-info"
              onPointerLeave={(event) => { if (event.pointerType !== 'touch') setPageInfoOpen(false); }}
              onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPageInfoOpen(false); }}
              onKeyDown={(event) => { if (event.key === 'Escape') setPageInfoOpen(false); }}>
              <button type="button" className="icon" aria-label={tr('dashboard:pageInfo')} aria-expanded={pageInfoOpen}
                title={tr('dashboard:pageInfo')} onClick={() => setPageInfoOpen(open => !open)}><Info aria-hidden="true" /></button>
              {pageInfoOpen && <span className="dashboard-page-info-popover" role="tooltip">{descriptions[tab]}</span>}
            </span>
            <button ref={guideButtonRef} type="button" className="icon dashboard-guide-button"
              aria-label={`${tr('guide:open')} ${tabs[tab]}`} title={tr('guide:open')}
              aria-haspopup="dialog" onClick={() => { setPageInfoOpen(false); setGuideOpen(true); }}><BookOpenCheck aria-hidden="true" /><span>{tr('guide:button')}</span></button>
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
        {tab < 3 && tab !== 1 && <WorklogWeek date={date} today={today} days={days} logs={logs}
          weektime={weektime} readyState={!!readyState} loading={loading} changeDate={changeDate} />}
        {tab === 0 && (
          <div className="columns">
            <WorklogDay date={date} today={today} dateIndex={dateIndex} daily={daily} dailytime={dailytime}
              drafts={drafts} readyState={!!readyState} loadingWeek={!!loadingWeek} syncError={syncError}
              user={user} offline={offline} menu={menu} openMenu={open} link={link} create={() => create()}
              edit={log => { edit(log); show('editor'); }} remove={log => { edit(log); show('delete'); }}
              review={review} notify={(message, tone) => tell(message, { tone })} />
            <WorklogSidebar timer={timer} onTimerChange={(value) => save({ ...current.current, timer: value })}
              onChooseTimer={() => show('picker')} onStopTimer={stop} issues={issues} user={user} offline={offline}
              onShowIssues={() => go(1)} onTaskSelect={(issue) => offline ? create(issue) : details(issue.key)}
              onStartTimer={pick} queryError={queryError} />
          </div>
        )}

        {tab === 1 && <IssueSearchPage user={user} offline={offline} issues={issues} loading={loading} searchState={issueSearch} openIssue={details} startTimer={pick} createLog={(issue) => create(issue)} link={link} />}
        {tab === 2 && <TimesheetPage logs={logs} drafts={drafts} days={days} loadingWeek={loadingWeek} weektime={weektime} readyState={!!readyState} review={review} selectDay={(date) => { changeDate(date); go(0); }} />}
        {tab === 4 && <Suspense fallback={<LoadingStatus label={tr('common:opening')} skeleton="dashboard" />}><Report user={user} drafts={store.logs} openIssue={details} recentIssues={issues} createDraft={(issue, start = Date.now(), seconds = 1800, note = '') => create(issue, day(start), start, seconds, note)} /></Suspense>}
        {[5, 9, 10, 11].includes(tab) && <Suspense fallback={<LoadingStatus label={tr('common:opening')} skeleton="dashboard" />}><CapacityPlanner key={key} user={user} recentIssues={issues} openIssue={details}
          view={tab === 9 ? 'work' : tab === 10 ? 'heatmap' : tab === 11 ? 'schedule' : 'people'}
          onViewChange={(view) => go(({ people: 5, work: 9, heatmap: 10, schedule: 11 })[view])} /></Suspense>}
        {tab === 8 && <DailyReview user={user} openIssue={details} />}
        {tab === 12 && <WeeklyPlanning user={user} openIssue={details} goToWork={() => go(9)} goToSchedule={() => go(11)} />}
        {tab === 13 && <MeetingHub user={user} issues={issues} logs={logs} openIssue={details} />}
        {tab === 6 && <WorkspaceSettings {...ui} theme={theme} changeTheme={changeTheme} changeLanguage={(value) => { changeLanguage(value); redraw(value); tell(''); }} syncMode={syncMode} changeSyncMode={changeSyncMode} showSync={!!user} />}
        {(tab === 7 || assistantVisited) && <div hidden={tab !== 7}><Suspense fallback={<LoadingStatus label={tr('common:opening')} skeleton="dashboard" />}><AssistantReview user={user} issues={issues} /></Suspense></div>}
      </main>
      {guideOpen && <Modal title={`${tr('guide:title')}: ${tabs[tab]}`} close={closeGuide}>
        <div className="dashboard-guide-content">
          <h3>{tr('guide:overview')}</h3><p>{descriptions[tab]}</p>
          <h3>{tr('guide:steps')}</h3><ol>{[1, 2, 3].map(step => <li key={step}>{tr(`guide:screen${tab}Step${step}`)}</li>)}</ol>
          <h3>{tr('guide:note')}</h3><p>{tr(`guide:screen${tab}Note`)}</p>
        </div>
      </Modal>}
      {popup === 'ticket' && user && (
        <Suspense fallback={<LoadingStatus label={tr('common:opening')} skeleton="detail" />}><TicketDetails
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
        /></Suspense>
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
