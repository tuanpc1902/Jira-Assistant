export function reviewComment(draft: string) {
  // Remove only blank lines around the draft. Preserve Markdown indentation and claims.
  const suggested = draft.replace(/^(?:[ \t]*\r?\n)+|(?:\r?\n[ \t]*)+$/g, '');
  return {
    suggested,
    evidence: /https?:\/\/|\b(?:test|verified|verification|evidence)\b|kiểm thử|xác minh|bằng chứng/iu.test(draft),
    nextStep: /\b(?:next step|follow[ -]up|please|action required)\b|tiếp theo|cần làm|nhờ|vui lòng/iu.test(draft),
    environment: /\b(?:dev|uat|qa|staging|prod(?:uction)?)\b|môi trường/iu.test(draft),
  };
}
