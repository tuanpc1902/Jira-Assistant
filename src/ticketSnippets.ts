// Text a developer pastes elsewhere: a Git branch name, a commit message and a Markdown link.
type Ticket = { key: string; title: string };

const slugLimit = 50;
const bugKind = /bug|defect|lỗi/i;

function slug(title: string) {
  const plain = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (plain.length <= slugLimit) return plain;
  const head = plain.slice(0, slugLimit + 1);
  const cut = head[slugLimit] === "-" ? head.slice(0, slugLimit) : head.slice(0, head.lastIndexOf("-"));
  return (cut || head.slice(0, slugLimit)).replace(/-+$/g, "");
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export function ticketBranchName(ticket: Ticket & { kind?: string }) {
  const name = slug(ticket.title);
  return `${bugKind.test(ticket.kind ?? "") ? "fix" : "feature"}/${ticket.key}${name ? `-${name}` : ""}`;
}

export function ticketCommitMessage(ticket: Ticket) {
  const title = oneLine(ticket.title);
  return title ? `${ticket.key}: ${title}` : ticket.key;
}

export function ticketMarkdownLink(ticket: Ticket, site: string) {
  if (!site) return null;
  const title = oneLine(ticket.title).replace(/[\\[\]]/g, "\\$&");
  return `[${oneLine(`${ticket.key} ${title}`)}](https://${site}/browse/${encodeURIComponent(ticket.key)})`;
}
