export const configEnvironments = ['DEV-ENV', 'QAT-ENV', 'STG-ENV', 'IW', 'PSG'] as const;
export type ConfigEnvironment = typeof configEnvironments[number];
export type ConfigKind = 'flag' | 'config';
export type ConfigValueType = 'string' | 'number' | 'boolean' | 'null';
export const defaultProcedure = 'up_dba_insert';

export type ConfigInput = {
  kind: ConfigKind;
  scope: string;
  name: string;
  value: string;
  valueType: ConfigValueType;
  description: string;
  issueKey: string;
  issueSummary: string;
  environments: ConfigEnvironment[];
  procedure: string;
};

export type SqlFile = { path: string; contents: string };
export type ConfigSuggestion = {
  key: string;
  environments: ConfigEnvironment[];
  files: SqlFile[];
  repositoryCommand: string;
};
type SuggestionError = 'missingScope' | 'keyScopeMismatch' | 'invalidName' | 'invalidTicket' | 'missingValue' | 'invalidValue' | 'missingEnvironment' | 'invalidProcedure';

function kebabCase(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function scopeFromSummary(summary: string) {
  const marker = summary.match(/\[([A-Za-z0-9-]+)\]/)?.[1]?.toLowerCase() ?? '';
  return marker === 'psbo' ? 'partner' : marker;
}

export function parseConfigKey(value: string) {
  const flag = /^ff\.([a-z0-9]+(?:-[a-z0-9]+)*)\.([a-z0-9]+(?:-[a-z0-9]+)*)\.enabled$/.exec(value);
  if (flag) return { kind: 'flag' as const, scope: flag[1], name: flag[2] };
  const config = /^config\.([a-z0-9]+(?:-[a-z0-9]+)*)\.([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(value);
  if (config) return { kind: 'config' as const, scope: config[1], name: config[2] };
}

function newKeyName(raw: string, scope: string, kind: ConfigKind) {
  let name = kebabCase(raw);
  const prefixes = scope === 'partner' ? ['partner-', 'psbo-'] : [scope + '-'];
  for (let prefix = prefixes.find((item) => name.startsWith(item)); prefix;
    prefix = prefixes.find((item) => name.startsWith(item))) {
    name = name.slice(prefix.length);
  }
  if (kind === 'flag') name = name.replace(/(?:-(?:enabled|v\d+))+$/, '');
  else name = name.replace(/-(url|endpoint|uri|path|format)-(v\d+)$/, '-$2-$1');
  return name;
}

function sqlString(value: string) {
  return `'${value.replaceAll("'", "''")}'`;
}

function configValue(value: string, type: ConfigValueType) {
  if (type === 'null') return 'NULL';
  if (!value.trim()) return;
  if (type === 'string' && !/[\\\u0000-\u001f\u007f]/.test(value)) return sqlString(value);
  if (type === 'boolean' && /^(true|false)$/i.test(value.trim())) return value.trim().toUpperCase();
  if (type === 'number' && /^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value.trim()) && Number.isFinite(Number(value))) {
    return value.trim();
  }
}

function conciseDescription(text: string) {
  return Array.from(text.replace(/\s+/g, ' ').trim()).slice(0, 100).join('');
}

function buildRepositoryCommand(files: SqlFile[]) {
  const dirs = files.map(({ path }) => path.split('/')[0]);
  const windowsPath = (path: string) => `.\\${path.replaceAll('/', '\\')}`;
  const quoted = (paths: string[]) => paths.map((path) => `'${windowsPath(path)}'`).join(', ');
  return [
    `$targets = @(${quoted(files.map(({ path }) => path))}); foreach ($target in $targets) { if (Test-Path -LiteralPath $target) { throw "File already exists: $target" } }`,
    `New-Item -ItemType Directory -Force -Path ${quoted(dirs)} | Out-Null`,
    ...files.map(({ path, contents }) =>
      `$content = @'\n${contents.trimEnd()}\n'@\nNew-Item -ItemType File -Path '${windowsPath(path)}' -Value $content -ErrorAction Stop | Out-Null`),
  ].join('\n');
}

export function suggestConfig(input: ConfigInput): { suggestion: ConfigSuggestion } | { error: SuggestionError } {
  const rawName = input.name.trim();
  const existing = parseConfigKey(rawName);
  if (/^(?:ff|config)\./i.test(rawName) && existing?.kind !== input.kind) return { error: 'invalidName' };
  const explicitScope = kebabCase(input.scope);
  const normalizedScope = explicitScope === 'psbo' ? 'partner' : explicitScope;
  if (existing && normalizedScope && existing.scope !== normalizedScope) return { error: 'keyScopeMismatch' };
  const scope = normalizedScope || existing?.scope || scopeFromSummary(input.issueSummary);
  if (!scope) return { error: 'missingScope' };
  const issueKey = input.issueKey.trim().toUpperCase();
  if (issueKey && !/^[A-Z][A-Z0-9_]*-\d+$/.test(issueKey)) return { error: 'invalidTicket' };
  const name = existing?.name ?? newKeyName(rawName, scope, input.kind);
  if (!name || name.length > 100 || /\b[A-Z][A-Z0-9_]*-\d+\b/.test(rawName) ||
      (issueKey && `-${name}-`.includes(`-${issueKey.toLowerCase()}-`))) return { error: 'invalidName' };
  if (!existing && (name === scope || /^(?:feature|flag|config|configuration|setting|enabled|fix|update|change|misc|none)$/.test(name))) {
    return { error: 'invalidName' };
  }

  const environments = configEnvironments.filter((env) => input.environments.includes(env));
  if (!environments.length) return { error: 'missingEnvironment' };
  const procedure = input.procedure.trim();
  if (!/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(procedure)) return { error: 'invalidProcedure' };

  const isFlag = input.kind === 'flag';
  const key = isFlag ? `ff.${scope}.${name}.enabled` : `config.${scope}.${name}`;
  const category = isFlag ? 'FEATURE_FLAG' : 'CONFIG';
  const ticketFile = issueKey || 'ISSUE-KEY';
  const description = input.description.trim();
  if (/[\\\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(description)) return { error: 'invalidValue' };

  function contents(value: string, desc: string) {
    const args = [sqlString(category), sqlString(key), value, sqlString(conciseDescription(desc)), sqlString(environments.join(',')), issueKey ? sqlString(issueKey) : 'NULL'];
    return `-- ${ticketFile}\nCALL ${procedure}(\n  ${args.join(',\n  ')}\n);\n`;
  }

  let files: SqlFile[];
  if (isFlag) {
    const behavior = (description || name.replaceAll('-', ' ')).replace(/^(?:enables?|allows?|disables?)\s+/i, '');
    files = [
      { path: `feature-flag-on/${ticketFile}_feature-flag-on.sql`, contents: contents("'ON'", `Enables ${behavior}`) },
      { path: `feature-flag-off/${ticketFile}_feature-flag-off.sql`, contents: contents("'OFF'", `Disables ${behavior}`) },
    ];
  } else {
    if (input.valueType !== 'null' && !input.value.trim()) return { error: 'missingValue' };
    const value = configValue(input.value, input.valueType);
    if (value === undefined) return { error: 'invalidValue' };
    const fileSlug = (description || input.issueSummary || 'config-change')
      .replace(/^\[[^\]]+\]\s*/i, '').replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '').toLowerCase() || 'config_change';
    const fileName = fileSlug.length > 30 ? `${ticketFile}.sql` : `${ticketFile}_${fileSlug}.sql`;
    files = [{ path: `ticket/${fileName}`, contents: contents(value, description || `Configures ${name.replaceAll('-', ' ')}`) }];
  }
  return { suggestion: { key, environments, files, repositoryCommand: buildRepositoryCommand(files) } };
}
