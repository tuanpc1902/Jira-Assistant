// Specifics a model could invent without noticing: ticket keys, URLs, versions and ISO dates.
const specifics = [/\b[A-Z][A-Z0-9]{1,9}-\d+\b/g, /https?:\/\/[^\s)\]>"'`]+/g, /\bv?\d+\.\d+(?:\.\d+)+\b/g, /\b\d{4}-\d{2}-\d{2}\b/g];

// Standards and encodings that look like ticket keys ("UTF-8", "SHA-256") but are ordinary text.
const notProjects = new Set(['UTF', 'ISO', 'SHA', 'MD', 'HTTP', 'HTTPS', 'AES', 'RSA', 'TLS', 'SSL', 'TCP', 'UDP', 'IPV', 'ES', 'RFC', 'WCAG', 'ECMA', 'CSS', 'HTML', 'USB', 'X']);
const ticketKey = specifics[0];

/** True when every key/URL/version/date in `text` also appears in the cited source text. */
export function isGroundedInSources(text: string, sources: string[]): boolean {
  const haystack = sources.join('\n').toLowerCase();
  return specifics.every(pattern => (text.match(pattern) ?? []).every(token =>
    (pattern === ticketKey && notProjects.has(token.slice(0, token.lastIndexOf('-')))) ||
    haystack.includes(token.replace(/[.,;:]+$/, '').toLowerCase())));
}
