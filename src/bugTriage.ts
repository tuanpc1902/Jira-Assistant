const rules = [
  { key: 'notBug', name: 'Not a bug', owner: 'QA', signal: /works as designed|confirmed duplicate|duplicate (?:of|ticket:)|confirmed (?:wrong|invalid) test data|(?:qa|tester).*(?:could not|cannot|unable to) reproduce.*(?:build|version|environment|env|staging|qat)|hoat dong dung thiet ke|xac nhan (?:trung ticket|sai du lieu test)/ },
  { key: 'requirementGap', name: 'Requirement gap', owner: 'SA', signal: /(?:fs|spec|requirement).*(?:does not cover|does not specify|did not cover|is ambiguous|ambiguous requirement|changed after (?:dev|implementation))|figma (?:does not show|is missing|omits) (?:the |this )?state|(?:fs|dac ta|yeu cau).*(?:khong (?:mo ta|de cap)|mo ho|doi sau khi dev)|figma thieu trang thai/ },
  { key: 'provider', name: 'Third-party / provider', owner: 'External', signal: /(?:provider|gateway|telegram|external feed).*(?:confirmed (?:an? )?(?:outage|incident|defect)|acknowledged (?:an? )?(?:outage|incident|defect)|status page confirms)|(?:outage|incident) confirmed by (?:the )?(?:provider|gateway)|nha cung cap xac nhan (?:su co|loi)/ },
  { key: 'environment', name: 'Environment / config / deployment', owner: 'Infra', signal: /(?:missing|unset) (?:env(?:ironment)? (?:var(?:iable)?|config)|deployment config)|(?:deployment|release) step (?:was |is )?(?:skipped|missing)|(?:works|fixed) after (?:adding|restoring) (?:the )?(?:environment|deployment) config|thieu (?:bien moi truong|cau hinh moi truong|buoc deploy)/ },
  { key: 'legacy', name: 'Legacy issue', owner: 'Legacy', signal: /(?:reproduced|reproducible|existed|already broken) (?:on |in )?(?:the )?(?:baseline|before (?:this (?:change|work)|the current work))|predates (?:this|the current) (?:change|work)|tai hien (?:tren ban goc|truoc thay doi)|da ton tai truoc (?:thay doi|pham vi)/ },
  { key: 'regression', name: 'Regression', owner: 'DEV', signal: /(?:worked|working|passed) (?:on |in )?(?:the )?(?:previous|last known good|baseline) (?:build|release|version).*(?:fails|broke|broken|stopped working) (?:after|since) (?:our|the|a) (?:change|merge|refactor|update)|ban truoc (?:chay dung|hoat dong).*(?:hong|loi) sau khi (?:merge|doi|sua|refactor)/ },
  { key: 'missed', name: 'Missed requirement', owner: 'DEV', signal: /(?:fs|spec|requirement) (?:requires|states|specifies).*(?:not implemented\b(?!\s+(?:correctly|properly|as\b))|never implemented|was omitted|was not built)|(?:fs|dac ta) (?:yeu cau|mo ta).*(?:chua trien khai|chua lam|bo sot)/ },
  { key: 'wrong', name: 'Wrong implementation', owner: 'DEV', signal: /(?:fs|spec|requirement) (?:requires|states|specifies).*(?:not implemented (?:correctly|properly|as\b)|implemented (?:incorrectly|but)|wrong (?:condition|calculation|mapping)|actual[: ]+.*(?:instead of|but))|(?:fs|dac ta) (?:yeu cau|mo ta).*(?:da lam nhung sai|sai (?:dieu kien|cach tinh|mapping))/ },
  { key: 'design', name: 'UI not matching design', owner: 'DEV', signal: /(?:ui|layout|text|translation|styling|responsive(?:ness)?).*(?:does not match|differs from|mismatch with) (?:the )?(?:figma|design|fs)|(?:giao dien|bo cuc|ban dich).*(?:lech|khong khop) (?:figma|thiet ke|fs)/ },
  { key: 'technical', name: 'Technical defect', owner: 'DEV', signal: /(?:crash|fails|overflow).*(?:caused by|due to) (?:a )?(?:null|race condition|stale cache|time ?zone|memory)|(?:confirmed|traced to) (?:a )?(?:race condition|null dereference|stale cache|time ?zone bug|memory leak)|(?:xac nhan|nguyen nhan la) (?:race condition|null|cache cu|mui gio)/ },
  { key: 'integration', name: 'Integration / data', owner: 'DEV', signal: /(?:confirmed|caused by|traced to) (?:an? )?(?:api contract mismatch|schema mismatch|query bug|stored procedure bug|data migration bug|bad data)|(?:fe|frontend) expects.*(?:be|backend) (?:returns|sends)|(?:api contract|service contract|schema) mismatch|(?:xac nhan|nguyen nhan la) (?:loi query|loi migration|lech contract|loi du lieu)/ },
] as const;
const tentative = /\?|\b(?:maybe|possibly|suspect(?:ed)?|unconfirmed|not (?:yet |a )?confirmed|not a duplicate|no evidence|ruled out|co the|nghi ngo|chua xac nhan|khong phai)\b/;

export const bugCauses = rules.map(({ key, name, owner }) => ({ key, name, owner }));
export type CauseKey = typeof bugCauses[number]['key'];
export type BugTicket = { key: string; title: string; description?: unknown; versions?: string[] };
export type TriageAnswer = 'yes' | 'no' | 'unknown';

function normalized(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
}

type JiraText = { type?: string; text?: string; attrs?: { url?: string }; marks?: { type?: string; attrs?: { href?: string } }[]; content?: unknown[] };

function ticketText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  const node = value as JiraText;
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'blockCard' || node.type === 'inlineCard') return node.attrs?.url ?? '';
  const inline = ['paragraph', 'heading', 'codeBlock'].includes(node.type ?? '');
  return Array.isArray(node.content) ? node.content.map(ticketText).join(inline ? '' : '\n') : '';
}

export function analyzeBug(ticket: BugTicket, extra: string, answers: Partial<Record<CauseKey, TriageAnswer>> = {}) {
  const evidence = [
    ...`${ticket.title}\n${ticketText(ticket.description)}`.split(/\r?\n/).map(line => ({ line, source: 'ticket' as const })),
    ...extra.split(/\r?\n/).map(line => ({ line, source: 'extra' as const })),
  ];
  // Workflow rules are ordered, not scored. A speculative higher-priority match needs confirmation.
  for (const { key, signal } of rules) {
    if (answers[key] === 'no') continue;
    const matches = evidence.filter(({ line }) => signal.test(normalized(line)));
    const found = matches[0];
    if (answers[key] === 'yes') return { kind: 'suggested' as const, key, source: 'confirmed' as const };
    const regression = rules.find(rule => rule.key === 'regression');
    const conflictingTimeline = key === 'legacy' && !!found && answers.regression !== 'no' &&
      evidence.some(({ line }) => regression?.signal.test(normalized(line)));
    if (answers[key] === 'unknown' || conflictingTimeline || matches.some(({ line }) => tentative.test(normalized(line)))) {
      return { kind: 'uncertain' as const, key, evidence: found?.line.trim(), source: found?.source };
    }
    if (found) return { kind: 'suggested' as const, key, evidence: found.line.trim(), source: found.source };
  }
  return { kind: 'uncertain' as const };
}

export function fsRequired(key: CauseKey | undefined) {
  return key === 'missed' || key === 'wrong';
}

export function causeFromJiraOption(name: string) {
  return bugCauses.find(cause => normalized(cause.name) === normalized(name))?.key;
}

export function bugRootCauseField<T extends { id: string; name: string; kind: string }>(issue: { kind: string }, move?: { to: string; fields: T[] }) {
  if (normalized(issue.kind) !== 'bug' || !move || normalized(move.to) !== 'code review') return undefined;
  const matches = move.fields.filter(field => /^customfield_\d+$/.test(field.id) && field.kind === 'option' && normalized(field.name) === 'bug root cause');
  return matches.length === 1 ? matches[0] : undefined;
}

export function fsLink(value: string) {
  if (!/^https?:\/\/[^\s]+$/i.test(value.trim())) return '';
  try {
    const url = new URL(value.trim());
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* Let the field show a validation hint instead. */ }
  return '';
}

export function containsFsLink(value: unknown, expected: string): boolean {
  if (!expected) return false;
  if (typeof value === 'string') {
    return (value.match(/https?:\/\/[^\s<>"']+/gi) ?? []).some(url => fsLink(url) === expected || fsLink(url.replace(/[),.;!?]+$/, '')) === expected);
  }
  if (!value || typeof value !== 'object') return false;
  const node = value as JiraText;
  return fsLink(node.attrs?.url ?? '') === expected ||
    (Array.isArray(node.marks) && node.marks.some(mark => mark.type === 'link' && fsLink(mark.attrs?.href ?? '') === expected)) ||
    containsFsLink(node.text, expected) ||
    (Array.isArray(node.content) && node.content.some(child => containsFsLink(child, expected)));
}
