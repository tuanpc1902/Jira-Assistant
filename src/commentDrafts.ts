export type CommentVisibility = '' | 'group' | 'role';
export type CommentDraft = { body: string; visibilityType: CommentVisibility; visibilityValue: string };
type Owner = { site: string; id: string };

// Unsent comments, kept until the page closes. They may hold private text, so they never reach localStorage.
const drafts = new Map<string, CommentDraft>();
const keyOf = (owner: Owner, ticket: string) => JSON.stringify([owner.site, owner.id, ticket]);

export function readCommentDraft(owner: Owner, ticket: string): CommentDraft {
  return drafts.get(keyOf(owner, ticket)) ?? { body: '', visibilityType: '', visibilityValue: '' };
}

export function keepCommentDraft(owner: Owner, ticket: string, draft: CommentDraft) {
  if (draft.body.trim()) drafts.set(keyOf(owner, ticket), draft);
  else drafts.delete(keyOf(owner, ticket));
}
