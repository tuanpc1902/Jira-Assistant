import { tr } from './i18n';
import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import type { Options, Field } from '../shared/tickets';
import { type Issue, type User, api, day, clock, fmt, errorText } from './model';
import { Modal } from './components';

type Detail = Issue & {
  assignee?: string;
  reporter?: string;
  parent?: string;
  description?: string;
  labels?: string[];
  components?: string[];
  versions?: string[];
  remaining?: number;
  updated?: string;
  due?: string;
  created?: string;
  project?: string;
};
function initial(f: Field, v = '') {
  if (f.kind !== 'datetime' || !v) return v;
  const t = Date.parse(v);
  return Number.isFinite(t) ? day(t) + 'T' + clock(t) : '';
}
function FieldInput({
  field: f,
  value,
  change,
}: {
  field: Field;
  value: string;
  change: (v: string) => void;
}) {
  return (
    <label>
      {f.name}
      {f.required ? ' *' : ''}
      {f.kind === 'option' ? (
        <select required={f.required} value={value} onChange={(e) => change(e.target.value)}>
          <option value="">-</option>
          {f.options?.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      ) : (
        <input
          required={f.required}
          type={f.kind === 'datetime' ? 'datetime-local' : f.kind === 'string' ? 'text' : f.kind}
          step={f.kind === 'number' ? 'any' : undefined}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </label>
  );
}
type Props = {
  user: User;
  ticket: string;
  close: () => void;
  logTime: (i: Issue) => void;
  start: (i: Issue) => void;
  changed: (i: Issue) => void;
};
export function TicketDetails({ user, ticket, close, logTime, start, changed }: Props) {
  const [data, set] = useState<Detail>(),
    [options, configure] = useState<Options>();
  const [error, fail] = useState(''),
    [success, notify] = useState(''),
    [busy, wait] = useState(false);
  const [section, switchTo] = useState(0),
    [id, transition] = useState(''),
    [body, comment] = useState('');
  const [edits, edit] = useState<Record<string, string>>({}),
    [form, fill] = useState<Record<string, string>>({});
  const [inline, setInline] = useState('');
  const payload = { scope: user?.scope, key: ticket };
  async function load() {
    const [info, options] = await Promise.all([
      api<Detail>('detail', payload),
      api<Options>('ticket', { ...payload, action: 'options' }),
    ]);
    return { info, options };
  }
  function display(v: { info: Detail; options: Options }) {
    set(v.info);
    configure(v.options);
  }
  useEffect(() => {
    let cancelled = false;
    load()
      .then((v) => {
        if (!cancelled) display(v);
      })
      .catch((e) => {
        if (!cancelled) fail(errorText(e));
      });
    return () => {
      cancelled = true;
    };
  }, [ticket, user]);
  const hours = (v?: number) => (v == null ? '-' : fmt(v));
  const move = options?.moves.find((m) => m.id === id);
  const original = (f: Field) => initial(f, options?.values[f.id]);
  const dirty = options?.fields.filter((f) => edits[f.id] != null && edits[f.id] !== original(f)) || [];
  const field = (id: string) => options?.fields.find((f) => f.id === id);
  const scheduleField = (pattern: RegExp) =>
    options?.fields.find(
      (f) => f.id.startsWith('customfield_') && f.kind === 'date' && pattern.test(f.name),
    );
  const startField = scheduleField(/start date/i);
  const devDueField = scheduleField(/dev(?:elopment)?[ -]due/i);
  function inlineValue(f: Field) {
    const label =
      f.id === 'summary'
        ? tr('ticket:summary')
        : f.id === 'duedate'
          ? tr('ticket:due')
            : f.id === startField?.id
              ? tr('ticket:startDate')
              : f.id === devDueField?.id
                ? tr('ticket:devDueDate')
                : f.name;
    return (
      <dd>
        {inline === f.id ? (
          <div className="inline-edit">
            <FieldInput
              field={{ ...f, name: label }}
              value={edits[f.id] ?? original(f)}
              change={(v) => edit({ ...edits, [f.id]: v })}
            />
            <button
              type="button"
              disabled={busy || !dirty.some((item) => item.id === f.id)}
              onClick={() => void save('fields')}
            >
              {tr('ticket:save')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                edit({ ...edits, [f.id]: original(f) });
                setInline('');
              }}
            >
              {tr('common:cancel')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="inline-value"
            disabled={busy}
            onClick={() => {
              edit({ ...edits, [f.id]: original(f) });
              setInline(f.id);
            }}
          >
            {original(f) || tr('ticket:emptyValue')}
          </button>
        )}
      </dd>
    );
  }
  async function save(action: string) {
    if (busy || !options) return;
    wait(true);
    fail('');
    notify('');
    try {
      const values: Record<string, string> = {};
      for (const f of action === 'fields' ? dirty : action === 'move' ? move?.fields || [] : []) {
        const v = action === 'fields' ? edits[f.id] : form[f.id];
        if (action === 'move' && !v) continue;
        values[f.id] = f.kind === 'datetime' && v ? new Date(v).toISOString() : v;
      }
      const req = {
        ...payload,
        action,
        id,
        values,
        original: options.values,
        body: action === 'comment' ? body.trim() : undefined,
      };
      await api('ticket', req);
      notify(tr('ticket:saved'));
      if (action === 'comment') comment('');
      if (action === 'fields') edit({});
      if (action === 'fields') setInline('');
      if (action === 'move') {
        transition('');
        fill({});
      }
      const v = await load();
      display(v);
      changed(v.info);
    } catch (e) {
      fail(errorText(e));
    } finally {
      wait(false);
    }
  }
  return (
    <Modal title={data?.title || ticket} close={() => !busy && close()}>
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      {!data || !options ? (
        !error && <p>{tr('ticket:loading')}</p>
      ) : (
        <>
          <div className="between">
            <span className={'ticketstate ' + data.category}>{data.status}</span>
            {user && (
              <a target="_blank" rel="noreferrer" href={'https://' + user.site + '/browse/' + data.key}>
                {tr('ticket:open')}
              </a>
            )}
          </div>
          <p className="muted issue-key">
            {data.key}
            {data.project ? ' · ' + data.project : ''}
          </p>
          {field('summary') ? (
            <dl className="ticket-info">
              <div>
                <dt>{tr('ticket:summary')}</dt>
                {inlineValue(field('summary')!)}
              </div>
            </dl>
          ) : (
            <h3 className="issue-summary">{data.title}</h3>
          )}
          <div className="detail-nav">
            {[tr('ticket:details'), tr('ticket:fields'), tr('ticket:status'), tr('ticket:comments')].map(
              (name, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={busy}
                  aria-pressed={section === i}
                  onClick={() => {
                    switchTo(i);
                    fail('');
                    notify('');
                  }}
                >
                  {name}
                </button>
              ),
            )}
          </div>
          {success && <p role="status">{success}</p>}
          {section === 0 && (
            <>
              <dl className="ticket-info">
                {[
                  [tr('ticket:project'), data.project],
                  [tr('ticket:type'), data.kind],
                  [tr('ticket:assignee'), data.assignee],
                  [tr('ticket:reporter'), data.reporter],
                  [tr('ticket:parent'), data.parent],
                  [tr('ticket:original'), hours(data.estimate)],
                  [tr('ticket:spent'), hours(data.spent)],
                  [tr('ticket:remaining'), hours(data.remaining)],
                  [
                    tr('ticket:created'),
                    data.created &&
                      new Date(data.created).toLocaleDateString(document.documentElement.lang),
                  ],
                  [tr('ticket:components'), data.components?.join(', ')],
                  [tr('ticket:labels'), data.labels?.join(', ')],
                  [tr('ticket:versions'), data.versions?.join(', ')],
                  [
                    tr('ticket:updated'),
                    data.updated && new Date(data.updated).toLocaleString(document.documentElement.lang),
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value || '-'}</dd>
                  </div>
                ))}
              </dl>
              {(field('priority') || field('duedate') || startField || devDueField) && (
                <dl className="ticket-info">
                  {[field('priority'), field('duedate'), startField, devDueField]
                    .filter((f): f is Field => !!f)
                    .map((f) => (
                      <div key={f.id}>
                        <dt>
                          {f.id === 'priority'
                            ? tr('ticket:priority')
                            : f.id === 'duedate'
                            ? tr('ticket:due')
                            : f.id === startField?.id
                              ? tr('ticket:startDate')
                              : tr('ticket:devDueDate')}
                        </dt>
                        {inlineValue(f)}
                      </div>
                    ))}
                </dl>
              )}
              <strong>{tr('ticket:description')}</strong>
              <p className="ticket-body">{data.description || tr('ticket:empty')}</p>
              <footer>
                <button onClick={() => start(data)}>
                  <Play />
                  {tr('worklog:time')}
                </button>
                <button className="button button-primary" onClick={() => logTime(data)}>
                  {tr('worklog:add')}
                </button>
              </footer>
            </>
          )}
          {options.unavailable.includes(['', 'fields', 'moves', 'comments'][section]) && (
            <p className="warn">{tr('ticket:unavailable')}</p>
          )}
          {section === 1 &&
            (options.fields.length ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void save('fields');
                }}
              >
                <p className="muted">{tr('ticket:editable')}</p>
                <div className="field-grid">
                  {options.fields.map((f) => (
                    <FieldInput
                      key={f.id}
                      field={{ ...f, required: f.required && !!original(f) }}
                      value={edits[f.id] ?? original(f)}
                      change={(v) => edit({ ...edits, [f.id]: v })}
                    />
                  ))}
                </div>
                <footer>
                  <button className="button button-primary" disabled={busy || !dirty.length}>
                    {tr('ticket:save')}
                  </button>
                </footer>
              </form>
            ) : (
              <p>{tr('ticket:noFields')}</p>
            ))}
          {section === 2 &&
            (options.moves.length ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void save('move');
                }}
              >
                <label>
                  {tr('ticket:transition')}
                  <select
                    required
                    value={id}
                    onChange={(e) => {
                      transition(e.target.value);
                      fill({});
                    }}
                  >
                    <option value="">{tr('ticket:pick')}</option>
                    {options.moves.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                        {m.name !== m.to ? ' ' + tr('ticket:arrow') + ' ' + m.to : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {move?.unsupported.length ? (
                  <p className="warn">
                    {tr('ticket:required')} {move.unsupported.join(', ')}
                  </p>
                ) : (
                  move?.fields.map((f) => (
                    <FieldInput
                      key={f.id}
                      field={f}
                      value={form[f.id] || ''}
                      change={(v) => fill({ ...form, [f.id]: v })}
                    />
                  ))
                )}
                <footer>
                  <button
                    className="button button-primary"
                    disabled={busy || !move || !!move.unsupported.length}
                  >
                    {tr('ticket:change')}
                  </button>
                </footer>
              </form>
            ) : (
              <p>{tr('ticket:noMoves')}</p>
            ))}
          {section === 3 && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void save('comment');
                }}
              >
                <label>
                  {tr('ticket:newComment')}
                  <textarea
                    value={body}
                    required
                    maxLength={10000}
                    onChange={(e) => comment(e.target.value)}
                    placeholder={tr('ticket:write')}
                  />
                </label>
                <footer>
                  <button disabled={busy || !body.trim()} className="button button-primary">
                    {tr('ticket:post')}
                  </button>
                </footer>
              </form>
              <small>{tr('ticket:recent')}</small>
              {options.comments.slice(0, 20).map((c) => (
                <article className="discussion" key={c.id}>
                  <strong>{c.author}</strong>{' '}
                  <small>{new Date(c.created).toLocaleString(document.documentElement.lang)}</small>
                  <p className="ticket-body">{c.body}</p>
                </article>
              ))}
            </>
          )}
        </>
      )}
    </Modal>
  );
}
