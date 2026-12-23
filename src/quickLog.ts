import { duration } from './durationText.ts';

// Quick logging: one line of text per piece of work, "ABC-12 1h30 fix the login error".
// Nothing here saves or sends; the dialog shows the result and creates drafts.
export type QuickLogLine = { line: number; key: string; seconds: number; note: string; error?: 'key' | 'duration' | 'note' };
export const quickLogLimit = 30;
const noteLimit = 4000;

const bare = (token = '') => token.replace(/^[[(]+|[\]):,;]+$/g, '');
const separator = /^[-–—|:·]+$/;

function ticketKey(token?: string) {
  const key = bare(token).toUpperCase();
  return /^[A-Z][A-Z0-9_]*-\d+$/.test(key) ? key : '';
}

// The unit is required: the 2 in "ABC-12 2 bugs fixed" is not two hours. "1g30" and "90p" are the
// Vietnamese short forms of 1h30 and 90m. `unsure` marks forms that also have another meaning: 9:30 can be
// a time of day and 1080p a video size, so a duration written with h or m wins over them.
function durationAt(tokens: string[], index: number) {
  const word = (at: number) => bare(tokens[at]).toLowerCase().replace('g', 'h').replace('p', 'm');
  if (/^\d+h$/.test(word(index)) && /^\d{1,2}m$/.test(word(index + 1))) {
    const seconds = duration(word(index) + word(index + 1));
    if (seconds) return { seconds, next: index + 2, unsure: false };
  }
  // "1:1" is a meeting of two people; a clock-style duration has two digits after the colon.
  const typed = bare(tokens[index]).toLowerCase();
  if (/^[\d.,]+g$/.test(typed)) return null; // "5G" is a network
  const seconds = /[hm]|:\d\d/.test(word(index)) ? duration(word(index)) : 0;
  return seconds ? { seconds, next: index + 1, unsure: !/[hgm]/.test(typed) } : null;
}

function readLine(text: string, line: number): QuickLogLine {
  const tokens = text.trim().replace(/^(?:[-*•+]|\d+[.)])\s+(?:\[[ x]\]\s+)?/i, '').split(/\s+/);
  const skip = (index: number) => {
    while (separator.test(tokens[index] ?? '')) index++;
    return index;
  };
  const leading = durationAt(tokens, 0);
  const keyIndex = skip(leading?.next ?? 0);
  const key = ticketKey(tokens[keyIndex]);
  if (!key) return { line, key: '', seconds: 0, note: '', error: 'key' };
  let time = leading;
  let from = keyIndex + 1;
  let to = tokens.length;
  if (!time) {
    time = durationAt(tokens, skip(from));
    if (time && !time.unsure) from = time.next;
  }
  let before: string[] = [];
  if (!time || time.unsure) {
    const ending = [2, 1].map((size) => tokens.length - size).filter((start) => start >= from)
      .map((start) => ({ start, found: durationAt(tokens, start) }))
      .find(({ found }) => found?.next === tokens.length && !(time && found.unsure));
    if (ending) {
      if (leading) before = tokens.slice(0, leading.next);
      time = ending.found;
      to = ending.start;
    } else if (time && !leading) from = time.next;
  }
  if (!time) return { line, key, seconds: 0, note: '', error: 'duration' };
  const note = [...before, ...tokens.slice(from, to)].join(' ').replace(/^[-–—|:·\s]+|[-–—|:·\s]+$/g, '');
  return { line, key, seconds: time.seconds, note, ...note.length > noteLimit && { error: 'note' as const } };
}

export function parseQuickLog(text: string): QuickLogLine[] {
  return text.split(/\r?\n/).flatMap((line, index) => (line.trim() ? [readLine(line, index + 1)] : []));
}

/** Start times for entries added in order: each one takes the first free time that fits it after the one before. */
export function placeWorklogs(seconds: number[], taken: { start: number; seconds: number }[], from: number) {
  const minute = 60_000;
  const busy = taken.map((log) => ({ start: log.start, end: log.start + log.seconds * 1000 })).sort((a, b) => a.start - b.start);
  let cursor = from;
  return seconds.map((length) => {
    for (const slot of busy) {
      if (slot.end <= cursor) continue;
      if (slot.start >= cursor + length * 1000) break;
      cursor = Math.ceil(slot.end / minute) * minute;
    }
    const start = cursor;
    cursor += length * 1000;
    return start;
  });
}

export function alreadyLogged(entry: { key: string; seconds: number; note: string }, logs: { key: string; seconds: number; note: string }[]) {
  const plain = (note: string) => note.trim().toLowerCase();
  return logs.some((log) => log.key === entry.key && log.seconds === entry.seconds && plain(log.note) === plain(entry.note));
}

/** The lines with their start times, as the dialog shows them. `dayEnd` is the midnight no entry may pass. */
export function planQuickLog(text: string, logs: { start: number; seconds: number }[], from: number, dayEnd: number) {
  const lines = parseQuickLog(text);
  const starts = placeWorklogs(lines.map((line) => line.seconds), logs, from);
  return lines.map((line, index) => ({
    ...line,
    start: starts[index],
    error: line.error ?? (starts[index] + line.seconds * 1000 > dayEnd ? 'day' as const : undefined),
  }));
}

export const addQuickLogLine = (text: string, line: string) => (text.trim() ? `${text.trimEnd()}\n` : '') + line;

/** Tickets offered as shortcuts: the ones logged last, then the assigned ones. */
export function quickLogTickets(logs: { key: string; title: string; start: number }[], issues: { key: string; title: string }[], limit = 6) {
  const tickets = new Map<string, { key: string; title: string }>();
  for (const { key, title } of [...[...logs].sort((a, b) => b.start - a.start), ...issues])
    if (key && !tickets.has(key)) tickets.set(key, { key, title });
  return [...tickets.values()].slice(0, limit);
}
