import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepCommentDraft, readCommentDraft } from '../src/commentDrafts.ts';

const empty = { body: '', visibilityType: '', visibilityValue: '' } as const;
const lan = { site: 'a.atlassian.net', id: 'lan' };

test('a draft comes back with its visibility, only for the same account, site and ticket', () => {
  const draft = { body: 'Internal answer', visibilityType: 'role', visibilityValue: 'QA' } as const;
  keepCommentDraft(lan, 'APP-1', draft);
  assert.deepEqual(readCommentDraft(lan, 'APP-1'), draft);
  assert.deepEqual(readCommentDraft(lan, 'APP-2'), empty);
  assert.deepEqual(readCommentDraft({ ...lan, id: 'minh' }, 'APP-1'), empty);
  assert.deepEqual(readCommentDraft({ ...lan, site: 'b.atlassian.net' }, 'APP-1'), empty);
});

test('an emptied draft is forgotten together with its visibility', () => {
  keepCommentDraft(lan, 'APP-3', { body: 'x', visibilityType: 'group', visibilityValue: 'dev' });
  keepCommentDraft(lan, 'APP-3', { body: '  ', visibilityType: 'group', visibilityValue: 'dev' });
  assert.deepEqual(readCommentDraft(lan, 'APP-3'), empty);
});
