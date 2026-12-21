export function hasUncertainContext(evidence: string, content: string) {
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();
  // Inspect every line the quote overlaps, so a quote cannot omit a negation on a line it starts or ends in.
  const lines: string[] = [];
  for (let at = content.indexOf(evidence); evidence && at !== -1; at = content.indexOf(evidence, at + 1)) {
    const end = content.indexOf('\n', at + evidence.length);
    lines.push(...content.slice(content.lastIndexOf('\n', at - 1) + 1, end === -1 ? undefined : end).split(/\r?\n/));
  }
  const uncertain = /\b(?:not (?:yet )?(?:confirmed|verified|caused|a duplicate|reproduced)|no evidence|unconfirmed|unverified|suspect(?:ed)?|possibly|probably|maybe|might|could be|unclear|not sure|(?:cannot|can't|unable to|could not|couldn't) (?:confirm|verify|reproduce)|ruled out|chua xac nhan|chua ro|chua kiem tra|khong chac|khong the (?:xac nhan|tai hien)|khong phai|nghi ngo|co the)\b/;
  return (lines.length ? lines : [evidence]).some(line => uncertain.test(normalize(line)));
}


/** Finds `excerpt` in `text` ignoring differences in whitespace; returns the exact text as it appears, or undefined. */
export function findExcerpt(text: string, excerpt: string): string | undefined {
  if (!excerpt) return '';
  if (text.includes(excerpt)) return excerpt;
  const pattern = excerpt.trim().split(/\s+/).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  return pattern ? text.match(new RegExp(pattern, 'u'))?.[0] : undefined;
}
