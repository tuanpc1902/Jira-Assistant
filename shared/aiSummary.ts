import { text } from './jira.ts';
import type { Comment } from './tickets.ts';
import { isGroundedInSources } from './aiGrounding.ts';
export type SummarySource = { id: string; content: string; date?: string };
export function commentSources(comments: Comment[]): SummarySource[] {
  return comments.filter(c => !c.visibility).map(c => ({ id: `comment-${c.id}`, content: text(c.body), date: c.created })).filter(source => source.content.trim());
}
export function summarySources(issue: { key: string; title: string; status: string; description?: unknown }, comments: Comment[]): SummarySource[] {
  return [{ id: 'ticket', content: `${issue.key}: ${issue.title}\nCurrent status: ${issue.status}\n${text(issue.description)}` }, ...commentSources(comments)];
}
export const summaryInstruction = 'Return JSON only: {currentState: entries, timeline: entries, decisions: entries, blockers: entries, nextActions: entries, unknowns: string[]}. Each entry is {text:string, sources:string[], date?:string}. Every entry must reference supplied source IDs. Timeline dates must exactly match a supplied source date; never infer transitions or events from updated timestamps. Distinguish statements from confirmed facts, preserve uncertainty. Never invent evidence. Missing information belongs in unknowns.';
export function validateSummary(output: string, input: string): boolean {
  try {
    if (output.length > 40000) return false;
    const sources = parseSummarySources(input);
    if (!sources) return false;
    const data = JSON.parse(output) as Record<string, unknown>;
    return ['currentState','timeline','decisions','blockers','nextActions'].every(section => Array.isArray(data[section]) && data[section].length <= 100 && data[section].every((e: {text?: unknown; sources?: unknown; date?: unknown}) => e !== null && typeof e === 'object' && typeof e.text === 'string' && e.text.trim().length > 0 && e.text.length <= 8000 && Array.isArray(e.sources) && e.sources.length > 0 && e.sources.length <= sources.length && e.sources.every(id => sources.some(s => s.id === id)) && (section === 'nextActions' || isGroundedInSources(e.text, sources.filter(s => (e.sources as unknown[]).includes(s.id)).flatMap(s => [s.content, s.date ?? '']))) && (section !== 'timeline' && e.date === undefined || typeof e.date === 'string' && sources.some(s => s.date === e.date && (e.sources as unknown[]).includes(s.id))))) && Array.isArray(data.unknowns) && data.unknowns.length <= 100 && data.unknowns.every(x => typeof x === 'string' && x.length <= 4000);
  } catch { return false; }
}
export const summarySections = ['currentState', 'timeline', 'decisions', 'blockers', 'nextActions'] as const;
export type SummaryEntry = { text: string; sources: string[]; date?: string };
export type SummaryDraft = Record<typeof summarySections[number], SummaryEntry[]> & { unknowns: string[] };
export function exportSummaryMarkdown(draft: SummaryDraft, labels: Record<typeof summarySections[number] | 'unknowns', string>): string {
  const escape = (value: string) => value.replace(/[\\`*_{}[\]<>#!|]/g, '\\$&').replace(/\r?\n/g, ' ');
  return [...summarySections.map(section => `## ${escape(labels[section])}\n\n${draft[section].map(entry => `- ${entry.date ? `${escape(entry.date)}: ` : ''}${escape(entry.text)} ${entry.sources.map(id => `[${escape(id)}]`).join(' ')}`).join('\n')}`), `## ${escape(labels.unknowns)}\n\n${draft.unknowns.map(item => `- ${escape(item)}`).join('\n')}`].join('\n\n');
}
export function parseSummarySources(input: string): SummarySource[] | null {
  try {
    const value: unknown = JSON.parse(input);
    if (!Array.isArray(value) || !value.length || value.length > 100) return null;
    const ids = new Set<string>();
    for (const s of value) {
      if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(s.id) || ids.has(s.id) || typeof s.content !== 'string' || !s.content.trim() || s.date !== undefined && (typeof s.date !== 'string' || !Number.isFinite(Date.parse(s.date)))) return null;
      ids.add(s.id);
    }
    return value as SummarySource[];
  } catch { return null; }
}
export function parseSummaryDraft(output: string, input: string): SummaryDraft | null {
  if (!validateSummary(output, input)) return null;
  const draft = JSON.parse(output) as SummaryDraft;
  draft.timeline.sort((a, b) => Date.parse(a.date!) - Date.parse(b.date!));
  return draft;
}
export function fitSummarySources(sources: SummarySource[], limit: number): SummarySource[] {
  const fitted = sources.map(s => ({ ...s }));
  while (JSON.stringify(fitted).length > limit && fitted.length > 1) fitted.pop();
  while (fitted.length && JSON.stringify(fitted).length > limit && fitted[0].content.length) fitted[0].content = fitted[0].content.slice(0, Math.floor(fitted[0].content.length * 0.9));
  return fitted;
}
