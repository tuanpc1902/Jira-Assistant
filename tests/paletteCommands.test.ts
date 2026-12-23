import assert from 'node:assert/strict';
import test from 'node:test';
import { focusTicket, rankCommands } from '../src/paletteCommands.ts';

const command = (id: string, group: string, label: string, keywords = '') => ({ id, group, label, keywords });
const commands = [
  command('log', 'action', 'Ghi giờ', 'Log time'),
  command('theme', 'action', 'Đổi sang giao diện tối', 'Dark theme'),
  command('sheet', 'screen', 'Bảng giờ', 'Timesheet'),
  command('calendar', 'screen', 'Lịch', 'Calendar'),
  command('ask', 'ai', 'Hỏi đáp về ticket', 'Ticket questions'),
];
const ids = (query: string) => rankCommands(commands, query).map(({ id }) => id);
const tickets = [
  { key: 'SHOP-128', title: 'Checkout fails with a coupon' },
  { key: 'SHOP-131', title: 'Xuất báo cáo tháng' },
];

test('words match without accents, in any order, and in the other language', () => {
  assert.deepEqual(ids('bang gio'), ['sheet']);
  assert.deepEqual(ids('toi doi'), ['theme'], 'đ is typed as d');
  assert.deepEqual(ids('TIMESHEET'), ['sheet']);
  assert.deepEqual(ids('gio xyz'), [], 'every word has to match');
});

test('a label that starts with the query comes before one that only contains it, and labels before keywords', () => {
  const list = [command('a', 'x', 'Mở lịch', ''), command('b', 'x', 'Báo cáo', 'lịch sử'), command('c', 'x', 'Lịch', '')];
  assert.deepEqual(rankCommands(list, 'lich').map(({ id }) => id), ['c', 'a', 'b']);
});

test('commands of one group stay together, the group with the best match first', () => {
  const list = [command('a', 'action', 'Xem ticket'), command('b', 'ai', 'Ticket hỏi đáp'), command('c', 'action', 'Ghi giờ cho ticket')];
  assert.deepEqual(rankCommands(list, 'ticket').map(({ id }) => id), ['b', 'a', 'c']);
});

test('an empty query keeps the given order', () => {
  assert.deepEqual(ids('  '), ['log', 'theme', 'sheet', 'calendar', 'ask']);
});

test('a full key names a ticket even when it is not loaded, and a title has to single one out', () => {
  assert.deepEqual(focusTicket('shop-128', tickets), tickets[0]);
  assert.deepEqual(focusTicket(' abc-9 ', tickets), { key: 'ABC-9', title: '' });
  assert.deepEqual(focusTicket('xuat bao cao', tickets), tickets[1]);
  assert.equal(focusTicket('shop', tickets), null);
  assert.equal(focusTicket('', tickets.slice(0, 1)), null);
});
