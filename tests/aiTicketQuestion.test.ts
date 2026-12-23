import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTicketWorkDraft, ticketWorkInstruction, ticketWorkSections } from '../shared/aiTicketWork.ts';
import { aiTaskIds } from '../shared/aiTaskDefaults.ts';
import { generateAiTextWorkspace, isAiTextTask, workspaceInputValid } from '../shared/aiTextWorkspace.ts';

const task = 'ticket-question';
const input = JSON.stringify({
  objective: 'Has APP-99 been fixed, and who approved release 2.3.1?', audience: 'team', language: 'en',
  sources: [
    { id: 'ticket', content: 'APP-1: Coupon fails\nCurrent status: In progress' },
    { id: 'comment-11', content: 'Paul approved the change for QA.', date: '2026-12-20T10:00:00.000+0000' },
  ],
});
const answer = (items: object[], gaps: object[] = []) => JSON.stringify({ sections: [{ id: 'answer', items }, { id: 'gaps', items: gaps }] });
const fact = { text: 'Paul approved the change for QA on 2026-12-20.', kind: 'fact', sources: ['comment-11'] };

test('a ticket question is an AI task with its own default model and two sections', () => {
  assert.ok(isAiTextTask(task));
  assert.ok(aiTaskIds.includes(task));
  assert.deepEqual(ticketWorkSections[task], ['answer', 'gaps']);
  assert.ok(workspaceInputValid(task, input));
  assert.equal(workspaceInputValid(task, JSON.stringify({ ...JSON.parse(input), objective: ' ' })), false, 'a question is required');
});

test('every part of the answer cites a source, whatever its label', () => {
  assert.ok(parseTicketWorkDraft(task, answer([fact]), input));
  for (const kind of ['proposal', 'question'])
    assert.equal(parseTicketWorkDraft(task, answer([{ text: 'It is probably released.', kind, sources: [] }]), input), null, kind);
});

test('an empty answer with a gap is a valid way to say the sources do not know', () => {
  const draft = parseTicketWorkDraft(task, answer([], [{ text: 'The sources do not mention APP-99 or release 2.3.1.', kind: 'question', sources: [] }]), input);
  assert.equal(draft?.sections[0].items.length, 0);
  assert.equal(draft?.sections[1].items.length, 1, 'a gap may repeat the names used in the question');
});

test('names from the question are not evidence for the answer, and unknown names are refused in both parts', () => {
  assert.equal(parseTicketWorkDraft(task, answer([{ ...fact, text: 'APP-99 was approved.' }]), input), null);
  assert.equal(parseTicketWorkDraft(task, answer([], [{ text: 'APP-77 may be related.', kind: 'question', sources: [] }]), input), null);
});

test('the instruction keeps the answer to the sources and names what is missing', () => {
  const instruction = ticketWorkInstruction(task);
  assert.match(instruction, /"id":"answer"/);
  assert.match(instruction, /"id":"gaps"/);
  assert.match(instruction, /leave answer empty/i);
});

test('the provider receives the question and the masked sources only', async () => {
  const original = globalThis.fetch;
  let sent = '';
  globalThis.fetch = async (_url, init) => {
    sent = String(init?.body);
    return Response.json({ candidates: [{ content: { parts: [{ text: answer([fact]) }] }, finishReason: 'STOP' }] });
  };
  try {
    const withHost = input.replace('Coupon fails', 'Coupon fails on shop.internal.example.com');
    const result = await generateAiTextWorkspace('gemini', 'key-1234567890', 'gemini-2.5-flash', task, withHost);
    assert.ok('text' in result, JSON.stringify(result));
    assert.match(sent, /who approved release/);
    assert.doesNotMatch(sent, /shop\.internal\.example\.com/);
  } finally { globalThis.fetch = original; }
});
