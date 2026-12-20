const placeholder = '[HOST]';

export function redactAiHostnames(text: string): string {
  return text
    // Mask the authority even for a single-label host; strip any URL userinfo.
    .replace(/((?:[a-z][a-z\d+.-]*:)?\/\/)(?:[^\s/?#@]+@)?(?:\[[0-9a-f:.]+\]|[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*)/giu,
      (_, prefix: string) => prefix + placeholder)
    .replace(/(\b(?:host(?:name)?|server)\s*[:=]\s*["'`]?)(?:\[[0-9a-f:.]+\]|[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*)/giu,
      (_, prefix: string) => prefix + placeholder)
    .replace(/(?<![\p{L}\p{N}_.-])(?:[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*\.\p{L}[\p{L}\p{N}_-]*|(?:\d{1,3}\.){3}\d{1,3})(?![\p{L}\p{N}_-])/gu,
      placeholder)
    .replace(/\[[0-9a-f.]*:[0-9a-f:.]+\]|(?<![\p{L}\p{N}_-])localhost(?![\p{L}\p{N}_-])/giu, placeholder);
}
