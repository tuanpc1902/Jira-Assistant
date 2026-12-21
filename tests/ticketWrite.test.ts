import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveBlocked, movesImmediately, ticketWriteValues } from '../src/ticketWrite.ts';

const field = (id: string, kind: any = 'string') => ({ id, name: id, kind, required: false });
const move = (fields: any[] = [], unsupported: string[] = []) => ({ id: '1', name: 'Done', to: 'Done', fields, unsupported });

test('field edits send only the edited field and convert datetime to ISO', () => {
  const due = field('due', 'datetime');
  assert.deepEqual(ticketWriteValues('fields', { field: due, value: '2026-12-21T09:30' }, undefined, {}), {
    due: new Date('2026-12-21T09:30').toISOString(),
  });
  assert.deepEqual(ticketWriteValues('fields', undefined, undefined, { x: 'ignored' }), {});
});

test('moves send filled transition fields and skip empty ones', () => {
  const m = move([field('a'), field('b')]);
  assert.deepEqual(ticketWriteValues('move', undefined, m, { a: 'x', b: '' }), { a: 'x' });
});

test('comments never send field values', () => {
  assert.deepEqual(ticketWriteValues('comment', undefined, move([field('a')]), { a: 'x' }), {});
});

test('a move is blocked when unknown, unsupported, or waiting for the FS comment', () => {
  assert.equal(moveBlocked({ move: undefined, isSelectedMove: true, needsFsComment: false, fsPosted: false }), true);
  assert.equal(moveBlocked({ move: move([], ['x']), isSelectedMove: true, needsFsComment: false, fsPosted: false }), true);
  assert.equal(moveBlocked({ move: move(), isSelectedMove: true, needsFsComment: true, fsPosted: false }), true);
  assert.equal(moveBlocked({ move: move(), isSelectedMove: true, needsFsComment: true, fsPosted: true }), false);
  assert.equal(moveBlocked({ move: move(), isSelectedMove: false, needsFsComment: true, fsPosted: false }), false);
});

test('only moves without fields or unsupported requirements send immediately', () => {
  assert.equal(movesImmediately(move()), true);
  assert.equal(movesImmediately(move([field('a')])), false);
  assert.equal(movesImmediately(move([], ['x'])), false);
  assert.equal(movesImmediately(undefined), false);
});
