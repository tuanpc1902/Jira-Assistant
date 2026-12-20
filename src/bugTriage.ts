import { hasUncertainContext } from '../shared/bugEvidence.ts';
import { bugRules as rules } from '../shared/bugClassificationRules.ts';

const tentative = /\?|\b(?:maybe|possibly|suspect(?:ed)?|unconfirmed|not (?:yet |a )?confirmed|not a duplicate|no evidence|ruled out|co the|nghi ngo|chua xac nhan|khong phai)\b/;

export const bugCauses = rules.map(({ key, name, owner }) => ({ key, name, owner }));
export type CauseKey = typeof bugCauses[number]['key'];
export type BugTicket = { key: string; title: string; description?: unknown; versions?: string[] };
export type TriageAnswer = 'yes' | 'no' | 'unknown';

function normalized(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
}

type JiraText = { type?: string; text?: string; attrs?: { url?: string }; marks?: { type?: string; attrs?: { href?: string } }[]; content?: unknown[] };

export function ticketText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  const node = value as JiraText;
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'blockCard' || node.type === 'inlineCard') return node.attrs?.url ?? '';
  const inline = ['paragraph', 'heading', 'codeBlock'].includes(node.type ?? '');
  return Array.isArray(node.content) ? node.content.map(ticketText).join(inline ? '' : '\n') : '';
}

export function analyzeBug(ticket: BugTicket, extra: string, answers: Partial<Record<CauseKey, TriageAnswer>> = {}) {
  const evidence = [
    ...`${ticket.title}\n${ticketText(ticket.description)}`.split(/\r?\n/).map(line => ({ line, source: 'ticket' as const })),
    ...extra.split(/\r?\n/).map(line => ({ line, source: 'extra' as const })),
  ];
  // Workflow rules are ordered, not scored. A speculative higher-priority match needs confirmation.
  for (const { key, signal } of rules) {
    if (answers[key] === 'no') continue;
    const matches = evidence.filter(({ line }) => signal.test(normalized(line)));
    const found = matches[0];
    if (answers[key] === 'yes') return { kind: 'suggested' as const, key, source: 'confirmed' as const };
    const regression = rules.find(rule => rule.key === 'regression');
    const conflictingTimeline = key === 'legacy' && !!found && answers.regression !== 'no' &&
      evidence.some(({ line }) => regression?.signal.test(normalized(line)));
    if (answers[key] === 'unknown' || conflictingTimeline || matches.some(({ line }) => tentative.test(normalized(line)) || hasUncertainContext(line, line))) {
      return { kind: 'uncertain' as const, key, evidence: found?.line.trim(), source: found?.source };
    }
    if (found) return { kind: 'suggested' as const, key, evidence: found.line.trim(), source: found.source };
  }
  return { kind: 'uncertain' as const };
}

export function fsRequired(key: CauseKey | undefined) {
  return key === 'missed' || key === 'wrong';
}

export function causeFromJiraOption(name: string) {
  return bugCauses.find(cause => normalized(cause.name) === normalized(name))?.key;
}

export function bugRootCauseField<T extends { id: string; name: string; kind: string }>(issue: { kind: string }, move?: { to: string; fields: T[] }) {
  if (normalized(issue.kind) !== 'bug' || !move || normalized(move.to) !== 'code review') return undefined;
  const matches = move.fields.filter(field => /^customfield_\d+$/.test(field.id) && field.kind === 'option' && normalized(field.name) === 'bug root cause');
  return matches.length === 1 ? matches[0] : undefined;
}

export function fsLink(value: string) {
  if (!/^https?:\/\/[^\s]+$/i.test(value.trim())) return '';
  try {
    const url = new URL(value.trim());
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* Let the field show a validation hint instead. */ }
  return '';
}

export function containsFsLink(value: unknown, expected: string): boolean {
  if (!expected) return false;
  if (typeof value === 'string') {
    return (value.match(/https?:\/\/[^\s<>"']+/gi) ?? []).some(url => fsLink(url) === expected || fsLink(url.replace(/[),.;!?]+$/, '')) === expected);
  }
  if (!value || typeof value !== 'object') return false;
  const node = value as JiraText;
  return fsLink(node.attrs?.url ?? '') === expected ||
    (Array.isArray(node.marks) && node.marks.some(mark => mark.type === 'link' && fsLink(mark.attrs?.href ?? '') === expected)) ||
    containsFsLink(node.text, expected) ||
    (Array.isArray(node.content) && node.content.some(child => containsFsLink(child, expected)));
}
