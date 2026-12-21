/**
 * Plain-text editing for Jira descriptions (Atlassian Document Format).
 * Only documents made of plain paragraphs round-trip without loss; anything richer
 * (marks, lists, code, media...) returns null so the UI never silently flattens formatting.
 */
type Node = { type?: string; text?: string; marks?: unknown[]; content?: unknown[] };

function paragraphText(node: Node): string | null {
  let out = "";
  for (const raw of node.content ?? []) {
    const child = raw as Node;
    if (child.type === "text" && !child.marks?.length && typeof child.text === "string") out += child.text;
    else if (child.type === "hardBreak") out += "\n";
    else return null;
  }
  return out;
}

export function adfToPlainText(doc: unknown): string | null {
  if (doc == null || doc === "") return "";
  if (typeof doc === "string") return doc;
  const root = doc as Node;
  if (root.type !== "doc") return null;
  const paragraphs: string[] = [];
  for (const raw of root.content ?? []) {
    const node = raw as Node;
    if (node.type !== "paragraph") return null;
    const text = paragraphText(node);
    if (text === null) return null;
    if (text.trim()) paragraphs.push(text);
  }
  return paragraphs.join("\n\n");
}

/** Blank line = new paragraph, single newline = hard break. Empty text clears the field. */
export function plainTextToAdf(text: string): string {
  const paragraphs = text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim());
  if (!paragraphs.length) return "";
  return JSON.stringify({
    type: "doc",
    version: 1,
    content: paragraphs.map((block) => ({
      type: "paragraph",
      content: block.split("\n").flatMap((line, index) => [
        ...(index ? [{ type: "hardBreak" }] : []),
        ...(line ? [{ type: "text", text: line }] : []),
      ]),
    })),
  });
}

/** Plain text of a stored field value (JSON string), or null when it needs the rich editor in Jira. */
export function descriptionPlainText(stored: string): string | null {
  if (!stored) return "";
  try {
    return adfToPlainText(JSON.parse(stored));
  } catch {
    return null;
  }
}
