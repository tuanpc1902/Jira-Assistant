import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapWithConcurrency } from '../shared/concurrency.ts';
import { loadWorklogRange, Problem, report, type JiraConnection } from '../shared/jira.ts';
import { capacityAction } from '../shared/capacityJira.ts';

const start = Date.UTC(2026, 11, 21);
const end = start + 7 * 86_400_000;
const at = (hours: number) => new Date(start + hours * 3_600_000).toISOString();
const session = (request: JiraConnection['request']) => ({ user: { id: 'me' }, sent: new Map(), request }) as JiraConnection;
const worklog = (id: string, hours: number, author = 'me', seconds = 3600) =>
  ({ id, author: { accountId: author, displayName: author.toUpperCase() }, started: at(hours), timeSpentSeconds: seconds });
const startAt = (path: string) => Number(new URL(path, 'https://jira.test').searchParams.get('startAt'));

test('the pool keeps input order, never exceeds the limit and refills a slot without waiting for a batch', async () => {
  let running = 0, peak = 0;
  const finished: number[] = [];
  const delays = [120, 5, 5, 5, 5, 5];
  const results = await mapWithConcurrency(delays, 2, async (delay, index) => {
    running++;
    peak = Math.max(peak, running);
    await new Promise((resolve) => setTimeout(resolve, delay));
    running--;
    finished.push(index);
    return index * 10;
  });
  assert.deepEqual(results, [0, 10, 20, 30, 40, 50]);
  assert.equal(peak, 2);
  // Fixed batches of two would hold items 2-5 behind the slow first item.
  assert.deepEqual(finished.slice(0, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(await mapWithConcurrency([], 4, async () => 1), []);
});

test('the pool starts no new item after a failure and rejects with the first error', async () => {
  const started: number[] = [];
  await assert.rejects(mapWithConcurrency([1, 2, 3, 4, 5], 2, async (item) => {
    started.push(item);
    if (item === 2) throw new Error('boom');
    await new Promise((resolve) => setTimeout(resolve, 5));
    return item;
  }), /boom/);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(started, [1, 2]);
});

test('worklog pages without a total are followed until an empty page instead of stopping after the first', async () => {
  const s = session(async (path) => {
    if (path === '/search/jql') return { issues: [{ key: 'APP-1', fields: { summary: 'Work' } }] };
    const offset = startAt(path);
    return { worklogs: offset === 0 ? [worklog('1', 1), worklog('2', 2)] : offset === 2 ? [worklog('3', 3)] : [] };
  });
  const result = await loadWorklogRange(s, start, end);
  assert.deepEqual(result.logs.map((row) => row.id), ['1', '2', '3']);
  assert.equal(result.limited, false);
});

test('worklogs keep the search order across issues, only the user and range are kept, and report reads every page', async () => {
  const pages: Record<string, unknown[][]> = {
    'APP-1': [[worklog('a1', 1), worklog('other', 2, 'someone')], [worklog('a2', 3)]],
    'APP-2': [[worklog('b1', 4), worklog('late', 24 * 8)]],
  };
  const s = session(async (path) => {
    if (path === '/search/jql') return { issues: ['APP-1', 'APP-2'].map((key) => ({ key, fields: { summary: key } })) };
    const key = decodeURIComponent(path.split('/')[2]);
    const rows = pages[key];
    return { total: rows.flat().length, worklogs: rows[startAt(path) === 0 ? 0 : 1] || [] };
  });
  const result = await report(s, start, end);
  assert.deepEqual(result.logs.map((row) => [row.key, row.id]), [['APP-1', 'a1'], ['APP-1', 'a2'], ['APP-2', 'b1']]);
  assert.deepEqual(result.issues.map((row) => row.key), ['APP-1', 'APP-2']);
});

test('a worklog response without a list is an error, not an empty day', async () => {
  const s = session(async (path) => path === '/search/jql'
    ? { issues: [{ key: 'APP-1', fields: { summary: 'Work' } }] }
    : { total: 3 });
  await assert.rejects(loadWorklogRange(s, start, end), (error) => error instanceof Problem && error.status === 502);
});

test('plan-versus-actual totals every author across pages and ignores worklogs outside the week', async () => {
  const s = session(async (path) => {
    const key = decodeURIComponent(path.split('/')[2]);
    if (key === 'APP-1') {
      return startAt(path) === 0
        ? { total: 3, worklogs: [worklog('1', 1, 'ann'), worklog('2', 2, 'bob', 1800)] }
        : { total: 3, worklogs: [worklog('3', 3, 'ann', 600)] };
    }
    return { total: 2, worklogs: [worklog('4', 5, 'bob'), worklog('5', -5, 'bob')] };
  });
  const result = await capacityAction(s, { action: 'actual', keys: ['APP-1', 'APP-2'], start, end });
  assert.deepEqual(result.totals, { ann: { 'APP-1': 4200 }, bob: { 'APP-1': 1800, 'APP-2': 3600 } });
  assert.deepEqual(result.names, { ann: 'ANN', bob: 'BOB' });
});
