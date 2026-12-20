import type { Issue } from './model';

export type TicketCandidate = Pick<Issue, 'key' | 'title' | 'updated'>;

export function ticketSuggestions<T extends TicketCandidate>(issues: T[], value: string) {
  const query = value.trim().toLowerCase();
  const unique = new Map<string, T>();
  for (const issue of issues) {
    if (!issue.key) continue;
    const key = issue.key.toUpperCase();
    if (!unique.has(key)) unique.set(key, issue);
  }
  const eligible = [...unique.values()];
  if (!query) {
    return eligible.sort((a, b) => (Date.parse(b.updated || '') || 0) - (Date.parse(a.updated || '') || 0)).slice(0, 6);
  }
  const matches = eligible.filter((issue) => `${issue.key} ${issue.title}`.toLowerCase().includes(query));
  const exact = matches.find((issue) => issue.key.toLowerCase() === query);
  return (exact ? [exact, ...matches.filter((issue) => issue !== exact)] : matches).slice(0, 6);
}
