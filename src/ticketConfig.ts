import { scopeFromSummary, type ConfigKind, type ConfigValueType } from './configSuggestion.ts';

export type ConfigTicket = { key: string; title: string; description?: string; labels?: string[] };

const implementationDetail = /\b(?:via|using|by (?:calling|updating|changing|refactoring|adding)|to (?:improve|reduce|prevent|avoid|ensure|support|allow))\s+|\s+(?:[-–—]|[;|])\s*|\s*\([^)]*(?:implementation|backend|migration|refactor|deploy|rollout|qa|qat|uat|staging|v\d+)\b/i;
const setting = /\b(?:limit|threshold|timeout|duration|interval|ttl|url|endpoint|format|rate|size|count|retry|quota|seconds?|minutes?)\b|(?:giới hạn|ngưỡng|thời gian|định dạng|số lần|hạn mức)/i;

function nameFromTitle(title: string, kind: ConfigKind | '') {
  if (!kind) return '';
  const marker = kind === 'flag' ? /^(?:feature[ -]flag|feature[ -]toggle|cờ tính năng)\s*[:–-]\s*/i :
    /^(?:config(?:uration)?(?:[ -]key)?|setting|cấu hình)\s*[:–-]\s*/i;
  const command = kind === 'flag' ? /^(?:add|implement|introduce|enable|roll out|thêm|bổ sung|triển khai)\s+/i :
    /^(?:add|introduce|configure|set|change|adjust|update|make|thêm|bổ sung|cấu hình|đặt|đổi)\s+/i;
  const unmarked = title.replace(marker, '');
  const head = unmarked.split(implementationDetail, 1)[0].trim();
  const commanded = command.test(head);
  let name = head.replace(command, '').replace(/[.!]+$/, '').trim();
  if (kind === 'flag') {
    if (unmarked === title && !commanded) return '';
    name = name.replace(/^(?:the )?(?:feature[ -]flag|feature[ -]toggle|cờ tính năng)\s+(?:(?:for|to|cho)\s+)?/i, '');
    const behavior = name.match(/^(.+?)\s+(?:to|for|cho)\s+(.+)$/i);
    if (behavior) name = `${behavior[2]} ${behavior[1]}`;
    name = name.replace(/\bv\d+\b$/i, '').trim();
  } else {
    name = name.replace(/^(?:config(?:uration)?(?:[ -]key)?|setting|cấu hình)\s+(?:for|cho)\s+/i, '')
      .replace(/\s+(?:to|from|thành|từ)\s+(?=[+-]?\d|https?:\/\/|true\b|false\b|null\b).*$/i, '')
      .replace(/\s+(?:config(?:uration)?(?:[ -]key)?|configurable|setting|cấu hình)$/i, '').trim();
    if (unmarked === title && !setting.test(name)) return '';
  }
  name = name.replace(/^(?:a|an|the)\s+/i, '');
  // If the capability cannot be isolated, ask for a name instead of truncating prose into a key.
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length > 8 || name.length > 64 || /[?()[\]:/,]|\b(?:and|or|then|because|which|when|ticket|feature|stuff|misc|và|hoặc|khi)\b/i.test(name) ||
      /^(?:feature|flag|config|change|fix|update|setting|new|cấu hình|tính năng)?$/i.test(name)) return '';
  return name;
}

export function inferTicketConfig(ticket: ConfigTicket, requestedType: ConfigKind | '' = '') {
  const lines = (ticket.description ?? '').split(/\r?\n/);
  const field = (pattern: RegExp) => lines.flatMap((line) => {
    const match = line.trim().replace(/^[-*]\s+/, '').match(pattern);
    return match?.[1]?.trim() ? [match[1].trim()] : [];
  });
  const key = [...new Set(field(/^(?:key|config key|flag key|mã cấu hình)\s*:\s*`?([a-z0-9.-]+)`?$/i))];
  const flag = key.length === 1 ? key[0].match(/^ff\.([a-z0-9-]+)\.([a-z0-9-]+)\.enabled$/i) : null;
  const config = key.length === 1 ? key[0].match(/^config\.([a-z0-9-]+)\.([a-z0-9-]+)$/i) : null;
  const types = field(/^(?:type|kind|loại)\s*:\s*(.+)$/i);
  const declaredTypes = new Set(types.flatMap((entry) => {
    if (/^(?:flag|feature[ -]flag|cờ tính năng)$/i.test(entry)) return ['flag' as const];
    if (/^(?:config|config[ -]key|configuration|cấu hình)$/i.test(entry)) return ['config' as const];
    return [];
  }));
  const keyType: ConfigKind | '' = flag ? 'flag' : config ? 'config' : '';
  const declaredType = [...declaredTypes][0] ?? '';
  const conflictingType = !!keyType && !!declaredType && keyType !== declaredType;
  const title = ticket.title.replace(/^\s*(?:\[[^\]]+\]\s*)+/, '').trim();
  const signals = [title.split(implementationDetail, 1)[0], ...types, ...(ticket.labels ?? [])].join(' ');
  const needsFlag = /\b(?:feature[ -]flag|feature[ -]toggle|rollout|ff)\b|cờ tính năng/i.test(signals);
  const needsConfig = /\b(?:config(?:uration)?(?:[ -]key)?|configurable|threshold|timeout)\b|cấu hình/i.test(signals);
  const introducesFeature = /^(?:add|implement|introduce|enable|roll out|thêm|bổ sung|triển khai)\s+/i.test(title);
  const defaults = [...new Set(field(/^(?:(?:config|default) value|value|default|giá trị(?: mặc định)?)\s*(?::|=|\bis\b)\s*(.+)$/i))];
  const type: ConfigKind | '' = key.length > 1 || declaredTypes.size > 1 || conflictingType ? '' : keyType || declaredType || (
      needsFlag && needsConfig ? '' : needsConfig || defaults.length ? 'config' : needsFlag || introducesFeature ? 'flag' : ''
    );
  const value = defaults.length === 1 ? defaults[0] : '';
  const valueType: ConfigValueType = /^null$/i.test(value) ? 'null' :
    /^(true|false)$/i.test(value) ? 'boolean' :
    /^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value) ? 'number' : 'string';
  let configValue = value;
  if (valueType === 'string' && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
    configValue = value.slice(1, -1);
  }

  const scopes = field(/^(?:scope|business scope|phạm vi(?: nghiệp vụ)?)\s*:\s*([\p{L}\d -]+)$/iu);
  const scope = (flag ?? config)?.[1] || (scopes.length === 1 ? scopes[0] : scopeFromSummary(ticket.title));
  const behavior = title.replace(/^(?:(?:feature flag|config(?:uration)?(?: key)?)\s*[:–-]\s*)?/i, '')
    .replace(/^(?:add|implement|introduce|enable|configure|set|thêm|bổ sung|cấu hình)\s+/i, '');
  const namingType = requestedType || type;
  const declaredNames = [...new Set(field(namingType === 'flag'
    ? /^(?:feature name|flag name|feature|tên tính năng)\s*:\s*`?([^`]+)`?$/i
    : /^(?:config name|setting name|setting|tên cấu hình|tên cài đặt)\s*:\s*`?([^`]+)`?$/i))];
  const matchingKey = namingType === 'flag' ? flag : config;
  const name = matchingKey?.[2] || (!key.length && namingType ?
    (declaredNames.length === 1 ? declaredNames[0] : declaredNames.length === 0 ? nameFromTitle(title, namingType) : '') : '');
  return { type, scope, name, value: configValue, valueType, description: behavior };
}
