const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Markdown link to a ticket, for pasting into a pull request or chat. Git names live in gitNaming.ts. */
export function ticketMarkdownLink(ticket: { key: string; title: string }, site: string) {
  if (!site) return null;
  const title = oneLine(ticket.title).replace(/[\\[\]]/g, "\\$&");
  return `[${oneLine(`${ticket.key} ${title}`)}](https://${site}/browse/${encodeURIComponent(ticket.key)})`;
}
