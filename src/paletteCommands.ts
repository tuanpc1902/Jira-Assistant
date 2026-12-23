// Filtering for the command palette: Vietnamese is matched without accents, so "bang gio" finds "Bảng giờ".
export type PaletteCommand = { id: string; group: string; label: string; detail?: string; keywords?: string };

const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().trim();

/** 0 is the best match, -1 is none. Every word of the query has to appear somewhere. */
function rank({ label, detail = '', keywords = '' }: Omit<PaletteCommand, 'id' | 'group'>, query: string) {
  const name = fold(label);
  const words = query.split(/\s+/);
  const everything = `${name} ${fold(detail)} ${fold(keywords)}`;
  if (!words.every((word) => everything.includes(word))) return -1;
  if (name.startsWith(query)) return 0;
  if (` ${name}`.includes(` ${query}`)) return 1;
  return words.every((word) => name.includes(word)) ? 2 : 3;
}

/** Keeps the commands that match, best first, with the commands of one group next to each other. */
export function rankCommands<T extends PaletteCommand>(commands: T[], text: string): T[] {
  const query = fold(text);
  if (!query) return commands;
  const found = commands.map((command) => ({ command, rank: rank(command, query) }))
    .filter((row) => row.rank >= 0)
    .sort((a, b) => a.rank - b.rank);
  const groups = [...new Set(found.map((row) => row.command.group))];
  return groups.flatMap((group) => found.filter((row) => row.command.group === group).map((row) => row.command));
}

/** The one ticket the text is about: a full key, or a title that no other ticket matches. */
export function focusTicket(text: string, tickets: { key: string; title: string }[]) {
  const key = text.trim().toUpperCase();
  if (/^[A-Z][A-Z0-9_]*-\d+$/.test(key)) return tickets.find((ticket) => ticket.key === key) ?? { key, title: '' };
  const query = fold(text);
  if (!query) return null;
  const found = tickets.filter((ticket) => rank({ label: ticket.key, detail: ticket.title }, query) >= 0);
  return found.length === 1 ? found[0] : null;
}
