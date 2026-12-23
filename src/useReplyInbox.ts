import { useRef, useState } from 'react';
import type { Comment, CommentPage } from '../shared/tickets';
import { api, errorText, type Issue, type User } from './model';
import { loadReplyInbox, readHandled, replyInboxItem, withHandled, withTicket, type Handled, type InboxItem } from './replyInboxData';

type Result = Awaited<ReturnType<typeof loadReplyInbox>> & { days: number; readAt: number };

/** Held by the app shell, so what was read stays available while other screens are open. */
export function useReplyInbox(user: User | null) {
  const storageKey = user ? `ja-reply-inbox-v1:${encodeURIComponent(user.site)}:${encodeURIComponent(user.id)}` : '';
  const [days, setDays] = useState(14);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [handled, setHandled] = useState(() => readHandled(storageKey && localStorage.getItem(storageKey)));
  const reading = useRef(false);
  // Tickets answered while a load is running: their comments are newer than what the load may have read.
  const answered = useRef(new Map<string, InboxItem | null>());

  async function load() {
    if (!user || reading.current) return;
    reading.current = true;
    answered.current.clear();
    setLoading(true);
    setError('');
    try {
      const { scope } = user;
      const loaded = await loadReplyInbox({
        issues: (jql) => api<{ items: Issue[]; more: boolean }>('issues', { scope, jql }),
        comments: async (key) => (await api<CommentPage>('ticket', { scope, key, action: 'comments', startAt: 0 })).comments,
      }, user.id, days);
      const items = [...answered.current].reduce((rows, [key, item]) => withTicket(rows, key, item), loaded.items);
      setResult({ ...loaded, items, days, readAt: Date.now() });
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      reading.current = false;
      setLoading(false);
    }
  }
  /** Judges one ticket again with comments that were just read, e.g. after a reply was posted. */
  function update(ticket: Issue, comments: Comment[]) {
    if (!user) return;
    const item = replyInboxItem(ticket, comments, user.id);
    if (reading.current) answered.current.set(ticket.key, item);
    setResult((current) => current && { ...current, items: withTicket(current.items, ticket.key, item) });
  }
  function keepHandled(next: Handled) {
    setHandled(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep it for this page session. */ }
  }
  return {
    days, setDays, result, loading, error, load, update, handled,
    handle: (item: InboxItem) => keepHandled(withHandled(handled, item)),
    restore: (key: string) => keepHandled(Object.fromEntries(Object.entries(handled).filter(([saved]) => saved !== key))),
  };
}
