import { useState } from 'react';
import { AlertTriangle, Check, ChevronDown, LoaderCircle } from 'lucide-react';
import { tr } from './i18n';
import { type Issue, type Log, type User, clock, day, local, duration, fmt, label, overlaps } from './model';
import { loadWorklogTemplates, saveWorklogTemplates, type WorklogTemplate } from './worklogTemplates';
import { Picker } from './IssuePicker';
import { Modal } from './uiPrimitives';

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

