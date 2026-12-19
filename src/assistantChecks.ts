export function reviewComment(draft: string) {
  // Remove only blank lines around the draft. Preserve Markdown indentation and claims.
  const suggested = draft.replace(/^(?:[ \t]*\r?\n)+|(?:\r?\n[ \t]*)+$/g, '');
  return {
    suggested,
    evidence: /https?:\/\/|\b(?:tests?|tested|testing|verify|verified|verification|evidence)\b|kiểm thử|xác minh|bằng chứng/iu.test(draft),
    nextStep: /\b(?:next(?: steps?)?|follow[ -]up|please|action required|todo|to[ -]do)\b|tiếp theo|cần làm|nhờ|vui lòng/iu.test(draft),
    environment: /\b(?:dev|uat|qa|qat|sit|stg|staging|iw|psg|prod(?:uction)?)\b|môi trường/iu.test(draft),
  };
}
