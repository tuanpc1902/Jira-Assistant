import assert from 'node:assert/strict';
import test from 'node:test';
import type { Comment } from '../shared/tickets.ts';
import { ticketAction } from '../shared/tickets.ts';
import { Problem } from '../shared/jira.ts';
import { loadReplyInbox, mentionedPeople, openItems, replyInboxItem, readHandled, waitingTime, withHandled, withTicket } from '../src/replyInboxData.ts';

const me = 'u1';
const text = (value: string) => ({ type: 'text', text: value });
const mention = (id: string, name: string) => ({ type: 'mention', attrs: { id, text: `@${name}` } });
const doc = (...content: object[]) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content }] });
let sequence = 0;
// Comments are listed newest first, as Jira returns them. The hour orders them.
const comment = (authorId: string, hour: number, body: object, extra: Partial<Comment> = {}): Comment =>
  ({ id: String(++sequence), author: authorId === me ? 'Me' : authorId === 'u2' ? 'An' : 'Bình', authorId, created: `2026-12-22T${String(hour).padStart(2, '0')}:00:00.000+0700`, body, ...extra });
const ticket = { key: 'ABC-12', title: 'Login fails', status: 'In progress', category: 'indeterminate', assigneeInfo: { id: 'u9', name: 'Someone' } };
const newestFirst = (...comments: Comment[]) => comments.sort((a, b) => b.created.localeCompare(a.created));

test('someone who mentions me waits for me until I comment again', () => {
  const asked = comment('u2', 9, doc(mention(me, 'Me'), text(' can you check the coupon?')));
  const item = replyInboxItem(ticket, newestFirst(asked), me);
  assert.deepEqual(item, {
    key: 'ABC-12', title: 'Login fails', status: 'In progress', side: 'me', reason: 'mention', people: ['An'],
    commentId: asked.id, latestId: asked.id, created: asked.created, excerpt: '@Me can you check the coupon?', restricted: false,
  });
  assert.equal(replyInboxItem(ticket, newestFirst(asked, comment(me, 10, doc(text('Done.')))), me), null);
});

test('a mention stays the reason when others comment after it', () => {
  const asked = comment('u2', 9, doc(mention(me, 'Me'), text(' please confirm')));
  const later = comment('u3', 11, doc(text('+1')));
  const item = replyInboxItem(ticket, newestFirst(comment(me, 8, doc(text('Working on it'))), asked, later), me);
  assert.deepEqual([item?.reason, item?.people, item?.excerpt], ['mention', ['An'], '@Me please confirm']);
  assert.deepEqual([item?.commentId, item?.latestId], [asked.id, later.id], 'the mention is shown, the later comment brings a handled item back');
});

test('a new comment after mine, or on a ticket assigned to me, waits for me', () => {
  const answer = comment('u3', 12, doc(text('The API still returns 500')));
  assert.equal(replyInboxItem(ticket, newestFirst(comment(me, 8, doc(text('Fixed'))), answer), me)?.reason, 'reply');
  assert.equal(replyInboxItem({ ...ticket, assigneeInfo: { id: me, name: 'Me' } }, newestFirst(answer), me)?.reason, 'comment');
  assert.equal(replyInboxItem(ticket, newestFirst(answer), me), null, 'a ticket I only watch');
});

test('a comment addressed to somebody else does not wait for me', () => {
  const toOther = comment('u2', 12, doc(mention('u3', 'Bình'), text(' please deploy')));
  assert.equal(replyInboxItem({ ...ticket, assigneeInfo: { id: me, name: 'Me' } }, newestFirst(comment(me, 8, doc(text('Merged'))), toOther), me), null);
});

test('I wait for the people I mentioned who have not commented since', () => {
  const mine = comment(me, 9, doc(mention('u2', 'An'), text(' and '), mention('u3', 'Bình'), text(' please review')));
  const both = replyInboxItem(ticket, newestFirst(mine), me);
  assert.deepEqual([both?.side, both?.reason, both?.people], ['others', 'asked', ['An', 'Bình']]);
  const one = replyInboxItem(ticket, newestFirst(mine, comment('u2', 10, doc(mention('u3', 'Bình'), text(' over to you')))), me);
  assert.deepEqual([one?.side, one?.people], ['others', ['Bình']]);
  assert.equal(replyInboxItem(ticket, newestFirst(mine, comment('u2', 10, doc(mention('u3', 'Bình'), text(' done'))), comment('u3', 11, doc(mention('u2', 'An'), text(' ok')))), me), null);
});

test('a question of mine without a name still waits, a status update does not', () => {
  const question = replyInboxItem(ticket, newestFirst(comment(me, 9, doc(text('Which environment is this?')))), me);
  assert.deepEqual([question?.side, question?.reason, question?.people], ['others', 'asked', []]);
  assert.equal(replyInboxItem(ticket, newestFirst(comment(me, 9, doc(text('Deployed to QA.')))), me), null);
  assert.equal(replyInboxItem(ticket, newestFirst(comment(me, 9, doc(text('See https://jira.example/x?id=1')))), me), null, 'a link is not a question');
});

test('thanking or informing someone by name is not a request', () => {
  const answered = comment('u2', 8, doc(text('It is deployed.')));
  for (const words of [' thanks!', ' thank you so much', ' cảm ơn bạn nhé', ' ok', ' OK, noted.'])
    assert.equal(replyInboxItem(ticket, newestFirst(answered, comment(me, 9, doc(mention('u2', 'An'), text(words)))), me), null, words);
  assert.equal(replyInboxItem(ticket, newestFirst(answered, comment(me, 9, doc(mention('u2', 'An'), text(' thanks, can you also check QA?')))), me)?.side, 'others');
});

test('an open question stays open when I add another comment after it', () => {
  const asked = comment(me, 9, doc(mention('u2', 'An'), text(' which format?')));
  const added = comment(me, 10, doc(text('See the attachment.')));
  const item = replyInboxItem(ticket, newestFirst(asked, added), me);
  assert.deepEqual([item?.side, item?.people, item?.commentId], ['others', ['An'], asked.id]);
  const answer = comment('u2', 11, doc(mention('u3', 'Bình'), text(' has it')));
  assert.equal(replyInboxItem(ticket, newestFirst(asked, added, answer), me), null);
  assert.equal(replyInboxItem(ticket, newestFirst(comment(me, 7, doc(text('Which build?'))), comment('u2', 8, doc(text('Build 5'))), added), me), null, 'answered before my last comment');
});

test('comments posted by apps are ignored', () => {
  const build = comment('bot', 12, doc(text('Build passed')), { app: true });
  assert.equal(replyInboxItem(ticket, newestFirst(comment(me, 8, doc(text('Fixed'))), build), me), null);
});

test('on a finished ticket only a direct mention still waits for me', () => {
  const done = { ...ticket, category: 'done' };
  const history = [comment(me, 8, doc(text('Is it released?')))];
  assert.equal(replyInboxItem(done, newestFirst(...history), me), null);
  assert.equal(replyInboxItem(done, newestFirst(...history, comment('u2', 9, doc(text('Tested OK')))), me), null);
  assert.equal(replyInboxItem(done, newestFirst(...history, comment('u2', 9, doc(mention(me, 'Me'), text(' one more thing')))), me)?.reason, 'mention');
});

test('mentions are found at any depth and repeated ones count once', () => {
  assert.deepEqual(mentionedPeople({ type: 'doc', content: [{ type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [mention('u2', 'An'), mention('u2', 'An')] }] }] }] }), [{ id: 'u2', name: 'An' }]);
  assert.deepEqual(mentionedPeople('plain text'), []);
});

test('direct mentions come first, then the newest comment', () => {
  const item = (key: string, reason: 'mention' | 'reply', hour: number) => ({ ...replyInboxItem(ticket, [comment('u2', hour, doc(mention(me, 'Me')))], me)!, key, reason });
  const { waitingForMe } = openItems([item('A-1', 'reply', 12), item('A-2', 'mention', 8), item('A-3', 'mention', 9)], {});
  assert.deepEqual(waitingForMe.map((row) => row.key), ['A-3', 'A-2', 'A-1']);
});

test('a handled item stays hidden until someone writes a new comment', () => {
  const first = replyInboxItem(ticket, [comment('u2', 9, doc(mention(me, 'Me'), text(' hello')))], me)!;
  const handled = withHandled({}, first);
  assert.deepEqual(openItems([first], handled), { waitingForMe: [], waitingForOthers: [], handled: [first] });
  const next = replyInboxItem(ticket, [comment('u2', 11, doc(mention(me, 'Me'), text(' hello again')))], me)!;
  assert.equal(openItems([next], handled).waitingForMe.length, 1);
});

test('the handled list survives damaged storage and stays small', () => {
  for (const raw of [null, '', '{broken', '[]', '{"A-1":5}']) assert.deepEqual(readHandled(raw), {});
  let handled = {};
  for (let index = 1; index <= 320; index++) handled = withHandled(handled, { key: `A-${index}`, latestId: String(index) });
  assert.equal(Object.keys(handled).length, 300);
  assert.deepEqual(readHandled(JSON.stringify(handled)), handled);
  assert.equal((handled as Record<string, string>)['A-320'], '320');
  assert.equal((handled as Record<string, string>)['A-20'], undefined, 'the oldest entries go first');
});

test('a ticket that was just answered is judged again without loading the rest', () => {
  const first = replyInboxItem(ticket, [comment('u2', 9, doc(mention(me, 'Me'), text(' hello')))], me)!;
  const other = { ...first, key: 'ABC-13' };
  assert.deepEqual(withTicket([first, other], ticket.key, null), [other]);
  const asked = { ...first, side: 'others' as const };
  assert.deepEqual(withTicket([first, other], ticket.key, asked), [asked, other]);
  assert.deepEqual(withTicket([other], ticket.key, asked), [other, asked]);
});

test('an excerpt from a restricted comment is marked, because AI tools never read it', () => {
  const item = replyInboxItem(ticket, [comment('u2', 9, doc(mention(me, 'Me'), text(' internal')), { visibility: { type: 'role', value: 'QA' } })], me);
  assert.equal(item?.restricted, true);
});

test('waiting time is told in minutes, hours or days', () => {
  const now = Date.parse('2026-12-22T12:00:00Z');
  assert.deepEqual(waitingTime('2026-12-22T11:59:50Z', now), [-1, 'minute'], 'never "in 0 minutes"');
  assert.deepEqual(waitingTime('2026-12-22T11:20:00Z', now), [-40, 'minute']);
  assert.deepEqual(waitingTime('2026-12-22T07:10:00Z', now), [-4, 'hour']);
  assert.deepEqual(waitingTime('2026-12-19T11:00:00Z', now), [-3, 'day']);
});

test('Jira comments keep who wrote them and whether an app did', async () => {
  const request = async () => ({ total: 2, comments: [
    { id: '2', created: 'c2', body: {}, author: { displayName: 'CI', accountId: 'bot', accountType: 'app' } },
    { id: '1', created: 'c1', body: {}, author: { displayName: 'An', accountId: 'u2', accountType: 'atlassian' } },
  ] });
  const page = await ticketAction({ user: { id: me }, sent: new Map(), request }, { key: 'ABC-12', action: 'comments', startAt: 0 }) as { comments: Comment[] };
  assert.deepEqual(page.comments.map(({ authorId, app }) => [authorId, app]), [['bot', true], ['u2', undefined]]);
});

const asking = (key: string) => [comment('u2', 9, doc(mention(me, 'Me'), text(` about ${key}`)))];
const tickets = (count: number) => Array.from({ length: count }, (_, index) => ({ ...ticket, key: `ABC-${index + 1}` }));

test('the inbox reads recent tickets I take part in and reports what it covered', async () => {
  const queries: string[] = [];
  const result = await loadReplyInbox({
    issues: async (jql) => { queries.push(jql); return { items: tickets(45), more: false }; },
    comments: async (key) => asking(key),
  }, me, 14);
  assert.equal(queries.length, 1);
  assert.match(queries[0], /^\(assignee = currentUser\(\) OR reporter = currentUser\(\) OR watcher = currentUser\(\)\) AND updated >= -14d ORDER BY updated DESC$/);
  assert.equal(result.items.length, 40, 'at most 40 tickets are read');
  assert.deepEqual([result.read, result.failed, result.more], [40, [], true]);
});

test('a Jira site without watchers still gets an inbox', async () => {
  const queries: string[] = [];
  const result = await loadReplyInbox({
    issues: async (jql) => {
      queries.push(jql);
      if (jql.includes('watcher')) throw new Problem(400, 'errors:badRequest');
      return { items: tickets(1), more: false };
    },
    comments: async (key) => asking(key),
  }, me, 7);
  assert.equal(result.items.length, 1);
  assert.doesNotMatch(queries[1], /watcher/);
});

test('one ticket that cannot be read is named and does not hide the others', async () => {
  const result = await loadReplyInbox({
    issues: async () => ({ items: tickets(3), more: false }),
    comments: async (key) => { if (key === 'ABC-2') throw new Problem(403, 'errors:scope'); return asking(key); },
  }, me, 14);
  assert.deepEqual([result.items.map((item) => item.key), result.read, result.failed], [['ABC-1', 'ABC-3'], 2, ['ABC-2']]);
});

test('no more requests are sent once Jira limits the rate, and a total failure is an error', async () => {
  let calls = 0;
  const limited = async () => { calls++; throw new Problem(429, 'errors:limit'); };
  await assert.rejects(loadReplyInbox({ issues: async () => ({ items: tickets(20), more: false }), comments: limited }, me, 14), /errors:limit/);
  assert.ok(calls <= 4, `${calls} requests`);
  await assert.rejects(loadReplyInbox({ issues: async () => { throw new Problem(502, 'errors:offline'); }, comments: limited }, me, 14), /errors:offline/);
});
