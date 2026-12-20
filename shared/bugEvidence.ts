export function hasUncertainContext(evidence: string, content: string) {
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();
  // Inspect the containing line so a quote cannot omit a preceding negation.
  const lines = content.split(/\r?\n/).filter(line => line.includes(evidence));
  const uncertain = /\b(?:not (?:yet )?(?:confirmed|verified|caused|a duplicate|reproduced)|no evidence|unconfirmed|unverified|suspect(?:ed)?|possibly|maybe|ruled out|chua xac nhan|khong phai|nghi ngo|co the)\b/;
  return (lines.length ? lines : [evidence]).some(line => uncertain.test(normalize(line)));
}

