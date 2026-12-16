import { tr } from './i18n';
import { useState, useEffect, useId, useRef, type ReactNode } from 'react';
import { isExtension, preferredSite, normalizeSite } from './browserJira';
import { OAuth, CsvPanel } from './alternatives';
import { loadWorklogTemplates, saveWorklogTemplates, type WorklogTemplate } from './worklogTemplates';
import {
  X,
  Check,
  Search,
  Eye,
  EyeOff,
  AlertTriangle,
  Cloud,
  ChevronDown,
  LoaderCircle,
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
export function LoadingStatus({ label, skeleton }: { label: string; skeleton?: 'list' | 'detail' | 'dashboard' }) {
  return (
    <span className="loading-status" role="status">
      <span>{!skeleton && <LoaderCircle aria-hidden="true" />}{label}</span>
      {skeleton === 'list' && (
        <span className="loading-skeleton skeleton-list" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <span className="skeleton-row" key={row}>
              <i className="skeleton-icon" />
              <span><i className="skeleton-line" /><i className="skeleton-line skeleton-short" /></span>
              <i className="skeleton-pill" />
            </span>
          ))}
        </span>
      )}
      {skeleton === 'detail' && (
        <span className="loading-skeleton skeleton-detail" aria-hidden="true">
          <i className="skeleton-pill" />
          <i className="skeleton-line skeleton-heading" />
          <span className="skeleton-fields"><i /><i /><i /></span>
          <i className="skeleton-line" /><i className="skeleton-line skeleton-short" />
        </span>
      )}
      {skeleton === 'dashboard' && (
        <span className="loading-skeleton skeleton-dashboard" aria-hidden="true">
          <span className="skeleton-fields"><i /><i /><i /></span>
          <span className="skeleton-panels"><i /><i /></span>
        </span>
      )}
    </span>
  );
}

export function Modal({
  title,
  close,
  children,
  footer,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  footer?: ReactNode;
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
      <div className="modal-content">{children}</div>
      {footer && <footer className="modal-actions">{footer}</footer>}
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
export function AccountAvatar({ user }: { user: User }) {
  return (
    <span className="jira-account-avatar" aria-hidden="true">
      {(user.name.trim() || user.site).slice(0, 2).toUpperCase()}
      {user.avatarUrl && (
        <img key={user.avatarUrl} src={user.avatarUrl} alt="" referrerPolicy="no-referrer"
          onError={(event) => { event.currentTarget.hidden = true; }} />
      )}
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
          <div className="modal-scroll-body">
            {user ? (
              <>
                <div className="jira-account-summary">
                  <AccountAvatar user={user} />
                  <div><strong>{user.name}</strong><span>{user.site}</span><small>{isExtension ? tr('connect:tab') : user.method === 'oauth' ? 'OAuth 2.0' : 'API token'}</small></div>
                </div>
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
          </div>
          <footer>
            <button type="button" disabled={pending} onClick={close}>
              {tr('common:cancel')}
            </button>
            <button
              disabled={pending || (isExtension && !user && !site)}
              className="button button-primary"
            >
              {pending ? <LoaderCircle className="loading-spinner" aria-hidden="true" /> : <Cloud />}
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
export function ticketSuggestions(issues: Issue[], value: string) {
  const query = value.trim().toLowerCase();
  if (!query) return [];
  const matches = issues.filter((issue) => `${issue.key} ${issue.title}`.toLowerCase().includes(query));
  const exact = matches.find((issue) => issue.key.toLowerCase() === query);
  return (exact ? [exact, ...matches.filter((issue) => issue !== exact)] : matches).slice(0, 6);
}

export function TicketSearchInput({
  value, onChange, help, suggestions, onSelect, autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  help: string;
  suggestions: { key: string; title: string; prefix?: string }[];
  onSelect: (key: string) => void;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(-1);
  const visible = open && suggestions.length > 0;
  const active = visible ? suggestions[selected] : undefined;

  function choose(key: string) {
    setOpen(false);
    setSelected(-1);
    onSelect(key);
  }

  return (
    <div className="ticket-search-field">
      <label htmlFor={id}>{tr('ticket:searchLabel')}</label>
      <div className="inputicon search">
        <Search aria-hidden="true" />
        <input
          id={id}
          autoFocus={autoFocus}
          value={value}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={visible ? `${id}-options` : undefined}
          aria-describedby={`${id}-hint`}
          aria-activedescendant={active ? `${id}-option-${selected}` : undefined}
          onChange={(event) => {
            onChange(event.target.value);
            setSelected(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => { setOpen(false); setSelected(-1); }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Escape' && visible) {
              event.preventDefault();
              setOpen(false);
              setSelected(-1);
            } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && suggestions.length) {
              event.preventDefault();
              setOpen(true);
              setSelected(event.key === 'ArrowDown'
                ? (selected + 1) % suggestions.length
                : selected <= 0 ? suggestions.length - 1 : selected - 1);
            } else if (event.key === 'Enter' && active) {
              event.preventDefault();
              choose(active.key);
            }
          }}
        />
      </div>
      <small id={`${id}-hint`} className="muted">{help}</small>
      {visible && (
        <ul id={`${id}-options`} role="listbox" aria-label={tr('ticket:suggestions')} className="ticket-search-options">
          {suggestions.map((item, index) => (
            <li id={`${id}-option-${index}`} key={item.key} role="option" aria-selected={index === selected}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(item.key)}>
              {item.prefix && <strong>{item.prefix}</strong>}<span>{item.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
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
    [msg, setMsg] = useState(''),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    const query = q.trim();
    if (!query || !user) {
      setLoading(false);
      setMsg('');
      setFound(
        issues.filter((i) => (i.key + ' ' + i.title).toLowerCase().includes(query.toLowerCase())),
      );
      return;
    }
    let active = true;
    setMsg('');
    setLoading(true);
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
        .catch((e) => active && setMsg(errorText(e)))
        .finally(() => { if (active) setLoading(false); });
    }, 420);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [q, user, issues]);
  return (
    <Modal title={tr('ticket:choose')} close={close}>
      <TicketSearchInput autoFocus value={q} onChange={setQ} help={tr('ticket:searchExample')}
        suggestions={ticketSuggestions(issues, q).map((issue) => ({ ...issue, prefix: issue.key }))}
        onSelect={(key) => {
          const issue = issues.find((item) => item.key === key);
          if (issue) select(issue);
        }} />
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
        {loading ? <LoadingStatus label={tr('ticket:searching')} skeleton="list" /> : !found.length && <p className="muted">{msg || tr('ticket:none')}</p>}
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
    [pick, picking] = useState(false),
    [templates, setTemplates] = useState(() => loadWorklogTemplates(user)),
    [templateName, setTemplateName] = useState(''),
    [templateError, setTemplateError] = useState('');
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
  const project = r.key.split('-')[0] || '';
  const recentNotes = [...new Set(
    logs
      .filter((log) => log.note.trim() && log.key.split('-')[0] === project)
      .sort((a, b) => b.start - a.start)
      .map((log) => log.note.trim()),
  )].slice(0, 8);
  const applicableTemplates = templates.filter((template) => !template.project || template.project === project);
  function changeTemplates(next: WorklogTemplate[]) {
    if (!saveWorklogTemplates(user, next)) {
      setTemplateError(tr('worklog:templateStorageError'));
      return false;
    }
    setTemplates(next);
    setTemplateError('');
    return true;
  }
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
        <div className="modal-scroll-body">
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
              <ChevronDown className="dropdown-chevron" aria-hidden="true" />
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
          {(recentNotes.length > 0 || applicableTemplates.length > 0) && (
            <div className="worklog-note-tools">
              {applicableTemplates.length > 0 && (
                <label>
                  {tr('worklog:templates')}
                  <select
                    value=""
                    onChange={(e) => {
                      const template = applicableTemplates.find((row) => row.id === e.target.value);
                      if (template) set({ ...r, note: template.note });
                    }}
                  >
                    <option value="">{tr('worklog:chooseTemplate')}</option>
                    {applicableTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                  </select>
                </label>
              )}
              {recentNotes.length > 0 && (
                <label>
                  {tr('worklog:recentNotes')}
                  <select
                    value=""
                    onChange={(e) => {
                      const note = recentNotes[Number(e.target.value)];
                      if (note) set({ ...r, note });
                    }}
                  >
                    <option value="">{tr('worklog:chooseRecentNote')}</option>
                    {recentNotes.map((note, index) => <option key={`${index}-${note}`} value={index}>{note.slice(0, 120)}</option>)}
                  </select>
                </label>
              )}
            </div>
          )}
          <div className="worklog-template-save">
            <input
              aria-label={tr('worklog:templateName')}
              maxLength={100}
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder={tr('worklog:templateName')}
            />
            <button
              type="button"
              disabled={!templateName.trim() || !r.note.trim() || busy}
              onClick={() => {
                const template: WorklogTemplate = {
                  id: crypto.randomUUID(),
                  name: templateName.trim(),
                  project,
                  note: r.note.trim(),
                };
                if (changeTemplates([template, ...templates.filter((row) => row.name !== template.name || row.project !== template.project)].slice(0, 50))) setTemplateName('');
              }}
            >
              {tr('worklog:saveTemplate')}
            </button>
          </div>
          {templateError && <p className="warn" role="alert">{templateError}</p>}
          {applicableTemplates.length > 0 && (
            <ul className="worklog-template-list">
              {applicableTemplates.map((template) => (
                <li key={template.id}>
                  <span>{template.name}{template.project ? ` · ${template.project}` : ''}</span>
                  <button type="button" aria-label={`${tr('worklog:deleteTemplate')} ${template.name}`} onClick={() => changeTemplates(templates.filter((row) => row.id !== template.id))}>{tr('worklog:deleteTemplate')}</button>
                </li>
              ))}
            </ul>
          )}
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
        </div>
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
            {busy ? <LoaderCircle className="loading-spinner" aria-hidden="true" /> : <Check />}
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
        {!timer && <ChevronDown className="dropdown-chevron" aria-hidden="true" />}
      </button>
    </section>
  );
}
