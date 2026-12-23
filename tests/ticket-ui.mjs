// Optional browser checks for the ticket modal and app-level failures. Every API request is mocked.
// Run `npx playwright-core install chromium` once and start Vite on port 4318, or set UI_TEST_URL.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CAPACITY_BROWSER_PATH || chromium.executablePath(),
  headless: true,
});
const user = { id: 'u1', name: 'Tester', site: 'example.atlassian.net', scope: 'test', method: 'token' };
const text = (value) => ({ type: 'text', text: value });
const paragraph = (value) => ({ type: 'paragraph', content: [text(value)] });
const ticketIssue = (key) => ({
  key, title: `[Shop] Checkout fails with coupon ${key}`, project: 'TEST', status: 'In progress',
  category: 'indeterminate', kind: 'Bug', priority: 'High', updated: '2026-12-20',
});
const plainDescription = { type: 'doc', version: 1, content: [paragraph('Steps to reproduce the problem.')] };
const richDescription = {
  type: 'doc', version: 1, content: [
    { type: 'taskList', content: [
      { type: 'taskItem', attrs: { state: 'DONE' }, content: [text('Coupon is applied')] },
      { type: 'taskItem', attrs: { state: 'TODO' }, content: [text('Gift card is applied')] },
    ] },
    { type: 'expand', attrs: { title: 'Server details' }, content: [paragraph('Hidden log line')] },
    { type: 'paragraph', content: [{ type: 'status', attrs: { text: 'READY FOR QA' } }, { type: 'emoji', attrs: { shortName: ':tada:', text: '🎉' } }] },
  ],
};

async function open({ language = 'en', theme = 'light', viewport = { width: 1366, height: 900 }, description = plainDescription, storage = {}, api = () => undefined } = {}) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, { 'ja-language': language, 'ja-theme': theme, ...storage });
  const calls = [];
  await context.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname.split('/api/')[1];
    const body = route.request().postDataJSON() ?? {};
    calls.push({ path, body });
    const custom = await api(path, body, calls);
    if (custom === 'abort') return route.abort();
    if (custom) return route.fulfill(custom);
    const issue = ticketIssue(body.key ?? 'TEST-1');
    if (path === 'session') return route.fulfill({ json: user });
    if (path === 'week') return route.fulfill({ json: [] });
    if (path === 'issues') return route.fulfill({ json: { items: [ticketIssue('TEST-1'), ticketIssue('TEST-2')], more: false } });
    if (path === 'detail') return route.fulfill({ json: { ...issue, assignee: 'Andrew', reporter: 'Paul', labels: [], components: [], created: '2026-12-01', description } });
    if (path === 'ticket' && body.action === 'options') return route.fulfill({ json: {
      fields: [
        { id: 'summary', name: 'Summary', kind: 'string', required: true },
        { id: 'description', name: 'Description', kind: 'json', required: false },
      ],
      values: { summary: issue.title, description: JSON.stringify(description) },
      moves: [], comments: [], totalComments: 0, unavailable: [],
    } });
    return route.fulfill({ json: {} });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(process.env.UI_TEST_URL || 'http://127.0.0.1:4318');
  return { context, page, calls, errors };
}
const reportLog = (start, seconds, key = 'TEST-1') => ({ id: `${key}-${start}`, key, title: `Ticket ${key}`, start, seconds, note: 'Work', synced: true });
const reminderStorage = {
  'ja-worklog-reminders-v1': JSON.stringify({ enabled: true, time: '00:00' }),
  'ja-report-workday-targets': JSON.stringify({ weeklyHours: 40, dailyHours: { 0: 8, 1: 8, 2: 8, 3: 8, 4: 8, 5: 8, 6: 8 } }),
};
const goTo = (page, name) => page.locator('#dashboard-navigation button, #dashboard-navigation a').filter({ hasText: name }).first().click();
async function openTicket(page, index = 0) {
  if (!(await page.locator('.issue-detail-link').count())) await goTo(page, /^(Issues|Công việc)$/);
  await page.locator('.issue-detail-link').nth(index).click();
  await page.locator('.ticket-comment-form textarea').waitFor();
}

const checks = {
  async 'an unsent comment survives closing the ticket and logging time, and stays on its own ticket'() {
    const { context, page, errors } = await open();
    await openTicket(page);
    const comment = page.locator('.ticket-comment-form textarea').first();
    await comment.fill('Half-written answer for the reporter');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await openTicket(page);
    assert.equal(await comment.inputValue(), 'Half-written answer for the reporter');
    await page.getByRole('dialog').getByRole('button', { name: 'Log work' }).click();
    await page.locator('.ticket-comment-form').waitFor({ state: 'detached' });
    await page.keyboard.press('Escape');
    await openTicket(page, 1);
    assert.equal(await comment.inputValue(), '', 'another ticket starts empty');
    await page.keyboard.press('Escape');
    await openTicket(page);
    assert.equal(await comment.inputValue(), 'Half-written answer for the reporter');
    await page.getByRole('dialog').getByRole('button', { name: 'Post comment' }).click();
    await page.waitForFunction(() => document.querySelector('.ticket-comment-form textarea')?.value === '');
    await page.keyboard.press('Escape');
    await openTicket(page);
    assert.equal(await comment.inputValue(), '', 'a posted comment is not offered again');
    assert.deepEqual(errors, []);
    await context.close();
  },
  async 'a saved change is not reported as failed when only the refresh fails'() {
    let written = false;
    const { context, page, calls } = await open({ api: (path, body) => {
      if (path === 'ticket' && body.action === 'comment') { written = true; return { json: {} }; }
      if (written && path === 'detail') return { status: 502, json: { error: 'Jira unavailable' } };
    } });
    await openTicket(page);
    await page.locator('.ticket-comment-form textarea').first().fill('Done');
    await page.getByRole('dialog').getByRole('button', { name: 'Post comment' }).click();
    await page.locator('.toast').first().waitFor();
    await page.waitForTimeout(400);
    assert.equal(calls.filter(({ path, body }) => path === 'ticket' && body.action === 'comment').length, 1);
    assert.equal(await page.locator('.toast--error, .toast-queued').count(), 0, 'no failure message for a saved comment');
    assert.match(await page.locator('.ticket-refresh-failed').innerText(), /saved/i);
    written = false;
    await page.locator('.ticket-refresh-failed button').click();
    await page.locator('.ticket-refresh-failed').waitFor({ state: 'detached' });
    await context.close();
  },
  async 'selecting description text does not open the editor, a plain click does'() {
    const { context, page } = await open();
    await openTicket(page);
    const content = page.locator('.ticket-inline-description .jira-content p');
    const box = await content.boundingBox();
    await page.mouse.move(box.x + 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    assert.equal(await page.locator('.ticket-inline-description textarea').count(), 0);
    assert.ok((await page.evaluate(() => String(getSelection()))).length > 3);
    await page.mouse.click(box.x + 300, box.y + box.height / 2);
    await page.mouse.click(box.x + 20, box.y + box.height / 2);
    await page.locator('.ticket-inline-description textarea').waitFor();
    await context.close();
  },
  async 'checklists, expand titles, status and emoji are readable in a description'() {
    for (const [language, theme, viewport] of [['en', 'light', { width: 1366, height: 900 }], ['vi', 'dark', { width: 430, height: 900 }]]) {
      const { context, page } = await open({ language, theme, viewport, description: richDescription });
      await openTicket(page);
      const content = page.locator('.ticket-inline-description .jira-content');
      assert.equal(await content.locator('input[type=checkbox]').count(), 2);
      assert.equal(await content.locator('input[type=checkbox]:checked').count(), 1);
      for (const part of ['Server details', 'READY FOR QA', '🎉']) assert.ok((await content.innerText()).includes(part), part);
      await content.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `.local/shots/ticket-rich-${language}.png` });
      await context.close();
    }
  },
  async 'the ticket modal suggests one branch name and one commit message'() {
    const { context, page } = await open();
    await openTicket(page);
    const branch = await page.locator('.ticket-git dd').first().innerText();
    assert.equal(await page.getByRole('button', { name: 'Branch name' }).getAttribute('title'), branch.trim());
    const commit = await page.locator('.ticket-git dd').last().innerText();
    assert.equal(await page.getByRole('button', { name: 'Commit message' }).getAttribute('title'), commit.trim());
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Coding prompt' }).click();
    await page.locator('.ticket-copy-button[data-copy-state="copied"]').waitFor();
    const prompt = await page.evaluate(() => navigator.clipboard.readText());
    assert.ok(prompt.includes('Steps to reproduce the problem.') && prompt.includes(branch.trim()));
    await context.close();
  },
  async 'a screen that fails to load keeps the app usable'() {
    for (const [language, theme, width] of [['en', 'light', 1366], ['vi', 'dark', 430]]) {
      const { context, page } = await open({ language, theme, viewport: { width: 1366, height: 900 } });
      await context.route('**/src/Report.tsx*', (route) => route.abort());
      await goTo(page, /^(Reports?|Báo cáo)$/);
      await page.locator('.app-error').waitFor();
      await page.setViewportSize({ width, height: 900 });
      await page.screenshot({ path: `.local/shots/app-error-${language}.png` });
      await page.setViewportSize({ width: 1366, height: 900 });
      await goTo(page, /^(Issues|Công việc)$/);
      await page.locator('.issue-detail-link').first().waitFor();
      assert.equal(await page.locator('.app-error').count(), 0, 'the error stays on its own screen');
      await context.close();
    }
  },
  async 'assistant tools are grouped by the job they help with'() {
    for (const [language, theme, width, groups] of [
      ['en', 'light', 1366, { Technical: 2, Ticket: 6, Communication: 2 }],
      ['vi', 'dark', 430, { 'Kỹ thuật': 2, Ticket: 6, 'Trao đổi': 2 }],
    ]) {
      const { context, page, errors } = await open({ language, theme });
      await goTo(page, /^(AI Assistant|Trợ lý AI)$/);
      await page.locator('.assistant-menu').waitFor();
      await page.setViewportSize({ width, height: 900 });
      for (const [name, count] of Object.entries(groups))
        assert.equal(await page.getByRole('group', { name, exact: true }).getByRole('button').count(), count, name);
      const pressed = page.locator('.assistant-menu button[aria-pressed=true]');
      assert.equal(await pressed.innerText(), 'Flag / Config', 'the first tool is unchanged');
      const last = page.locator('.assistant-menu button').last();
      await last.focus();
      await page.keyboard.press('Enter');
      assert.equal(await pressed.count(), 1);
      assert.equal(await last.getAttribute('aria-pressed'), 'true');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: `.local/shots/assistant-menu-${language}.png` });
      assert.deepEqual(errors, []);
      await context.close();
    }
  },
  async 'a ticket summary is sent only after approval and shows its sources'() {
    const created = '2026-12-20T10:00:00.000+0000';
    const comments = [
      { id: '11', author: 'Paul', created, body: { type: 'doc', version: 1, content: [paragraph('Coupon SAVE10 is rejected at checkout.')] } },
      { id: '12', author: 'Paul', created, body: { type: 'doc', version: 1, content: [{ type: 'mediaSingle', content: [{ type: 'media', attrs: { id: 'a', type: 'file' } }] }] } },
    ];
    const summary = {
      currentState: [{ text: 'Coupon SAVE10 is rejected.', sources: ['comment-11'] }],
      timeline: [{ text: 'The rejection was reported.', sources: ['comment-11'], date: created }],
      decisions: [], blockers: [], nextActions: [], unknowns: ['Affected browsers'],
    };
    const { context, page, calls, errors } = await open({ api: (path, body) => {
      if (path === 'ticket' && body.action === 'comments') return { json: { comments, total: 2, startAt: 0 } };
      if (path === 'ai-provider/status') return { json: [{ id: 'gemini', configured: true, model: 'gemini-2.5-flash' }] };
      if (path === 'ai-provider/text-workspace') return { json: { text: JSON.stringify(summary) } };
    } });
    await goTo(page, /^AI Assistant$/);
    await page.getByRole('button', { name: 'Summary and timeline', exact: true }).click();
    await page.getByRole('textbox', { name: 'Ticket', exact: true }).fill('test-1');
    await page.getByRole('button', { name: 'Load selected ticket and recent comments' }).click();
    await page.getByRole('group', { name: /comment-11/ }).waitFor();
    await page.getByRole('button', { name: 'Preview request' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('combobox').selectOption('gemini');
    await dialog.getByRole('button', { name: 'Preview request' }).click();
    const sent = () => calls.filter(({ path }) => path === 'ai-provider/text-workspace');
    assert.equal(sent().length, 0, 'nothing is sent before approval');
    await dialog.getByRole('button', { name: 'Allow sending' }).click();
    await dialog.waitFor({ state: 'detached' });
    assert.equal(sent().length, 1);
    assert.equal(sent()[0].body.task, 'summary');
    const result = page.locator('.assistant-result:visible');
    assert.equal(await result.locator('textarea').first().inputValue(), 'Coupon SAVE10 is rejected.');
    await page.screenshot({ path: '.local/shots/assistant-summary.png', fullPage: true });
    assert.deepEqual(errors, []);
    await context.close();
  },
  async 'test cases are drafted from requirements and show uncovered criteria'() {
    const draft = {
      cases: [{ id: 'TC1', source: 'AC1', priority: 'P1', preconditions: 'Cart has one item', steps: 'Apply SAVE10', expected: 'Total drops by 10%', category: 'happy' }],
      assumptions: [], questions: ['Can coupons be combined?'],
    };
    const { context, page, calls, errors } = await open({ language: 'vi', theme: 'dark', api: (path) => {
      if (path === 'ai-provider/status') return { json: [{ id: 'gemini', configured: true, model: 'gemini-2.5-flash' }] };
      if (path === 'ai-provider/text-workspace') return { json: { text: JSON.stringify(draft) } };
    } });
    await goTo(page, /^Trợ lý AI$/);
    await page.setViewportSize({ width: 430, height: 900 });
    await page.getByRole('group', { name: 'Ticket', exact: true }).getByRole('button', { name: /Test case/i }).click();
    await page.locator('.ai-workspace-form:visible textarea').first().fill('AC1 Coupon lowers the total\nAC2 Expired coupon is rejected');
    await page.getByRole('button', { name: 'Xem trước và tạo' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('combobox').selectOption('gemini');
    await dialog.locator('.assistant-ai-dialog > button').click();
    const sent = () => calls.filter(({ path }) => path === 'ai-provider/text-workspace');
    assert.equal(sent().length, 0, 'nothing is sent before approval');
    await dialog.locator('.ai-provider-confirm .button-primary').click();
    await dialog.waitFor({ state: 'detached' });
    assert.equal(sent()[0].body.task, 'tests');
    const result = page.locator('.assistant-result:visible');
    assert.match(await result.innerText(), /: AC2/, 'AC2 has no test case yet');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: '.local/shots/assistant-tests.png', fullPage: true });
    assert.deepEqual(errors, []);
    await context.close();
  },
  async 'a report period that fails to load never shows or exports another period'() {
    let failing = false;
    const { context, page, errors } = await open({ api: (path, body) => {
      if (path !== 'report') return;
      return failing ? { status: 502, json: { error: 'Jira unavailable' } } : { json: { logs: [reportLog(body.start + 9 * 3600_000, 2 * 3600)], issues: [] } };
    } });
    await goTo(page, /^Reports$/);
    const metrics = page.locator('.report-metrics');
    await metrics.getByText('2h', { exact: true }).waitFor();
    failing = true;
    await page.getByLabel('From').fill('2026-01-05');
    await page.getByText('Jira unavailable').waitFor();
    assert.equal(await metrics.isVisible(), false, 'numbers of the earlier period are hidden');
    assert.ok(await page.getByRole('button', { name: 'Export CSV' }).isDisabled());
    await page.getByRole('tab', { name: 'Review' }).click();
    assert.ok(await page.locator('.timesheet-review button').first().isDisabled(), 'the timesheet for approval is not exported');
    await page.getByRole('tab').first().click();
    failing = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await metrics.getByText('2h', { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  },
  async 'a report that never loaded is not shown as zero hours'() {
    const { context, page } = await open({ storage: reminderStorage, api: (path) => path === 'report' ? { status: 502, json: { error: 'Jira unavailable' } } : undefined });
    await goTo(page, /^Reports$/);
    await page.getByText('Jira unavailable').waitFor();
    assert.equal(await page.locator('.report-metrics').count(), 0);
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => localStorage.getItem('ja-worklog-reminders-sent-v1')), null, 'no reminder is based on unknown hours');
    await context.close();
  },
  async 'a ticket filter does not make a full day look short'() {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const morning = new Date(`${today}T08:00:00`).getTime();
    const { context, page } = await open({
      storage: { ...reminderStorage, 'ja-report-filter': JSON.stringify({ start: today, end: today, issue: 'TEST-2', sprint: '' }) },
      api: (path) => path === 'report' ? { json: { logs: [reportLog(morning, 7 * 3600), reportLog(morning + 7 * 3600_000, 3600, 'TEST-2')], issues: [] } } : undefined,
    });
    await goTo(page, /^Reports$/);
    await page.locator('.report-metrics').getByText('1h', { exact: true }).waitFor();
    await page.getByRole('tab', { name: 'Review' }).click();
    assert.equal(await page.locator('.report-review-group').filter({ hasText: /goal|target/i }).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('ja-worklog-reminders-sent-v1')), null, 'no reminder after a full day');
    await context.close();
  },
  async 'every sidebar item can be reached in a short window and at high zoom'() {
    for (const [height, zoom] of [[600, 100], [768, 150]]) {
      const { context, page } = await open({ viewport: { width: 1366, height }, storage: { 'ja-ui-preferences-v1': JSON.stringify({ version: 1, zoom }) } });
      const items = page.locator('#dashboard-navigation button');
      await items.first().waitFor();
      const settings = items.filter({ hasText: 'Settings' });
      await settings.click();
      await page.waitForFunction(() => document.querySelector('#dashboard-navigation .active')?.textContent.includes('Settings'));
      const note = await page.locator('.dashboard-sidebar-note').boundingBox();
      const last = await settings.boundingBox();
      assert.ok(last.y + last.height <= note.y + 1, 'the status line does not cover the last item');
      await page.screenshot({ path: `.local/shots/sidebar-${zoom}.png` });
      await context.close();
    }
  },
  async 'damaged CSV data does not stop the app from opening'() {
    const { context, page, errors } = await open({
      storage: { 'ja-csv-active': 'yes', 'ja-csv-issues-v1': '{broken' },
      api: (path) => path === 'session' ? { json: null } : undefined,
    });
    await page.locator('#dashboard-navigation').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  },
  async 'a stopped local server is explained in the chosen language'() {
    let down = false;
    const { context, page } = await open({ language: 'vi', api: () => down ? 'abort' : undefined });
    await page.locator('#dashboard-navigation').waitFor();
    await page.waitForTimeout(500);
    down = true;
    await page.getByRole('button', { name: 'Đồng bộ Jira' }).click();
    const warning = page.locator('.dashboard-main > .warning').first();
    await warning.waitFor();
    assert.doesNotMatch(await warning.innerText(), /Failed to fetch/);
    await context.close();
  },
  async 'an ended Jira session offers a page reload instead of a retry that cannot work'() {
    let ended = false;
    const { context, page } = await open({ api: (path) => ended && path !== 'session'
      ? { status: 409, json: { error: 'errors:changedSession' } } : undefined });
    await page.locator('#dashboard-navigation').waitFor();
    await page.waitForTimeout(500);
    ended = true;
    await page.getByRole('button', { name: /sync/i }).first().click();
    const reload = page.locator('.dashboard-main > .warning').first().getByRole('button', { name: 'Reload page' });
    await reload.waitFor();
    ended = false;
    await Promise.all([page.waitForEvent('load'), reload.click()]);
    await page.locator('#dashboard-navigation').waitFor();
    await context.close();
  },
  async 'quick log turns typed lines into drafts and sends nothing to Jira'() {
    for (const [language, theme, width] of [['en', 'light', 1366], ['vi', 'dark', 390]]) {
      const { context, page, calls, errors } = await open({ language, theme, viewport: { width, height: 900 } });
      await page.getByRole('button', { name: /^(Quick log|Ghi nhanh)$/ }).click();
      const dialog = page.getByRole('dialog');
      const save = dialog.locator('footer .button-primary');
      await page.keyboard.type('TEST-1 1h30 fix the coupon\nTEST-2');
      assert.ok(await save.isDisabled(), 'a line without a duration blocks saving');
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      await page.getByRole('button', { name: /^(Quick log|Ghi nhanh)$/ }).click();
      await page.keyboard.type(' 45m');
      await page.locator('.quick-log-day li').nth(1).waitFor();
      assert.match(await page.locator('.quick-log-day').innerText(), /08:00 - 09:30[\s\S]*09:30 - 10:15/, 'entries follow each other from the start of the day');
      assert.ok(await page.evaluate(() => { const box = document.querySelector('dialog[open]'); return box.scrollWidth <= box.clientWidth; }));
      await page.screenshot({ path: `.local/shots/quick-log-${language}.png` });
      await page.keyboard.press('Control+Enter');
      await dialog.waitFor({ state: 'detached' });
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ja-v1-example.atlassian.net-u1')).logs);
      assert.deepEqual(saved.map(({ key, seconds, note, synced }) => [key, seconds, note, synced]), [['TEST-1', 5400, 'fix the coupon', false], ['TEST-2', 2700, '', false]]);
      assert.equal(calls.filter(({ path }) => path === 'worklog').length, 0);
      assert.deepEqual(errors, []);
      await context.close();
    }
  },
  async 'the command palette opens, filters and runs from the keyboard'() {
    const { context, page, errors } = await open({ language: 'vi' });
    await page.locator('.issue-detail-link, .task').first().waitFor();
    const palette = page.locator('.command-palette');
    await page.keyboard.press('Control+k');
    await palette.waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('role')), 'combobox');
    await page.screenshot({ path: '.local/shots/palette-vi.png' });
    await page.keyboard.type('bang gio');
    assert.equal(await palette.locator('[aria-selected=true]').innerText(), 'Bảng giờ', 'found without accents');
    await page.keyboard.press('Enter');
    await palette.waitFor({ state: 'detached' });
    assert.equal(await page.locator('#dashboard-navigation .active').innerText(), 'Bảng giờ');
    await page.keyboard.press('Control+k');
    await page.keyboard.type('test-1');
    assert.match(await palette.locator('[aria-selected=true]').innerText(), /Mở TEST-1/);
    await page.screenshot({ path: '.local/shots/palette-ticket.png' });
    const marked = await palette.locator('input').getAttribute('aria-activedescendant');
    await page.keyboard.press('ArrowDown');
    assert.notEqual(await palette.locator('input').getAttribute('aria-activedescendant'), marked);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await page.locator('.ticket-comment-form textarea').waitFor();
    await page.keyboard.press('Control+k');
    assert.equal(await palette.count(), 0, 'it never covers another dialog');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await page.keyboard.type('TEST-2 30m họp');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.quick-log textarea').inputValue(), 'TEST-2 30m họp');
    assert.deepEqual(errors, []);
    await context.close();
  },
  async 'the reply inbox reads comments on request and hides what is handled'() {
    const created = new Date(Date.now() - 3 * 3600_000).toISOString();
    const mention = (id, name) => ({ type: 'mention', attrs: { id, text: `@${name}` } });
    const body = (...content) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content }] });
    const comments = {
      'TEST-1': [{ id: '31', author: 'Paul', authorId: 'u2', created, body: body(mention('u1', 'Tester'), text(' is the coupon fixed?')) }],
      'TEST-2': [{ id: '32', author: 'Tester', authorId: 'u1', created, body: body(mention('u2', 'Paul'), text(' which format do you need?')) }],
    };
    for (const [language, theme, width] of [['en', 'light', 1366], ['vi', 'dark', 390]]) {
      const { context, page, calls, errors } = await open({ language, theme, viewport: { width, height: 900 }, api: (path, request) =>
        path === 'ticket' && request.action === 'comments' ? { json: { comments: comments[request.key], total: 1 } } : undefined });
      await goTo(page, /^(Awaiting reply|Chờ phản hồi)$/);
      const load = page.getByRole('button', { name: /^(Load comments|Tải bình luận)$/ });
      await load.waitFor();
      assert.equal(calls.filter(({ path }) => path === 'ticket').length, 0, 'nothing is read before it is asked for');
      await load.click();
      const mine = page.getByRole('region', { name: /^(Waiting for you|Đang chờ bạn)/ });
      await mine.getByText('is the coupon fixed?').waitFor();
      await page.getByRole('region', { name: /^(You are waiting for|Bạn đang chờ)/ }).getByText('which format do you need?').waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: `.local/shots/inbox-${language}.png`, fullPage: true });
      await mine.getByRole('button', { name: /TEST-1$/ }).last().click();
      assert.equal(await mine.getByText('is the coupon fixed?').count(), 0);
      await page.reload();
      await goTo(page, /^(Awaiting reply|Chờ phản hồi)$/);
      await load.click();
      await page.getByText('which format do you need?').waitFor();
      assert.equal(await mine.getByText('is the coupon fixed?').count(), 0, 'handled survives a reload');
      assert.deepEqual(errors, []);
      await context.close();
    }
  },
  async 'a reply posted while the inbox is loading is not overwritten by older comments'() {
    const at = (hours) => new Date(Date.now() - hours * 3600_000).toISOString();
    const asked = { id: '31', author: 'Paul', authorId: 'u2', created: at(3), body: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'mention', attrs: { id: 'u1', text: '@Tester' } }, text(' is it fixed?')] }] } };
    const reply = { id: '33', author: 'Tester', authorId: 'u1', created: at(0), body: { type: 'doc', version: 1, content: [paragraph('Yes, it is.')] } };
    let posted = false, release;
    const held = new Promise((done) => { release = done; });
    const { context, page, errors } = await open({ api: async (path, body) => {
      if (path !== 'ticket') return;
      if (body.action === 'comments') { if (body.key === 'TEST-2') await held; return { json: { comments: body.key === 'TEST-1' ? [asked] : [], total: 1 } }; }
      if (body.action === 'options') return { json: { fields: [], values: {}, moves: [], comments: posted ? [reply, asked] : [asked], totalComments: 1, unavailable: [] } };
      posted = true;
      return { json: { ok: true } };
    } });
    await goTo(page, /^Awaiting reply$/);
    await page.getByRole('button', { name: 'Load comments' }).click();
    await openTicket(page);
    await page.locator('.ticket-comment-form textarea').fill('Yes, it is.');
    await page.getByRole('dialog').locator('button[type=submit]').click();
    await page.getByRole('dialog').locator('p', { hasText: 'Yes, it is.' }).waitFor();
    assert.ok(posted);
    await page.keyboard.press('Escape');
    await goTo(page, /^Awaiting reply$/);
    release();
    await page.getByText('Nobody is waiting for your reply.').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  },
  async 'a question about a ticket is confirmed first and answered with its sources'() {
    const created = '2026-12-20T09:15:00.000+0700';
    const comments = [{ id: '11', author: 'Paul', authorId: 'u2', created, body: { type: 'doc', version: 1, content: [paragraph('We changed the coupon limit to 3 because of fraud.')] } }];
    const answer = { sections: [
      { id: 'answer', items: [{ text: 'The coupon limit was changed to 3 because of fraud.', kind: 'fact', sources: ['comment-11'] }] },
      { id: 'gaps', items: [{ text: 'No source states who approved the change.', kind: 'question', sources: [] }] },
    ] };
    const { context, page, calls, errors } = await open({ api: (path, body) => {
      if (path === 'ticket' && body.action === 'comments') return { json: { comments, total: 1 } };
      if (path === 'ai-provider/status') return { json: [{ id: 'gemini', configured: true, model: 'gemini-2.5-flash' }] };
      if (path === 'ai-provider/text-workspace') return { json: { text: JSON.stringify(answer) } };
    } });
    await openTicket(page);
    await page.getByRole('button', { name: 'Ask AI' }).click();
    const question = page.locator('.ticket-workspace:visible textarea').first();
    await question.waitFor();
    await page.locator('.ticket-work-source summary').filter({ hasText: 'comment-11' }).waitFor();
    assert.ok(await question.evaluate((field) => field === document.activeElement), 'the question can be typed at once');
    await question.fill('Why was the coupon limit changed?');
    await page.getByRole('button', { name: 'Preview request' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('combobox').selectOption('gemini');
    await dialog.locator('.assistant-ai-dialog > button').click();
    const sent = () => calls.filter(({ path }) => path === 'ai-provider/text-workspace');
    assert.equal(sent().length, 0, 'nothing is sent before approval');
    await dialog.locator('.ai-provider-confirm .button-primary').click();
    await dialog.waitFor({ state: 'detached' });
    assert.equal(sent()[0].body.task, 'ticket-question');
    assert.doesNotMatch(JSON.stringify(sent()[0].body), /Paul/, 'names of authors are left out unless chosen');
    const result = page.locator('.ticket-answer');
    await result.getByText('The coupon limit was changed to 3 because of fraud.').waitFor();
    await result.locator('summary').click();
    assert.ok(await result.locator('blockquote').isVisible());
    await page.setViewportSize({ width: 430, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await result.screenshot({ path: '.local/shots/ticket-answer.png' });
    assert.deepEqual(errors, []);
    await context.close();
  },
};

const only = process.argv[2];
let failed = 0;
try {
  for (const [name, run] of Object.entries(checks)) {
    if (only && !name.includes(only)) continue;
    try {
      await run();
      console.log(`PASS  ${name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL  ${name}\n      ${String(error.message).split('\n').slice(0, 4).join('\n      ')}`);
    }
  }
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
