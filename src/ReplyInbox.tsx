import { useRef } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import type { AssistantRequest } from './assistantTools';
import { language, tr } from './i18n';
import { clock, type User } from './model';
import { inboxTicketLimit, openItems, waitingTime, type InboxItem } from './replyInboxData';
import { LoadingStatus } from './uiPrimitives';
import type { useReplyInbox } from './useReplyInbox';
import './reply-inbox.css';

const sentence = ({ reason, people }: InboxItem) => people.length
  ? tr(`inbox:${reason}`).replace('{people}', () => new Intl.ListFormat(language).format(people))
  : tr('inbox:askedAnyone');

/** Shows who waits for whom. Comments are read only when the user asks for it, and nothing is written to Jira. */
export function ReplyInbox({ user, inbox, openIssue, askAi, connect }: {
  user: User | null;
  inbox: ReturnType<typeof useReplyInbox>;
  openIssue: (key: string) => void;
  askAi: (request: AssistantRequest) => void;
  connect: () => void;
}) {
  const { result, loading, error } = inbox;
  const headings = useRef<Record<InboxItem['side'], HTMLHeadingElement | null>>({ me: null, others: null });
  const { waitingForMe, waitingForOthers, handled } = openItems(result?.items ?? [], inbox.handled);
  const ago = new Intl.RelativeTimeFormat(language, { numeric: 'always' });
  const now = Date.now();

  const list = (side: InboxItem['side'], items: InboxItem[]) => {
    const name = side === 'me' ? 'forMe' : 'forOthers';
    return (
      <section className="workspace-card inbox-list" aria-labelledby={`inbox-${side}`}>
        <h2 id={`inbox-${side}`} tabIndex={-1} ref={(heading) => { headings.current[side] = heading; }}>
          {tr(`inbox:${name}`)} <span>{items.length}</span>
        </h2>
        {items.length === 0 ? <p className="muted">{tr(`inbox:${name}Empty`)}</p> : (
          <ul>
            {items.map((item) => (
              <li key={item.key}>
                <time dateTime={item.created} title={new Date(item.created).toLocaleString(language)}>{ago.format(...waitingTime(item.created, now))}</time>
                <div>
                  <strong>{sentence(item)}</strong>
                  {item.excerpt && <blockquote>{item.excerpt}</blockquote>}
                  <button type="button" className="plain" aria-haspopup="dialog" onClick={() => openIssue(item.key)}>
                    <b>{item.key}</b> {item.title}
                  </button>
                  <small>{item.status}</small>
                  <div className="inbox-actions">
                    {!item.restricted && <button type="button" onClick={() => askAi({
                      tool: 'ticket-reply', ticket: item.key,
                      objective: tr(side === 'me' ? 'inbox:replyObjective' : 'inbox:reminderObjective').replace('{comment}', `comment-${item.commentId}`),
                    })}>{tr(side === 'me' ? 'inbox:draftReply' : 'inbox:draftReminder')}</button>}
                    <button type="button" title={tr('inbox:handleHelp')} aria-label={`${tr('inbox:handle')}: ${item.key}`} onClick={() => {
                      inbox.handle(item);
                      headings.current[side]?.focus();
                    }}><Check aria-hidden="true" />{tr('inbox:handle')}</button>
                  </div>
                  {item.restricted && <small>{tr('inbox:restricted')}</small>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  };

  if (!user) return (
    <section className="workspace-card inbox-controls">
      <p>{tr('inbox:offline')}</p>
      <button type="button" className="button button-primary" onClick={connect}>{tr('connect:connect')}</button>
    </section>
  );
  return (
    <div className="reply-inbox">
      <section className="workspace-card inbox-controls">
        <label>
          {tr('inbox:period')}
          <select value={inbox.days} disabled={loading} onChange={(event) => inbox.setDays(Number(event.target.value))}>
            {[7, 14, 30].map((days) => <option key={days} value={days}>{tr('inbox:days').replace('{days}', String(days))}</option>)}
          </select>
        </label>
        <button type="button" className={result ? undefined : 'button button-primary'} disabled={loading} onClick={() => void inbox.load()}>
          <RefreshCw className={loading ? 'spin' : undefined} aria-hidden="true" />{tr(result ? 'inbox:reload' : 'inbox:load')}
        </button>
        <div className="inbox-note">
          <p>{tr('inbox:scope').replace('{limit}', String(inboxTicketLimit))}</p>
          <p role="status">
            {result && (loading ? tr('inbox:loading') : tr('inbox:readAt').replace('{count}', String(result.read))
              .replace('{days}', String(result.days)).replace('{time}', clock(result.readAt)) + (result.more ? ` ${tr('inbox:more')}` : ''))}
          </p>
        </div>
        {error && <p className="warn" role="alert">{error}</p>}
        {!!result?.failed.length && <p className="warn">{tr('inbox:failed').replace('{keys}', new Intl.ListFormat(language).format(result.failed))}</p>}
      </section>
      {!result ? loading && <LoadingStatus label={tr('inbox:loading')} skeleton="list" /> : (
        <div className="inbox-columns">
          {list('me', waitingForMe)}
          {list('others', waitingForOthers)}
        </div>
      )}
      {handled.length > 0 && (
        <details className="workspace-card inbox-handled">
          <summary>{tr('inbox:handled').replace('{count}', String(handled.length))}</summary>
          <ul>
            {handled.map((item) => (
              <li key={item.key}>
                <button type="button" className="plain" aria-haspopup="dialog" onClick={() => openIssue(item.key)}><b>{item.key}</b> {item.title}</button>
                <button type="button" aria-label={`${tr('inbox:restore')}: ${item.key}`} onClick={() => {
                  inbox.restore(item.key);
                  headings.current[item.side]?.focus();
                }}>{tr('inbox:restore')}</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
