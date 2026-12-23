import { mapWithConcurrency } from '../shared/concurrency.ts';
import { text } from '../shared/jira.ts';
import type { Comment } from '../shared/tickets.ts';

// Who waits for whom, judged only from the recent comments of tickets the user takes part in.
// The rules are fixed and explained on the screen; nothing is written to Jira.
type Ticket = { key: string; title: string; status: string; category: string; assigneeInfo?: { id: string } };
export type InboxItem = {
  key: string;
  title: string;
  status: string;
  side: 'me' | 'others';
  reason: 'mention' | 'reply' | 'comment' | 'asked';
  people: string[];
  /** The comment the excerpt comes from. */
  commentId: string;
  /** The newest comment that counted. A handled item stays hidden until this changes. */
  latestId: string;
  created: string;
  excerpt: string;
  /** Visible to one role or group only, so AI tools leave it out. */
  restricted: boolean;
};
export const inboxTicketLimit = 40;

export function mentionedPeople(node: any): { id: string; name: string }[] {
  const people = new Map<string, string>();
  const visit = (value: any) => {
    if (value?.type === 'mention' && value.attrs?.id) people.set(String(value.attrs.id), String(value.attrs.text ?? '').replace(/^@/, ''));
    if (Array.isArray(value?.content)) value.content.forEach(visit);
  };
  visit(node);
  return [...people].map(([id, name]) => ({ id, name }));
}

const plain = (body: unknown) => text(body).replace(/\s+/g, ' ').trim();
const isQuestion = (body: unknown) => plain(body).replace(/https?:\/\/\S+/g, '').includes('?');
/** "@An thanks!" closes a conversation. A longer comment may still ask for something. */
function isThanks(body: unknown) {
  const names = mentionedPeople(body).map((person) => `@${person.name}`);
  const words = names.reduce((rest, name) => rest.replaceAll(name, ' '), plain(body)).trim();
  return !isQuestion(body) && words.length <= 40 && /^[\s,.:]*(thanks|thank you|thx|tks|ok|okay|noted|got it|cảm ơn|cám ơn|đã rõ|vâng|dạ)(?![\p{L}\p{N}])/iu.test(words);
}
const unique = (names: string[]) => [...new Set(names.filter(Boolean))];

/** `comments` are the newest ones of the ticket, newest first. Returns null when nobody waits. */
export function replyInboxItem(ticket: Ticket, comments: Comment[], me: string): InboxItem | null {
  const written = comments.filter((comment) => !comment.app);
  const mineAt = written.findIndex((comment) => comment.authorId === me);
  const mine = written[mineAt];
  const later = mine ? written.slice(0, mineAt) : written;
  const finished = ticket.category === 'done';
  const item = (side: InboxItem['side'], reason: InboxItem['reason'], shown: Comment, people: string[], latestId = shown.id): InboxItem => {
    const words = plain(shown.body);
    return {
      key: ticket.key, title: ticket.title, status: ticket.status, side, reason, people, commentId: shown.id, latestId, created: shown.created,
      excerpt: words.length > 240 ? words.slice(0, 239).trimEnd() + '…' : words, restricted: !!shown.visibility,
    };
  };

  const toMe = later.filter((comment) => mentionedPeople(comment.body).some((person) => person.id === me));
  // A comment that names only other people is their conversation.
  const open = later.filter((comment) => toMe.includes(comment) || !mentionedPeople(comment.body).length);
  if (toMe.length) return item('me', 'mention', toMe[0], unique(toMe.map((comment) => comment.author)), open[0].id);
  if (finished) return null;
  if (open.length && (mine || ticket.assigneeInfo?.id === me))
    return item('me', mine ? 'reply' : 'comment', open[0], unique(open.map((comment) => comment.author)));

  // The newest of my requests that is still open; a remark of mine after it does not answer it.
  for (const [index, comment] of written.entries()) {
    if (comment.authorId !== me) continue;
    const since = written.slice(0, index).filter((row) => row.authorId !== me);
    const asked = mentionedPeople(comment.body).filter((person) => person.id !== me);
    if (!asked.length) {
      if (!since.length && isQuestion(comment.body)) return item('others', 'asked', comment, []);
      continue;
    }
    const silent = asked.filter((person) => !since.some((row) => row.authorId === person.id));
    if (silent.length && !isThanks(comment.body))
      return item('others', 'asked', comment, unique(silent.map((person) => person.name || written.find((row) => row.authorId === person.id)?.author || person.id)));
  }
  return null;
}

type InboxReader = {
  issues: (jql: string) => Promise<{ items: Ticket[]; more: boolean }>;
  comments: (key: string) => Promise<Comment[]>;
};
const status = (error: unknown) => (error as { status?: number } | null)?.status;

export async function loadReplyInbox(read: InboxReader, me: string, days: number) {
  const mine = 'assignee = currentUser() OR reporter = currentUser()';
  const recent = `updated >= -${days}d ORDER BY updated DESC`;
  const found = await read.issues(`(${mine} OR watcher = currentUser()) AND ${recent}`).catch((error) => {
    // Jira refuses `watcher` on sites where watching is switched off.
    if (status(error) !== 400) throw error;
    return read.issues(`(${mine}) AND ${recent}`);
  });
  const tickets = found.items.slice(0, inboxTicketLimit);
  const failed: string[] = [];
  let failure: unknown;
  const items = await mapWithConcurrency(tickets, 4, async (ticket) => {
    if (status(failure) !== 429) {
      try {
        return replyInboxItem(ticket, await read.comments(ticket.key), me);
      } catch (error) {
        if (status(failure) !== 429) failure = error;
      }
    }
    failed.push(ticket.key);
    return null;
  });
  if (tickets.length && failed.length === tickets.length) throw failure;
  return {
    items: items.filter((item) => item !== null),
    read: tickets.length - failed.length,
    failed,
    more: found.more || found.items.length > tickets.length,
  };
}

/** Replaces what is known about one ticket, or drops it when nobody waits there any more. */
export function withTicket(items: InboxItem[], key: string, item: InboxItem | null) {
  if (!item) return items.filter((row) => row.key !== key);
  return items.some((row) => row.key === key) ? items.map((row) => (row.key === key ? item : row)) : [...items, item];
}

export type Handled = Record<string, string>;

export function readHandled(raw: string | null): Handled {
  try {
    const saved: unknown = JSON.parse(raw || 'null');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch {
    return {};
  }
}

export function withHandled(handled: Handled, item: Pick<InboxItem, 'key' | 'latestId'>): Handled {
  const { [item.key]: _, ...others } = handled;
  return Object.fromEntries([...Object.entries(others), [item.key, item.latestId]].slice(-300));
}

export function openItems(items: InboxItem[], handled: Handled) {
  const open = items
    .filter((item) => handled[item.key] !== item.latestId)
    .sort((a, b) => Number(b.reason === 'mention') - Number(a.reason === 'mention') || Date.parse(b.created) - Date.parse(a.created));
  return {
    waitingForMe: open.filter((item) => item.side === 'me'),
    waitingForOthers: open.filter((item) => item.side === 'others'),
    handled: items.filter((item) => handled[item.key] === item.latestId),
  };
}

/** Value and unit for `Intl.RelativeTimeFormat`. */
export function waitingTime(created: string, now: number): [number, 'minute' | 'hour' | 'day'] {
  const minutes = Math.max(1, Math.floor((now - Date.parse(created)) / 60_000));
  if (minutes < 60) return [-minutes, 'minute'];
  return minutes < 1440 ? [-Math.floor(minutes / 60), 'hour'] : [-Math.floor(minutes / 1440), 'day'];
}
