import { commentSources, summarySources, type SummarySource } from '../shared/aiSummary';
import type { CommentPage } from '../shared/tickets';
import { language, tr } from './i18n';
import { api, type Issue } from './model';

const readComments = (key: string, scope: string, startAt: number) =>
  api<CommentPage>('ticket', { key, scope, action: 'comments', startAt });

// `readComments` counts restricted comments too, so the next page starts in the right place.
const fromPage = (page: CommentPage) => ({
  sources: commentSources(page.comments),
  authors: Object.fromEntries(page.comments.map((comment) => [`comment-${comment.id}`, comment.author])),
  readComments: page.comments.length,
  totalComments: page.total,
});

export async function loadAssistantTicketSources(key: string, scope: string) {
  const [issue, page] = await Promise.all([
    api<Issue & { description?: unknown }>('detail', { key, scope }),
    readComments(key, scope, 0),
  ]);
  return { ...fromPage(page), sources: summarySources(issue, page.comments) };
}

export async function loadOlderTicketComments(key: string, scope: string, startAt: number) {
  return fromPage(await readComments(key, scope, startAt));
}

export function ticketSourceName({ id, date }: SummarySource) {
  if (id === 'ticket') return tr('ticketWork:source_ticket');
  const note = /^manual-(\d+)$/.exec(id);
  if (note) return tr('ticketWork:source_manual').replace('{number}', note[1]);
  if (!id.startsWith('comment-') || !date) return id;
  return tr('ticketWork:source_comment').replace('{date}', new Date(date).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' }));
}
