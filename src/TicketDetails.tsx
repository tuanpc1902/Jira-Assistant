import { tr } from './i18n';
import { useEffect, useId, useState } from 'react';
import { Play } from 'lucide-react';
import type { CommentPage, Options, Field } from '../shared/tickets';
import { type Issue, type User, api, day, clock, fmt, errorText } from './model';
import { LoadingStatus, Modal } from './components';
import { CommentReview } from './AssistantReview';
import { BugTriagePanel, fsComment } from './BugTriagePanel';
import { bugRootCauseField, causeFromJiraOption, containsFsLink, fsLink, fsRequired, type CauseKey } from './bugTriage';
import type { ReactNode } from 'react';

type Detail = Issue & {
  assignee?: string;
  reporter?: string;
  parent?: string;
  description?: unknown;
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

function JiraContent({ value }: { value: unknown }) {
  const render = (node: any, key: string): ReactNode => {
    if (node == null || typeof node === 'boolean') return null;
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map((item, index) => render(item, `${key}-${index}`));
    if (node.type === 'text') {
      let child: ReactNode = node.text || '';
      for (const mark of node.marks || []) {
        if (mark.type === 'strong') child = <strong key={key}>{child}</strong>;
        else if (mark.type === 'em') child = <em key={key}>{child}</em>;
        else if (mark.type === 'strike') child = <s key={key}>{child}</s>;
        else if (mark.type === 'underline') child = <u key={key}>{child}</u>;
        else if (mark.type === 'code') child = <code key={key}>{child}</code>;
        else if (mark.type === 'link') {
          const href = String(mark.attrs?.href || '');
          if (/^https?:\/\//i.test(href)) child = <a key={key} href={href} target="_blank" rel="noreferrer">{child}</a>;
        }
      }
      return child;
    }
    const children = (node.content || []).map((item: unknown, index: number) => render(item, `${key}-${index}`));
    const Tag = ({ paragraph: 'p', heading: `h${Math.min(6, Math.max(1, Number(node.attrs?.level) || 3))}`, bulletList: 'ul', orderedList: 'ol', listItem: 'li', blockquote: 'blockquote', codeBlock: 'pre', panel: 'aside', table: 'table', tableRow: 'tr', tableCell: 'td', tableHeader: 'th' } as Record<string, any>)[node.type];
    if (node.type === 'hardBreak') return <br key={key} />;
    if (node.type === 'rule') return <hr key={key} />;
    if (node.type === 'mention') return <span key={key} className="jira-mention">{node.attrs?.text || node.attrs?.user?.displayName || ''}</span>;
    if (node.type === 'inlineCard' || node.type === 'blockCard') {
      const href = String(node.attrs?.url || '');
      return /^https?:\/\//i.test(href) ? <a key={key} href={href} target="_blank" rel="noreferrer">{href}</a> : null;
    }
    return Tag ? <Tag key={key}>{children}</Tag> : <span key={key}>{children}</span>;
  };
  if (typeof value === 'string') return <div className="jira-content">{value}</div>;
  return <div className="jira-content">{render(value, 'jira')}</div>;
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
      ) : f.kind === 'textarea' ? (
        <textarea required={f.required} maxLength={1000} value={value} onChange={(e) => change(e.target.value)} />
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
  const actionFormId = useId();
  const [data, set] = useState<Detail>(),
    [options, configure] = useState<Options>();
  const [error, fail] = useState(''),
    [success, notify] = useState(''),
    [busy, wait] = useState(false);
  const [section, switchTo] = useState(0),
    [id, transition] = useState(''),
    [body, comment] = useState('');
  const [visibilityType, setVisibilityType] = useState<'' | 'group' | 'role'>('');
  const [visibilityValue, setVisibilityValue] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [edits, edit] = useState<Record<string, string>>({}),
    [form, fill] = useState<Record<string, string>>({});
  const [inline, setInline] = useState('');
  const [triageOpen, setTriageOpen] = useState(false);
  const [fsReference, setFsReference] = useState('');
  const [confirmedFsLink, setConfirmedFsLink] = useState('');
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
  const canUpdate = data?.assigneeInfo?.id === user.id;
  const rootCauseField = canUpdate && data ? bugRootCauseField(data, move) : undefined;
  const causeOptions = rootCauseField?.options ?? [];
  const optionForCause = (cause: CauseKey) => {
    const matches = causeOptions.filter(option => causeFromJiraOption(option.name) === cause);
    return matches.length === 1 ? matches[0] : undefined;
  };
  const chosenCause = causeFromJiraOption(causeOptions.find(option => rootCauseField && option.id === form[rootCauseField.id])?.name ?? '');
  const reference = fsLink(fsReference);
  const needsFsComment = fsRequired(chosenCause);
  const fsPosted = !!reference && (confirmedFsLink === reference || !!options?.comments.some(item => containsFsLink(item.body, reference)));

  function prepareFsComment() {
    if (!reference || !chosenCause || fsPosted) return;
    const next = containsFsLink(body, reference) ? body : [body.trim(), fsComment(chosenCause, reference)].filter(Boolean).join('\n\n');
    if (next.length > 10000) { fail(tr('triage:draftTooLong')); return; }
    fail('');
    comment(next);
    switchTo(3);
  }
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
            disabled={busy || !canUpdate}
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
    if (busy || !options || !canUpdate) return;
    if (action === 'move' && needsFsComment && !fsPosted) return;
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
        visibilityType: action === 'comment' ? visibilityType : undefined,
        visibilityValue: action === 'comment' ? visibilityValue : undefined,
      };
      await api('ticket', req);
      notify(tr('ticket:saved'));
      if (action === 'comment') {
        if (containsFsLink(body, reference)) setConfirmedFsLink(reference);
        comment('');
        setVisibilityType('');
        setVisibilityValue('');
      }
      if (action === 'fields') edit({});
      if (action === 'fields') setInline('');
      if (action === 'move') {
        transition('');
        fill({});
        setTriageOpen(false);
        setFsReference('');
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
  async function loadMoreComments() {
    if (!options || loadingComments || options.comments.length >= options.totalComments) return;
    setLoadingComments(true);
    fail('');
    try {
      const page = await api<CommentPage>('ticket', {
        ...payload,
        action: 'comments',
        startAt: options.comments.length,
      });
      configure({ ...options, comments: [...options.comments, ...page.comments], totalComments: page.total });
    } catch (e) {
      fail(errorText(e));
    } finally {
      setLoadingComments(false);
    }
  }
  let actions: ReactNode = null;
  if (data && options && canUpdate) {
    if (section === 0) {
      actions = <>
        <button type="button" onClick={() => start(data)}>
          <Play />
          {tr('worklog:time')}
        </button>
        <button type="button" className="button button-primary" onClick={() => logTime(data)}>
          {tr('worklog:add')}
        </button>
      </>;
    } else if (section === 1 && options.fields.length) {
      actions = <button type="submit" form={actionFormId} className="button button-primary" disabled={busy || !dirty.length}>
        {tr('ticket:save')}
      </button>;
    } else if (section === 2 && options.moves.length) {
      actions = <button type="submit" form={actionFormId} className="button button-primary" disabled={busy || !move || !!move.unsupported.length || (needsFsComment && !fsPosted)}>
        {tr('ticket:change')}
      </button>;
    } else if (section === 3) {
      actions = <button type="submit" form={actionFormId} className="button button-primary" disabled={busy || !body.trim() || (!!visibilityType && !visibilityValue.trim())}>
        {tr('ticket:post')}
      </button>;
    }
  }

  return (
    <Modal title={ticket} close={() => !busy && close()} footer={busy ? <><LoadingStatus label={tr('common:processing')} />{actions}</> : actions}>
      <div className="ticket-detail-layout">
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      {!data || !options ? (
        !error && <LoadingStatus label={tr('ticket:loading')} skeleton="detail" />
      ) : (
        <>
          <header className="ticket-detail-header">
            <div className="ticket-detail-context">
              <span className={'ticketstate ' + data.category}>{data.status}</span>
              <span className="ticket-detail-key">{data.key}</span>
              {data.project && <span className="ticket-detail-project">{data.project}</span>}
              {user && (
                <a className="ticket-detail-open" target="_blank" rel="noreferrer" href={'https://' + user.site + '/browse/' + data.key}>
                  {tr('ticket:open')}
                </a>
              )}
            </div>
            <h1>{data.title}</h1>
          </header>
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
              {data.description ? <JiraContent value={data.description} /> : <p>{tr('ticket:empty')}</p>}
            </>
          )}
          {options.unavailable.includes(['', 'fields', 'moves', 'comments'][section]) && (
            <p className="warn">{tr('ticket:unavailable')}</p>
          )}
          {!canUpdate && <p className="muted">{tr('errors:assigneeOnly')}</p>}
          {section === 1 &&
            (options.fields.length ? (
              <form
                id={actionFormId}
                onSubmit={(e) => {
                  e.preventDefault();
                  void save('fields');
                }}
              >
                {canUpdate && <p className="muted">{tr('ticket:editable')}</p>}
                <fieldset disabled={!canUpdate} className="field-grid ticket-read-fields">{options.fields.map((f) => (
                    <FieldInput
                      key={f.id}
                      field={{ ...f, required: f.required && !!original(f) }}
                      value={edits[f.id] ?? original(f)}
                      change={(v) => edit({ ...edits, [f.id]: v })}
                    />
                ))}</fieldset>
              </form>
            ) : (
              <p>{tr('ticket:noFields')}</p>
            ))}
          {section === 2 &&
            (canUpdate && options.moves.length ? (
              <form
                id={actionFormId}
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
                      setTriageOpen(false);
                      setFsReference('');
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
                {data && rootCauseField && !move?.unsupported.length && <div className="bug-triage-workflow">
                  <button type="button" aria-expanded={triageOpen} onClick={() => setTriageOpen(open => !open)}>{tr('triage:suggest')}</button>
                  {triageOpen && <BugTriagePanel ticket={data} startReviewed canApply={cause => !!optionForCause(cause)} onApply={cause => {
                    const option = optionForCause(cause);
                    if (option) fill(previous => ({ ...previous, [rootCauseField.id]: option.id }));
                  }} />}
                  {needsFsComment && <div className="bug-triage">
                    <label>{tr('triage:fsSection')}
                      <input inputMode="url" value={fsReference} maxLength={2048} onChange={event => setFsReference(event.target.value)} />
                    </label>
                    <small role="status">{tr(fsPosted ? 'triage:commentFound' : 'triage:commentRequired')}</small>
                    {!fsPosted && <div className="assistant-controls">
                      <button type="button" disabled={!reference || busy} onClick={prepareFsComment}>{tr('triage:prepareComment')}</button>
                      <button type="button" onClick={() => switchTo(3)}>{tr('triage:viewComments')}</button>
                    </div>}
                  </div>}
                </div>}
              </form>
            ) : (
              canUpdate && <p>{tr('ticket:noMoves')}</p>
            ))}
          {section === 3 && (
            <>
              {canUpdate && <form
                id={actionFormId}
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
                <label>
                  {tr('ticket:visibility')}
                  <select
                    value={visibilityType}
                    onChange={(e) => setVisibilityType(e.target.value as '' | 'group' | 'role')}
                  >
                    <option value="">{tr('ticket:visibleToAll')}</option>
                    <option value="group">{tr('ticket:limitToGroup')}</option>
                    <option value="role">{tr('ticket:limitToRole')}</option>
                  </select>
                </label>
                {visibilityType && (
                  <label>
                    {visibilityType === 'group' ? tr('ticket:groupName') : tr('ticket:roleName')}
                    <input
                      required
                      maxLength={255}
                      value={visibilityValue}
                      onChange={(e) => setVisibilityValue(e.target.value)}
                    />
                  </label>
                )}
                <CommentReview draft={body} onApply={comment} />
              </form>}
              <small>{tr('ticket:recent')}: {options.comments.length}/{options.totalComments}</small>
              {options.comments.map((c) => (
                <article className="discussion" key={c.id}>
                  <strong>{c.author}</strong>{' '}
                  <small>{new Date(c.created).toLocaleString(document.documentElement.lang)}</small>
                  {c.visibility && (
                    <small className="comment-visibility">
                      {' · '}{c.visibility.type === 'group' ? tr('ticket:restrictedGroup') : tr('ticket:restrictedRole')}: {c.visibility.value}
                    </small>
                  )}
                  <JiraContent value={c.body} />
                </article>
              ))}
              {options.comments.length < options.totalComments && (
                <button type="button" disabled={loadingComments} onClick={() => void loadMoreComments()}>
                  {loadingComments ? <LoadingStatus label={tr('ticket:loadingComments')} /> : tr('ticket:loadMoreComments')}
                </button>
              )}
            </>
          )}
        </>
      )}
      </div>
    </Modal>
  );
}
