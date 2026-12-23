/** Suggested git names for a Jira ticket. Pure text: nothing here runs git or calls Jira. */
export type GitTicket = { key: string; title: string; kind?: string };

const keyPattern = /^[A-Z][A-Z0-9_]*-\d+$/;
const slugLimit = 50;
const subjectLimit = 72;
const bugKind = /(?<![\p{L}\p{N}])(?:bug|defect|lỗi)(?![\p{L}\p{N}])/iu;

/** Drops leading `[Tag]` labels and a trailing `- Ref #KEY`, which only waste the length budget. */
export function gitTitle(title: string) {
  const text = title.replace(/\s+/g, " ").trim();
  const core = text
    .replace(/^(?:\[[^\]]*\]\s*)+/, "")
    .replace(/\s*[-–—]?\s*\bRef\s*#[A-Z][A-Z0-9_]*-\d+\s*$/i, "")
    .trim();
  return core || text;
}

export function gitSlug(title: string, limit = slugLimit) {
  const slug = gitTitle(title)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= limit) return slug;
  const cut = slug.slice(0, limit);
  // Prefer ending on a whole word, unless that would leave almost nothing.
  const boundary = cut.lastIndexOf("-");
  return (boundary >= limit / 2 ? cut.slice(0, boundary) : cut).replace(/-+$/, "");
}

export function isBugKind(kind = "") {
  return bugKind.test(kind.normalize("NFC"));
}

export function gitBranchName(ticket: GitTicket) {
  if (!keyPattern.test(ticket.key)) return "";
  const type = isBugKind(ticket.kind) ? "bugfix" : "feature";
  const slug = gitSlug(ticket.title);
  return `${type}/${ticket.key}${slug ? "-" + slug : ""}`;
}

export function gitCheckoutCommand(ticket: GitTicket) {
  const branch = gitBranchName(ticket);
  // Branch names only contain [a-z0-9/_-] and the key, so no shell quoting is needed.
  return branch ? `git checkout -b ${branch}` : "";
}

/** `KEY: summary`, trimmed to a 72-character subject. Jira recognizes the key in commit messages. */
export function gitCommitMessage(ticket: GitTicket) {
  if (!keyPattern.test(ticket.key)) return "";
  const prefix = `${ticket.key}: `;
  const title = gitTitle(ticket.title);
  if (!title) return ticket.key;
  const room = subjectLimit - prefix.length;
  if (title.length <= room) return prefix + title;
  const cut = title.slice(0, room);
  const boundary = cut.lastIndexOf(" ");
  return prefix + (boundary >= room / 2 ? cut.slice(0, boundary) : cut).replace(/[\s\-–—,:;]+$/, "");
}
