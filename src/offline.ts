import { tr } from './i18n';
import Papa from 'papaparse';
import type { Issue } from './model';

const csvKey = 'ja-csv-issues-v1';
const modeKey = 'ja-csv-active';
export const inCsvMode = () => localStorage.getItem(modeKey) === 'yes';
export function setCsvMode(issues?: Issue[]) {
  if (issues) localStorage.setItem(csvKey, JSON.stringify(issues));
  localStorage.setItem(modeKey, issues ? 'yes' : 'no');
}
export function savedIssues(): Issue[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(csvKey) ?? '[]');
    return Array.isArray(saved) ? saved.filter((issue) => issue && typeof issue.key === 'string' && typeof issue.title === 'string') : [];
  } catch {
    return [];
  }
}
export async function readCsv(file: File) {
  if (file.size > 10 * 1024 * 1024) throw Error(tr('csv:size'));
  const parsed = Papa.parse<string[]>(await file.text(), {
    skipEmptyLines: 'greedy',
    delimitersToGuess: [',', ';', '\t'],
  });
  const headings = parsed.data.shift()?.map((h) => h.toLowerCase().trim()) ?? [];
  const col = (...names: string[]) => headings.findIndex((h) => names.includes(h));
  const key = col('issue key', 'key', 'work item key', 'mã công việc', 'mã ticket', 'mã vấn đề', 'mã');
  const title = col('summary', 'tóm tắt', 'tiêu đề');
  const status = col('status', 'trạng thái');
  const kind = col('issue type', 'work type', 'work item type', 'loại công việc');
  const priority = col('priority', 'độ ưu tiên');
  if (key < 0 || title < 0) throw Error(tr('csv:headers'));
  if (parsed.errors.length) throw Error(tr('csv:invalid'));
  const items = new Map<string, Issue>();
  for (const [i, row] of parsed.data.entries()) {
    const id = row[key]?.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(id) || !row[title]?.trim() || row.length !== headings.length)
      throw Error(tr('csv:row') + ' ' + (i + 1) + '.');
    items.set(id, {
      key: id,
      title: row[title].trim(),
      kind: row[kind]?.trim() || 'Task',
      status: row[status]?.trim() || 'CSV',
      priority: row[priority]?.trim(),
      category: '',
    });
  }
  if (!items.size) throw Error(tr('csv:empty'));
  return Array.from(items.values());
}
