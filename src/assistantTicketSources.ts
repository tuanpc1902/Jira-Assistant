import { summarySources } from '../shared/aiSummary';
import type { CommentPage } from '../shared/tickets';
import { api, type Issue } from './model';

export async function loadAssistantTicketSources(key: string, scope: string) {
  const [issue, page] = await Promise.all([
    api<Issue & { description?: unknown }>('detail', { key, scope }),
    api<CommentPage>('ticket', { key, scope, action: 'comments', startAt: 0 }),
  ]);
  return { sources: summarySources(issue, page.comments), totalComments: page.total };
}
