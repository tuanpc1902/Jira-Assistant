import { isGroundedInSources } from './aiGrounding.ts';
export type HandoverSource = { id: string; text: string };
export type HandoverItem = { text: string; kind: 'fact' | 'suggestion' | 'unknown'; sources: string[] };
export type HandoverDraft = { sections: { title: string; items: HandoverItem[] }[] };
export function parseHandoverDraft(text: string, sources: HandoverSource[]): HandoverDraft | undefined {
  try {
    if (text.length > 40000 || !sources.length || sources.some(source => !source || typeof source.id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(source.id) || typeof source.text !== 'string' || !source.text.trim())) return;
    const value = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    const ids = new Set(sources.map(source => source.id));
    if (ids.size !== sources.length || !value || !Array.isArray(value.sections) || !value.sections.length || value.sections.length > 12) return;
    for (const section of value.sections) {
      if (!section || typeof section.title !== 'string' || !section.title.trim() || section.title.length > 200 || !Array.isArray(section.items) || section.items.length > 100) return;
      for (const item of section.items) {
        if (!item || typeof item.text !== 'string' || !item.text.trim() || item.text.length > 4000 || !['fact', 'suggestion', 'unknown'].includes(item.kind) || !Array.isArray(item.sources) || item.sources.length > sources.length || item.sources.some((id: unknown) => typeof id !== 'string' || !ids.has(id)) || (item.kind === 'fact' && !item.sources.length) || (item.kind === 'fact' && !isGroundedInSources(item.text, sources.filter(source => item.sources.includes(source.id)).map(source => source.text)))) return;
      }
    }
    return value as HandoverDraft;
  } catch { return; }
}
export function exportHandoverMarkdown(draft: HandoverDraft): string {
  const escape = (text: string) => text.replace(/[\\`*_{}\[\]<>#!|]/g, '\\$&').replace(/\r?\n/g, ' ');
  return draft.sections.map(section => `## ${escape(section.title)}\n\n${section.items.map(item => `- (${item.kind}) ${escape(item.text)}${item.sources.map(id => ` [${escape(id)}]`).join('')}`).join('\n')}`).join('\n\n');
}
