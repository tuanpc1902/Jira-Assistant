import assert from 'node:assert/strict';
import test from 'node:test';
import { addQuickLogLine, alreadyLogged, parseQuickLog, placeWorklogs, planQuickLog, quickLogTickets } from '../src/quickLog.ts';

const read = (text: string) => parseQuickLog(text)[0];
const at = (time: string) => new Date(`2026-12-22T${time}`).getTime();
const slot = (from: string, to: string) => ({ start: at(from), seconds: (at(to) - at(from)) / 1000 });
const clock = (starts: number[]) => starts.map((start) => new Date(start).toTimeString().slice(0, 8));

test('reads the ticket, the duration and the note of every line and skips empty lines', () => {
  assert.deepEqual(parseQuickLog('ABC-12 1h30 sửa lỗi login\n\n  \nXYZ_2-7 45m review'), [
    { line: 1, key: 'ABC-12', seconds: 5400, note: 'sửa lỗi login' },
    { line: 4, key: 'XYZ_2-7', seconds: 2700, note: 'review' },
  ]);
});

test('accepts the usual ways to write one hour and a half', () => {
  for (const time of ['1h30', '1h30m', '1h 30m', '1:30', '1.5h', '1,5h', '90m', '1g30', '1g 30p', '90p', '(1h30)', '1H30M'])
    assert.deepEqual(read(`ABC-12 ${time} fix login`), { line: 1, key: 'ABC-12', seconds: 5400, note: 'fix login' }, time);
});

test('finds the duration before the ticket, after it, or at the end of the line', () => {
  for (const line of ['1h30 ABC-12 fix login', 'ABC-12: fix login 1h30', 'ABC-12 fix login (1h 30m)', 'abc-12 - 1h30 - fix login', '[ABC-12] | 1h30 | fix login', '- [x] ABC-12 1h30 fix login', '2. ABC-12 1h30: fix login', 'ABC-12\t1h30\tfix login'])
    assert.deepEqual(read(line), { line: 1, key: 'ABC-12', seconds: 5400, note: 'fix login' }, line);
});

test('keeps other times and dashes that belong to the note', () => {
  assert.deepEqual(read('ABC-12 1h fix 2h timeout - add tests'), { line: 1, key: 'ABC-12', seconds: 3600, note: 'fix 2h timeout - add tests' });
  assert.deepEqual(read('ABC-12 1h retry after 2h'), { line: 1, key: 'ABC-12', seconds: 3600, note: 'retry after 2h' });
});

test('a number without a unit is never taken as hours', () => {
  assert.equal(read('ABC-12 2 bugs fixed').error, 'duration');
  assert.equal(read('ABC-12 1h 30 cases passed').note, '30 cases passed');
});

test('a 1:1 meeting is part of the note, not one hour and one minute', () => {
  assert.deepEqual(read('ABC-12 1:1 with the manager 30m'), { line: 1, key: 'ABC-12', seconds: 1800, note: '1:1 with the manager' });
});

test('a clock time or a product name does not replace the duration that was written out', () => {
  assert.deepEqual(read('ABC-12 9:30 standup 15m'), { line: 1, key: 'ABC-12', seconds: 900, note: '9:30 standup' });
  assert.deepEqual(read('9:30 ABC-12 standup 15m'), { line: 1, key: 'ABC-12', seconds: 900, note: '9:30 standup' });
  assert.deepEqual(read('ABC-12 5G modem test 2h'), { line: 1, key: 'ABC-12', seconds: 7200, note: '5G modem test' });
  assert.deepEqual(read('ABC-12 1080p video 30m'), { line: 1, key: 'ABC-12', seconds: 1800, note: '1080p video' });
  assert.equal(read('ABC-12 5G modem test').error, 'duration');
});

test('a note that Jira would refuse for its length is reported on its line', () => {
  assert.equal(read(`ABC-12 1h ${'a'.repeat(4000)}`).error, undefined);
  assert.equal(read(`ABC-12 1h ${'a'.repeat(4001)}`).error, 'note');
});

test('says what is missing instead of guessing', () => {
  assert.equal(read('1h họp nhóm').error, 'key');
  assert.equal(read('họp nhóm 1h').error, 'key');
  assert.equal(read('ABC-12').error, 'duration');
  assert.equal(read('ABC-12 0m').error, 'duration');
  assert.equal(read('ABC-12 25h').error, 'duration');
  assert.deepEqual(read('ABC-12 2h'), { line: 1, key: 'ABC-12', seconds: 7200, note: '' });
});

test('entries of an empty day follow each other from the start of the working day', () => {
  assert.deepEqual(clock(placeWorklogs([5400, 1800, 3600], [], at('08:00'))), ['08:00:00', '09:30:00', '10:00:00']);
});

test('entries go around the time that is already taken and keep the order of the lines', () => {
  const taken = [slot('10:00', '11:00'), slot('08:00', '09:00'), slot('08:30', '08:45')];
  assert.deepEqual(clock(placeWorklogs([3600, 1800, 1800], taken, at('08:00'))), ['09:00:00', '11:00:00', '11:30:00']);
  assert.deepEqual(clock(placeWorklogs([7200, 1800], taken, at('08:00'))), ['11:00:00', '13:00:00'], 'a gap that is too short stays free');
});

test('an entry that ended between two minutes does not push seconds into the next start', () => {
  assert.deepEqual(clock(placeWorklogs([1800], [{ start: at('08:00:20'), seconds: 3600 }], at('08:00'))), ['09:01:00']);
});

test('recognizes a line that is already in the day, so a second paste is noticed', () => {
  const logs = [{ key: 'ABC-12', seconds: 3600, note: 'Fix login ' }];
  assert.equal(alreadyLogged({ key: 'ABC-12', seconds: 3600, note: 'fix login' }, logs), true);
  assert.equal(alreadyLogged({ key: 'ABC-12', seconds: 1800, note: 'fix login' }, logs), false);
  assert.equal(alreadyLogged({ key: 'ABC-13', seconds: 3600, note: 'fix login' }, logs), false);
});

test('every line gets its place in the day and an entry may not run past midnight', () => {
  const rows = planQuickLog('ABC-1 1h\nABC-2\nABC-3 30m\nABC-4 20h', [slot('08:00', '09:00')], at('08:00'), at('00:00') + 86_400_000);
  assert.deepEqual(rows.map(({ key, start, error }) => [key, clock([start])[0], error]), [
    ['ABC-1', '09:00:00', undefined],
    ['ABC-2', '10:00:00', 'duration'],
    ['ABC-3', '10:00:00', undefined],
    ['ABC-4', '10:30:00', 'day'],
  ]);
});

test('a new line is added below the text and never glued to the last one', () => {
  assert.equal(addQuickLogLine('', 'ABC-1 '), 'ABC-1 ');
  assert.equal(addQuickLogLine('ABC-1 1h', 'ABC-2 '), 'ABC-1 1h\nABC-2 ');
  assert.equal(addQuickLogLine('ABC-1 1h\n\n', 'ABC-2 '), 'ABC-1 1h\nABC-2 ');
});

test('suggests the tickets logged last, then the assigned ones, each once', () => {
  const log = (key: string, start: string) => ({ key, title: `Title ${key}`, start: at(start) });
  assert.deepEqual(quickLogTickets(
    [log('ABC-1', '08:00'), log('ABC-2', '10:00'), log('ABC-1', '12:00')],
    [{ key: 'ABC-2', title: 'Title ABC-2' }, { key: 'ABC-3', title: 'Title ABC-3' }, { key: 'ABC-4', title: 'Title ABC-4' }], 3,
  ).map(({ key }) => key), ['ABC-1', 'ABC-2', 'ABC-3']);
});
