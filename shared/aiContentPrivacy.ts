const placeholder = '[HOST]';
// Bare "name.ext" tokens with these endings are files or code identifiers, not hosts.
// Endings that are also real top-level domains are only skipped for a two-label token ("README.md");
// "db.corp.rs" still looks like a host and is masked.
const domainEndings = new Set(['sh', 'rs', 'py', 'md', 'zip']);
const fileEndings = new Set(['md', 'txt', 'json', 'js', 'jsx', 'mjs', 'cjs', 'ts', 'tsx', 'css', 'scss', 'html', 'htm', 'xml', 'yml', 'yaml',
  'toml', 'ini', 'env', 'log', 'csv', 'tsv', 'sql', 'sh', 'cmd', 'bat', 'ps1', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'cs', 'php', 'c', 'h',
  'cpp', 'lock', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'zip', 'gz', 'patch', 'diff', 'map', 'config', 'properties']);
const ipv6 = '(?:(?:[0-9a-f]{1,4}:){1,7}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,5})?|::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})|(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4})';

export function redactAiHostnames(text: string): string {
  return text
    // Mask the authority even for a single-label host; strip any URL userinfo.
    .replace(/((?:[a-z][a-z\d+.-]*:)?\/\/)(?:[^\s/?#@]+@)?(?:\[[0-9a-f:.]+\]|[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*)/giu,
      (_, prefix: string) => prefix + placeholder)
    // An email address identifies a person as well as a host, so mask all of it.
    .replace(/(?<![\p{L}\p{N}_.%+-])[\p{L}\p{N}_.%+-]+@(?:[\p{L}\p{N}_-]+\.)+\p{L}[\p{L}\p{N}_-]*/gu, '[EMAIL]')
    .replace(/(\b(?:host(?:name)?|server)\s*[:=]\s*["'`]?)(?:\[[0-9a-f:.]+\]|[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*)/giu,
      (_, prefix: string) => prefix + placeholder)
    .replace(/(?<![\p{L}\p{N}_.-])(?:[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*\.\p{L}[\p{L}\p{N}_-]*|(?:\d{1,3}\.){3}\d{1,3})(?![\p{L}\p{N}_-])/gu,
      (match, offset: number, whole: string) => {
        if (/^\d/.test(match)) return placeholder;
        const ending = match.slice(match.lastIndexOf('.') + 1);
        // Skip file names (README.md), camelCase members (item.toString) and calls (a.b.run()).
        const lower = ending.toLowerCase();
        if ((fileEndings.has(lower) && (!domainEndings.has(lower) || match.split('.').length === 2)) ||
          /[a-z][A-Z]/.test(ending) || whole[offset + match.length] === '(') return match;
        return placeholder;
      })
    .replace(new RegExp(`\\[[0-9a-f.]*:[0-9a-f:.]+\\]|(?<![\\p{L}\\p{N}_:.-])${ipv6}(?![\\p{L}\\p{N}_:-])|(?<![\\p{L}\\p{N}_-])localhost(?![\\p{L}\\p{N}_-])`, 'giu'),
      // Code scopes such as Dead::beef are hex-looking but not addresses; real ones have a digit or start with "::".
      (match) => /^[0-9a-f:]+$/i.test(match) && !/\d/.test(match) && !match.startsWith('::') ? match : placeholder);
}
