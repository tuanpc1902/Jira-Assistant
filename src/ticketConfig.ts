import { scopeFromSummary, type ConfigKind, type ConfigValueType } from './configSuggestion.ts';

export type ConfigTicket = { key: string; title: string; description?: string; labels?: string[] };

export function inferTicketConfig(ticket: ConfigTicket) {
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
  const title = ticket.title.replace(/^\s*(?:\[[^\]]+\]\s*)+/, '').trim();
  const signals = [title, ...types, ...(ticket.labels ?? [])].join(' ');
  const needsFlag = /\b(?:feature[ -]flag|feature[ -]toggle|rollout|ff)\b|cờ tính năng/i.test(signals);
  const needsConfig = /\b(?:config(?:uration)?(?:[ -]key)?|configurable|threshold|timeout)\b|cấu hình/i.test(signals);
  const introducesFeature = /^(?:add|implement|introduce|enable|roll out|thêm|bổ sung|triển khai)\s+/i.test(title);
  const defaults = [...new Set(field(/^(?:(?:config|default) value|value|default|giá trị(?: mặc định)?)\s*(?::|=|\bis\b)\s*(.+)$/i))];
  const type: ConfigKind | '' = key.length > 1 || declaredTypes.size > 1 ? '' : flag ? 'flag' : config ? 'config' :
    [...declaredTypes][0] ?? (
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
  const action = behavior.match(/^(.+?)\s+(?:to|for|cho)\s+(.+)$/i);
  const name = (flag ?? config)?.[2] || (action && type === 'flag' ? `${action[2]} ${action[1]}` : behavior);
  return { type, scope, name, value: configValue, valueType, description: behavior };
}
