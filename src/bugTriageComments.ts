import type { CommentPage } from '../shared/tickets';
import { ticketText } from './bugTriage';
import { api } from './model';

// Fetch only on request. Restricted comments are excluded from AI input.
export async function loadTriageComments(key: string, scope: string) {
  const page = await api<CommentPage>('ticket', { action: 'comments', key, scope, startAt: 0 });
  return page.comments.filter(comment => !comment.visibility)
    .map(comment => {
      const body = ticketText(comment.body).trim();
      return body ? [comment.created, body].filter(Boolean).join('\n') : '';
    }).filter(Boolean).join('\n\n');
}
