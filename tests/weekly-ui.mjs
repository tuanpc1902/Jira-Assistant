// Start Vite on port 4318 (or set UI_TEST_URL). All API responses and clipboard writes are local fixtures.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const url = process.env.UI_TEST_URL || 'http://127.0.0.1:4318';
const out = '.local/weekly-ui';
await mkdir(out, { recursive: true });
const user = { id: 'u1', name: 'Minh An', site: 'example.atlassian.net', scope: 'weekly', method: 'token' };
const key = 'ja-capacity-v1:example.atlassian.net:u1';
const week = '2026-12-21';
const date = d => '2026-12-' + d;
const person = (id, name, group) => ({ id, name, group, week: [0, 480, 480, 480, 480, 480, 0], exceptions: {} });
const members = [person('u1', 'Minh An', 'Nền tảng'), person('u2', 'Hoàng Quân', 'Nền tảng'), person('u3', 'Bảo Trân', 'Thanh toán')];
members[0].exceptions[date(25)] = { minutes: 240, reason: 'Nghỉ buổi chiều' };
const issue = (n, title, due, remaining, extra = {}) => ({
  key: 'APP-' + n, title, project: 'APP', assignee: { id: user.id, name: user.name },
  status: 'In progress', category: 'indeterminate', parent: '', versions: [],
  due: due ? date(due) : '', start: '', estimate: 480, remaining, updated: week, ...extra,
});
const issues = [
  issue(214, 'Hoàn thiện tìm kiếm theo mã đơn hàng', 23, 300),
  issue(215, 'Xử lý trạng thái giỏ hàng sau thanh toán', 24, 540),
  issue(216, 'Cập nhật tài liệu tích hợp thông báo', 25, 240, { start: date(24), status: 'To Do' }),
  issue(217, 'Rà soát dữ liệu khi đồng bộ thất bại', 22, 60),
  issue(218, 'Bổ sung bộ lọc theo nhóm', null, null, { status: 'To Do' }),
  issue(219, 'Đo thời gian phản hồi của trang tra cứu', 30, 600),
  issue(220, 'Kiểm tra kết nối trên trình duyệt di động', 24, 60),
  issue(221, 'Kiểm tra phân quyền trên màn hình cấu hình', 22, 0, { status: 'Done', category: 'done' }),
  issue(222, 'Sửa lỗi hiển thị trường thông tin khách hàng', 29, 240, { assignee: { id: 'u2', name: members[1].name } }),
  issue(223, 'Làm mới bộ nhớ đệm danh mục sản phẩm', 24, 180, { assignee: null }),
  issue(224, 'Tối ưu truy vấn mã đơn hàng', 30, 720, { assignee: { id: 'u3', name: members[2].name } }),
];
const allocation = (n, d, minutes, member = 'u1', note = '') =>
  ({ issue: 'APP-' + n, id: 'a' + n + '-' + d + '-' + member, member, date: date(d), minutes, note });
const plan = {
  version: 1, revision: 'initial', members, allocations: [
    allocation(221, 21, 480), allocation(217, 22, 180), allocation(214, 22, 360),
    allocation(214, 23, 180, 'u1', 'Xác nhận với đội QA'), allocation(215, 23, 120, 'u1', 'Private note'),
    allocation(215, 24, 300), allocation(220, 24, 60), allocation(222, 23, 540, 'u2'), allocation(224, 24, 240, 'u3'),
  ],
  milestones: [{ id: 'm1', name: 'Bàn giao bản thử nghiệm', date: date(24), kind: 'release' }],
  remote: {}, dirty: ['APP-214', 'APP-215'],
};
const log = (n, d, h, seconds, synced = true) => ({
  key: 'APP-' + n, id: 'l' + n + '-' + d + '-' + h, start: Date.parse(date(d) + 'T' + h + ':00:00+07:00'),
  seconds, note: 'Mock worklog note', title: 'Công việc ' + n, synced,
});
const drafts = [log(214, 23, 13, 3600, false), log(218, 23, 14, 1800, false)];
const actual = [log(221, 21, 10, 25200), log(217, 22, 10, 10800), log(214, 23, 10, 7200), log(228, 23, 12, 900)];
const meta = { source: 'jira-full', query: 'project = APP ORDER BY updated DESC', at: '2026-12-23T01:30:00Z', more: false };
const browser = await chromium.launch({ executablePath: process.env.CAPACITY_BROWSER_PATH || chromium.executablePath(), headless: true });

async function open({ language = 'vi', theme = 'light', width = 1440, preferences = {}, storage = {}, catalog = issues,
  worklogs = () => ({ json: { logs: actual, limited: false } }) } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : 900 }, timezoneId: 'Asia/Bangkok',
    locale: language === 'vi' ? 'vi-VN' : 'en-US', reducedMotion: 'reduce',
  });
  const values = {
    'ja-language': language, 'ja-theme': theme, 'ja-dashboard-page-v2:example.atlassian.net:u1': '9',
    'ja-v1-example.atlassian.net-u1': JSON.stringify({ logs: drafts }),
    'ja-ui-preferences-v1': JSON.stringify({ version: 1, ...preferences }),
    [key]: JSON.stringify(plan), [key + ':selected-week']: week,
    [key + ':catalog']: JSON.stringify(catalog), [key + ':catalog-meta']: JSON.stringify(meta), ...storage,
  };
  await context.addInitScript(entries => {
    if (!sessionStorage.getItem('initialized')) {
      for (const [k, v] of Object.entries(entries)) if (v !== null) localStorage.setItem(k, v);
      sessionStorage.setItem('initialized', '1');
    }
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { window.copied = value; } } });
  }, values);
  const errors = [], calls = [];
  await context.route('**/*', async route => {
    const path = new URL(route.request().url());
    if (path.origin !== new URL(url).origin) return route.abort();
    if (!path.pathname.startsWith('/api/')) return route.continue();
    const api = path.pathname.slice(5);
    const body = route.request().postDataJSON() ?? {};
    calls.push({ api, body });
    if (api === 'week' && body.withCoverage) return route.fulfill(await worklogs(body));
    if (api === 'session') return route.fulfill({ json: user });
    if (api === 'week' || api === 'favourite-filters') return route.fulfill({ json: [] });
    if (api === 'issues') return route.fulfill({ json: { items: [], more: false } });
    if (api === 'detail') return route.fulfill({ json: {
      ...issues.find(item => item.key === body.key), kind: 'Task', priority: 'Medium',
      assignee: user.name, reporter: 'Bảo Trân', labels: [], components: [], created: week, description: null,
    } });
    if (api === 'ticket' && body.action === 'options') return route.fulfill({ json: {
      fields: [], values: {}, moves: [], comments: [], totalComments: 0, unavailable: [],
    } });
    return route.fulfill({ json: {} });
  });
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(30000);
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) errors.push(msg.text()); });
  await page.clock.setFixedTime(new Date('2026-12-23T09:30:00+07:00'));
  await page.goto(url);
  const root = page.locator('.weekly-planning');
  await root.waitFor();
  await page.evaluate(() => document.fonts.ready);
  async function shot(name) {
    await page.screenshot({ path: out + '/' + name + '.png', animations: 'disabled' });
  }
  async function finish() {
    const writes = calls.filter(({ api, body }) => !['session', 'issues', 'week', 'detail', 'favourite-filters'].includes(api)
      && !(api === 'ticket' && body.action === 'options'));
    assert.deepEqual(writes, [], 'no write or AI requests');
    assert.deepEqual(errors, []);
    await context.close();
  }
  return { page, root, shot, finish, calls, getPlan: () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key) };
}
const button = (root, name) => root.getByRole('button', { name, exact: typeof name === 'string' });
const tab = (root, name) => root.getByRole('tab', { name }).click();
const ticket = (root, key) => root.locator('.weekly-entries li').filter({ hasText: key });
const valuesOf = async row => (await row.locator('.weekly-value').allInnerTexts()).map(text => text.split('\n').at(-1));
const dialogOf = page => page.getByRole('dialog');
const checks = {};

checks['daily agenda keeps partial, failed, empty and complete Jira results separate from drafts'] = async () => {
  const delayed = Promise.withResolvers();
  const responses = [delayed.promise, { json: { logs: [], limited: false } },
    { json: { logs: actual, limited: true } }, { json: { logs: actual, limited: false } }];
  const { page, root, shot, calls, getPlan, finish } = await open({ worklogs: () => responses.shift() });
  const table = root.locator('.weekly-day-table');
  assert.equal(await root.locator('.weekly-day').count(), 7);
  assert.match(await root.locator('.weekly-day[aria-pressed=true]').innerText(), /Trống 3h/);
  assert.deepEqual(await valuesOf(ticket(root, 'APP-214')), ['3h', '–', '1h']);
  assert.deepEqual(await valuesOf(ticket(root, 'APP-218')), ['0h', '–', '30m']);
  assert.equal(calls.filter(call => call.body.withCoverage).length, 0);
  await shot('01-day');
  await button(root, 'Tải giờ đã ghi của tôi').click();
  assert.ok(await button(root, 'Đang tải giờ đã ghi…').isDisabled());
  await tab(root, 'Đối chiếu giờ');
  assert.deepEqual(await table.locator('tfoot td').allInnerTexts(), ['36h', '28h', '9h', '1h', '–', '1h 30m', '–']);
  delayed.resolve({ status: 502, json: { error: 'errors:network' } });
  await root.getByRole('alert').waitFor();
  assert.equal(await table.locator('tfoot td').nth(4).innerText(), '–');
  await button(root, 'Thử lại').click();
  await button(root, 'Tải lại giờ đã ghi').waitFor();
  assert.deepEqual(await table.locator('tfoot td').allInnerTexts(), ['36h', '28h', '9h', '1h', '0h', '1h 30m', '36h']);
  await button(root, 'Tải lại giờ đã ghi').click();
  await root.getByText(/Worklog chưa đầy đủ/).filter({ visible: true }).waitFor();
  assert.deepEqual(await table.locator('tfoot td').allInnerTexts(), ['36h', '28h', '9h', '1h', '≥ 12h 15m', '1h 30m', '–']);
  assert.equal(await table.locator('tbody tr').nth(3).locator('td').nth(4).innerText(), '–');
  await shot('02-partial');
  await button(root, 'Tải lại giờ đã ghi').click();
  await table.locator('tfoot').getByText('12h 15m', { exact: true }).waitFor();
  await tab(root, 'Trong ngày');
  assert.deepEqual(await valuesOf(ticket(root, 'APP-214')), ['3h', '2h', '1h']);
  assert.deepEqual(await valuesOf(ticket(root, 'APP-228')), ['0h', '15m', '0h']);
  assert.deepEqual(await valuesOf(ticket(root, 'APP-218')), ['0h', '0h', '30m']);
  assert.ok(calls.filter(({ body }) => body.withCoverage).every(({ body }) =>
    body.scope === user.scope && body.start === Date.parse(week + 'T00:00:00+07:00') && body.end - body.start === 7 * 86400000));
  await root.locator('.weekly-day').nth(4).click();
  assert.match(await root.locator('.weekly-agenda').innerText(), /Nghỉ buổi chiều/);
  await tab(root, 'Đối chiếu giờ');
  await table.locator('tbody button').nth(4).press('Enter');
  await page.locator('.week .day.on').waitFor();
  assert.match(await page.locator('.week .day.on').getAttribute('title'), /25\/12\/2026/);
  assert.deepEqual(await getPlan(), plan);
  await finish();
};

checks['move a block without duplicating it, then fill a gap down to the minute'] = async () => {
  const { page, root, shot, getPlan, finish } = await open();
  const dialog = dialogOf(page);
  await button(root, /Dời ngày APP-215/).click();
  await dialog.waitFor();
  assert.equal(await dialog.locator('select').last().inputValue(), date(24));
  assert.equal(await dialog.locator('select').last().locator('option').count(), 1);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.ok(await button(root, /Dời ngày APP-215/).evaluate(button => button === document.activeElement));
  assert.deepEqual(await getPlan(), plan);
  await button(root, /Dời ngày APP-215/).press('Enter');
  await button(dialog, 'Lưu ngày mới').click();
  await dialog.waitFor({ state: 'detached' });
  const moved = await getPlan();
  assert.equal(moved.allocations.length, plan.allocations.length);
  assert.deepEqual(moved.allocations[4], { ...plan.allocations[4], date: date(24) });
  assert.match(await root.locator('.weekly-day[aria-pressed=true]').innerText(), /Đã kín lịch/);
  await root.locator('.weekly-day').nth(2).click();
  await button(root, /Xếp việc APP-219/).click();
  assert.equal(await dialog.locator('select').last().inputValue(), date(23));
  const duration = dialog.getByRole('textbox');
  await duration.fill('10h');
  assert.ok(await button(dialog, 'Lưu kế hoạch cục bộ').isDisabled());
  await duration.fill('45m');
  await dialog.getByText(/Còn trống 4h 15m/).waitFor();
  await shot('03-quick');
  await button(dialog, 'Lưu kế hoạch cục bộ').click();
  await dialog.waitFor({ state: 'detached' });
  const saved = await getPlan();
  assert.deepEqual(saved.allocations.slice(0, -1), moved.allocations);
  assert.equal(saved.allocations.at(-1).minutes, 45);
  assert.equal(saved.allocations.at(-1).issue, 'APP-219');
  assert.deepEqual(saved.dirty, ['APP-214', 'APP-215', 'APP-219']);
  await page.reload();
  await ticket(root, 'APP-219').waitFor();
  assert.equal((await valuesOf(ticket(root, 'APP-219')))[0], '45m');
  await finish();
};

checks['filter a long queue and retain selections only while their issues remain open'] = async () => {
  const catalog = [...issues, ...Array.from({ length: 115 }, (_, index) => issue(300 + index, 'Tác vụ ' + index, 24, 60))];
  const { page, root, shot, finish } = await open({ catalog, language: 'en', width: 1366 });
  assert.ok((await root.locator('.weekly-day-strip').boundingBox()).y < 380);
  const day = root.getByRole('tab', { name: 'Day plan' });
  await day.press('ArrowRight');
  const queue = root.locator('.weekly-queue');
  const search = queue.getByRole('searchbox');
  assert.ok(await queue.isVisible());
  assert.equal(await queue.locator('li').count(), 10);
  await button(queue, 'Next page').click();
  await queue.getByText('11–20 / 121').waitFor();
  await search.fill('APP-414');
  await queue.getByLabel('Select APP-414').check();
  await search.fill('don hang');
  await queue.getByLabel('Select APP-214').check();
  assert.match(await queue.innerText(), /1 selected outside/);
  await tab(root, 'Day plan');
  await tab(root, /Prepare the week/);
  await button(root, 'Reload plan').click();
  assert.ok(await queue.getByLabel('Select APP-214').isChecked());
  await button(queue, /^Selected 2/).click();
  assert.equal(await queue.locator('li').count(), 2);
  await shot('04-selection');
  await button(queue, /Preview suggestions/).click();
  await dialogOf(page).getByText(/APP-414/).waitFor();
  // A status transition in the ticket dialog patches the catalog and notifies Weekly.
  await page.evaluate(k => {
    const data = JSON.parse(localStorage.getItem(k));
    data.find(item => item.key === 'APP-214').category = 'done';
    localStorage.setItem(k, JSON.stringify(data));
    window.dispatchEvent(new Event('ja-capacity-catalog-changed'));
  }, key + ':catalog');
  await dialogOf(page).getByRole('alert').waitFor();
  assert.ok(await button(dialogOf(page), /Apply to local plan/).isDisabled());
  await page.keyboard.press('Escape');
  assert.equal(await queue.locator('li').count(), 1);
  await page.evaluate(([k, data]) => {
    localStorage.setItem(k, JSON.stringify(data));
    window.dispatchEvent(new Event('ja-capacity-catalog-changed'));
  }, [key + ':catalog', catalog]);
  await button(queue, /^Selected 1/).waitFor();
  assert.ok(await queue.getByLabel('Select APP-414').isChecked());
  await tab(root, /Review/);
  const review = root.locator('.weekly-work');
  await review.getByRole('searchbox').fill('APP-414');
  assert.equal(await review.locator('.weekly-decision-list li').count(), 1);
  await button(review, 'Plan issue APP-414').click();
  await dialogOf(page).waitFor();
  await page.keyboard.press('Escape');
  await finish();
};

checks['preview exposes unfilled work and skipped tickets, rejects stale data and applies exactly once'] = async () => {
  const { page, root, shot, getPlan, finish } = await open();
  await tab(root, /Chuẩn bị tuần/);
  const queue = root.locator('.weekly-queue');
  const dialog = dialogOf(page);
  await button(queue, /Chọn việc thiếu giờ/).click();
  await queue.getByLabel('Chọn APP-218').check();
  await button(queue, /Xem trước gợi ý/).click();
  await dialog.getByText(/APP-217 · Đã quá hạn/).waitFor();
  await dialog.getByText(/APP-218 · Jira chưa có remaining/).waitFor();
  assert.equal(await dialog.locator('.weekly-preview-day').count(), 3);
  assert.deepEqual(await getPlan(), plan);
  await shot('05-preview');
  await button(dialog, 'Hủy').click();
  assert.deepEqual(await getPlan(), plan);
  await button(queue, /Xem trước gợi ý/).click();
  await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), revision: 'peer' })), key);
  await button(dialog, /Áp dụng vào kế hoạch/).click();
  await dialog.getByRole('alert').waitFor();
  assert.equal((await getPlan()).revision, 'peer');
  await page.keyboard.press('Escape');
  await button(root, 'Đọc lại kế hoạch').click();
  await button(queue, /Xem trước gợi ý/).click();
  await button(dialog, /Áp dụng vào kế hoạch/).click();
  await dialog.waitFor({ state: 'detached' });
  const result = await getPlan();
  assert.deepEqual(result.allocations.slice(0, plan.allocations.length), plan.allocations);
  assert.equal(result.allocations.slice(plan.allocations.length).reduce((n, a) => n + a.minutes, 0), 540);
  assert.ok(result.dirty.includes('APP-216'));
  assert.equal(await queue.locator(':checked').count(), 0);
  assert.ok(await button(queue, /Xem trước gợi ý/).isDisabled());
  const undo = button(root, 'Hoàn tác');
  assert.ok(await undo.evaluate(button => button === document.activeElement));
  await shot('05-applied');
  await undo.press('Enter');
  const restored = await getPlan();
  assert.notEqual(restored.revision, result.revision);
  assert.notEqual(restored.revision, 'peer');
  assert.deepEqual({ ...restored, revision: plan.revision }, plan);
  assert.equal(await undo.count(), 0);
  await finish();
};

checks['one-step undo keeps earlier local changes and rejects a concurrent write'] = async () => {
  const { page, root, getPlan, finish } = await open();
  const dialog = dialogOf(page);
  const undo = button(root, 'Hoàn tác');
  const add = async () => {
    await button(root, /Xếp việc APP-219/).click();
    await dialog.getByRole('textbox').fill('15m');
    await button(dialog, 'Lưu kế hoạch cục bộ').click();
    await undo.waitFor();
  };
  await add();
  const first = await getPlan();
  assert.equal(first.allocations.length, plan.allocations.length + 1);
  await add();
  assert.equal((await getPlan()).allocations.length, plan.allocations.length + 2);
  await undo.click();
  assert.deepEqual({ ...await getPlan(), revision: first.revision }, first);
  await add();
  const peer = { ...await getPlan(), revision: 'changed after save' };
  await page.evaluate(([k, value]) => localStorage.setItem(k, JSON.stringify(value)), [key, peer]);
  await undo.click();
  await root.locator('.weekly-notice[role=alert]').waitFor();
  assert.deepEqual(await getPlan(), peer);
  assert.equal(await undo.count(), 0);
  await finish();
};

checks['team load keeps free time and overload separate and never mixes personal worklogs'] = async () => {
  const { page, root, shot, getPlan, finish, calls } = await open({ theme: 'dark' });
  await button(root, 'Tải giờ đã ghi của tôi').click();
  await ticket(root, 'APP-228').waitFor();
  await button(root, 'Theo nhóm').click();
  await root.locator('.weekly-toolbar select').selectOption('Nền tảng');
  const day = root.locator('.weekly-day[aria-pressed=true]');
  assert.match(await day.innerText(), /Trống 3h · Vượt 1h/);
  assert.deepEqual(await valuesOf(ticket(root, 'APP-214')), ['3h']);
  assert.equal(await ticket(root, 'APP-218').count(), 0);
  assert.equal(await ticket(root, 'APP-228').count(), 0);
  assert.match(await root.locator('.weekly-members li').first().innerText(), /Hoàng Quân/);
  assert.equal(await root.getByRole('tab', { name: /Chuẩn bị tuần/ }).count(), 0);
  await shot('06-team');
  await tab(root, 'Đối chiếu giờ');
  assert.equal(await root.locator('thead th').count(), 5);
  await tab(root, /Rà soát/);
  await root.getByLabel('Lọc theo lý do').selectOption('unassigned');
  assert.equal(await root.locator('.weekly-decision-list li').count(), 1);
  await button(root, 'Xếp việc APP-223').click();
  const dialog = dialogOf(page);
  const person = dialog.locator('select').first();
  const target = dialog.locator('select').last();
  assert.equal(await person.locator('option').count(), 2);
  assert.equal(await target.inputValue(), date(23));
  await person.selectOption('u2');
  assert.equal(await target.inputValue(), date(24));
  await page.evaluate(k => {
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), revision: 'other tab' }));
    window.dispatchEvent(new StorageEvent('storage', { key: k }));
  }, key);
  await dialog.getByRole('alert').waitFor();
  assert.ok(await button(dialog, 'Lưu kế hoạch cục bộ').isDisabled());
  await page.keyboard.press('Escape');
  assert.deepEqual(await getPlan(), { ...plan, revision: 'other tab' });
  await page.reload();
  await button(root, 'Theo nhóm').click();
  assert.equal(await root.locator('.weekly-toolbar select').inputValue(), 'Nền tảng');
  assert.equal(calls.filter(call => call.body.withCoverage).length, 1);
  await finish();
};

checks['weekly notes copy exactly the preview, isolate weeks and protect concurrent edits'] = async () => {
  const notesKey = 'ja-weekly-planning-v1:example.atlassian.net:u1:' + week;
  const { page, root, shot, finish } = await open();
  const notes = root.locator('.weekly-notes');
  const goal = notes.getByRole('textbox').first();
  await root.getByRole('tab', { name: 'Trong ngày' }).press('End');
  await goal.fill('Hoàn thiện bản thử nghiệm');
  await notes.getByRole('textbox').last().fill('Chờ phản hồi của QA');
  await button(notes, 'Sao chép tóm tắt').click();
  const copied = await page.evaluate(() => window.copied);
  assert.equal(copied, await notes.locator('pre').textContent());
  assert.match(copied, /APP-214, APP-215/);
  assert.match(copied, /Chờ phản hồi của QA/);
  assert.doesNotMatch(copied, /Private note|Xác nhận với đội QA|Mock worklog note|APP-224/);
  assert.deepEqual(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), notesKey),
    { goal: 'Hoàn thiện bản thử nghiệm', decisions: '', blockers: 'Chờ phản hồi của QA' });
  await shot('07-notes');
  await button(root, 'Tuần tới').click();
  assert.equal(await goal.inputValue(), '');
  assert.match(await notes.locator('pre').innerText(), /28\/12.*03\/01\/2027/);
  await goal.fill('Kế hoạch mới');
  await button(root, 'Tuần này').click();
  assert.equal(await goal.inputValue(), 'Hoàn thiện bản thử nghiệm');
  const peer = { goal: 'Từ cửa sổ khác', decisions: '', blockers: '' };
  await page.evaluate(([k, value]) => localStorage.setItem(k, JSON.stringify(value)), [notesKey, peer]);
  await goal.fill('Bản chưa lưu');
  await notes.getByRole('alert').waitFor();
  assert.match(await notes.locator('pre').innerText(), /Bản chưa lưu/);
  assert.deepEqual(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), notesKey), peer);
  await page.evaluate(k => localStorage.setItem(k, '{invalid'), notesKey);
  await page.reload();
  await tab(root, 'Ghi chú');
  await notes.getByRole('alert').waitFor();
  await goal.fill('Đừng ghi đè');
  assert.equal(await page.evaluate(k => localStorage.getItem(k), notesKey), '{invalid');
  await finish();
};

checks['a late Jira response cannot replace another week and past allocations stay read-only'] = async () => {
  const older = Promise.withResolvers();
  const started = Promise.withResolvers();
  const { page, root, finish, getPlan } = await open({ worklogs: ({ start }) => {
    if (start === Date.parse(week + 'T00:00:00+07:00')) { started.resolve(); return older.promise; }
    return { json: { logs: [], limited: false } };
  } });
  await tab(root, 'Đối chiếu giờ');
  await button(root, 'Tải giờ đã ghi của tôi').click();
  await started.promise;
  await button(root, 'Tuần tới').click();
  await button(root, 'Tải giờ đã ghi của tôi').click();
  const logged = root.locator('.weekly-day-table tfoot td').nth(4);
  await logged.getByText('0h').waitFor();
  const lateResponse = page.waitForResponse(response => response.url().endsWith('/api/week'));
  older.resolve({ json: { logs: actual, limited: false } });
  await (await lateResponse).finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await logged.innerText(), '0h');
  await button(root, 'Tuần này').click();
  assert.equal(await logged.innerText(), '–');
  await button(root, 'Tuần trước').click();
  await root.getByText(/Tuần đã qua/).waitFor();
  await tab(root, /Chuẩn bị tuần/);
  assert.equal(await root.locator('.weekly-queue input[type=checkbox]:enabled').count(), 0);
  assert.equal(await root.locator('.weekly-tickets button[aria-label^="Xếp việc"]:enabled').count(), 0);
  assert.equal(await root.getByRole('button', { name: /Xem trước gợi ý/ }).count(), 0);
  assert.deepEqual(await getPlan(), plan);
  await finish();
};

checks['empty, missing, corrupt, limited and unmatched data keep separate states and recovery paths'] = async () => {
  const { page, root, shot, getPlan, finish } = await open({ storage: { [key]: null, [key + ':catalog']: null } });
  const problem = root.locator('.weekly-problem');
  const update = async (name, value) => page.evaluate(([k, text]) => {
    localStorage.setItem(k, text);
    window.dispatchEvent(new StorageEvent('storage', { key: k }));
  }, [name, value]);
  assert.match(await problem.innerText(), /Chưa có kế hoạch/);
  assert.equal(await button(root, 'Mở Capacity').count(), 1);
  assert.equal(await root.locator('.weekly-day').count(), 0);
  assert.ok(await root.locator('.weekly-notes').isVisible());
  await shot('08-no-plan');
  await update(key, '{invalid');
  await problem.getByText(/Kế hoạch lưu cục bộ không hợp lệ/).waitFor();
  assert.equal(await page.evaluate(k => localStorage.getItem(k), key), '{invalid');
  await update(key, JSON.stringify({ ...plan, members: members.slice(1), allocations: [] }));
  await problem.getByText(/chưa khớp thành viên/).waitFor();
  assert.equal(await root.locator('.weekly-totals').count(), 0);
  await update(key, JSON.stringify(plan));
  await problem.getByText(/Chưa có catalog/).waitFor();
  assert.equal(await root.getByRole('tab').count(), 3);
  assert.deepEqual(await valuesOf(ticket(root, 'APP-214')), ['3h', '–', '1h']);
  await update(key + ':catalog', '{invalid');
  await problem.getByText(/Catalog ticket không hợp lệ/).waitFor();
  assert.equal(await root.getByRole('tab', { name: /Rà soát/ }).count(), 0);
  await update(key + ':catalog', '[]');
  await tab(root, /Chuẩn bị tuần/);
  await root.getByText(/Không có ticket đang mở/).waitFor();
  await update(key + ':catalog-meta', JSON.stringify({ ...meta, more: true }));
  await update(key + ':catalog', JSON.stringify(issues));
  await root.getByText(/Jira chỉ trả một phần/).waitFor();
  await root.locator('.weekly-source summary').press('Enter');
  await root.getByText(/project = APP ORDER BY/).waitFor();
  assert.deepEqual(await getPlan(), plan);
  await finish();
};

checks['keyboard access to issue details and day prep keeps AI manual and sources explicit'] = async () => {
  const { page, root, shot, finish, getPlan } = await open();
  const trigger = ticket(root, 'APP-214').locator('.weekly-issue');
  await trigger.press('Enter');
  await dialogOf(page).waitFor();
  await dialogOf(page).getByText(/APP-214/).first().waitFor();
  await page.keyboard.press('Escape');
  await dialogOf(page).waitFor({ state: 'detached' });
  const brief = root.locator('.weekly-day-ai');
  await brief.locator('summary').press('Enter');
  const backup = brief.getByRole('checkbox').first();
  await backup.check();
  assert.ok(await backup.isChecked());
  await tab(root, /Rà soát/);
  await button(root, 'Rà nguy cơ trễ hạn').click();
  const risks = root.locator('.weekly-risks');
  const draft = risks.locator('.ai-workspace-form button').first();
  assert.ok(await draft.isDisabled());
  await risks.getByRole('checkbox').first().check();
  assert.ok(await draft.isEnabled());
  await shot('09-risks');
  await tab(root, 'Trong ngày');
  assert.ok(await backup.isChecked());
  await root.locator('.weekly-day').nth(3).press('Enter');
  await brief.locator('summary').press('Enter');
  assert.equal(await brief.locator('input:checked').count(), 0);
  assert.deepEqual(await getPlan(), plan);
  await finish();
};

async function verifyLayout(root, view) {
  const overflowing = await root.evaluate(node => {
    const targets = [
      node, node.closest('.dashboard-main'), document.documentElement,
      ...node.querySelectorAll('.workspace-card, .report-tabs, .weekly-day, .weekly-toolbar-row, .weekly-tickets li, .weekly-entries li, .weekly-queue-actions, .weekly-issue, .weekly-notes-grid, dialog, .modalhead, .modal-content, .modal-actions'),
    ];
    return targets.filter(item => item.clientWidth && item.scrollWidth - item.clientWidth > 2)
      .map(item => [item.className || item.tagName, item.clientWidth, item.scrollWidth]);
  });
  assert.deepEqual(overflowing, [], view + ' must contain horizontal scroll inside the comparison table');
}

checks['responsive layouts, long labels, keyboard navigation and horizontal hour totals'] = async () => {
  const cases = [
    { language: 'vi', theme: 'dark', width: 390 },
    { language: 'en', theme: 'light', width: 320 },
    { language: 'vi', theme: 'light', width: 390, zoom: 150 },
    { language: 'en', theme: 'dark', width: 1024, zoom: 150 },
    { language: 'en', theme: 'light', width: 1366, zoom: 125, density: 'compact' },
    { language: 'vi', theme: 'dark', width: 1920, zoom: 75, sidebar: 'icon', contentWidth: 'contained' },
  ];
  for (const { language, theme, width, ...preferences } of cases) {
    const name = [language, theme, width, preferences.zoom ?? 100].join('-');
    const long = 'Nội dung dài để thử xuống dòng ' + 'ABC'.repeat(50);
    const catalog = [...issues, issue(441, long, 25, 90)];
    const large = { ...plan, members: [...members, person('u4', long, long)] };
    const { page, root, shot, finish } = await open({
      language, theme, width, preferences: { ...preferences, reduceMotion: true },
      catalog, storage: { [key]: JSON.stringify(large) },
    });
    const tabs = root.getByRole('tab');
    const queue = root.locator('.weekly-queue');
    const dialog = dialogOf(page);
    await verifyLayout(root, name + ' agenda');
    await shot('10-' + name);
    await tabs.nth(1).press('Enter');
    await queue.getByRole('searchbox').fill('APP-441');
    await queue.getByRole('checkbox').check();
    await verifyLayout(root, name + ' queue');
    await queue.locator('.weekly-tickets li > button').press('Enter');
    await dialog.waitFor();
    await verifyLayout(root, name + ' quick plan');
    if (width < 400) await shot('11-quick-' + name);
    await page.keyboard.press('Escape');
    await queue.locator('.button-primary').press('Enter');
    await dialog.waitFor();
    await verifyLayout(root, name + ' preview');
    await page.keyboard.press('Escape');
    await tabs.nth(2).press('Enter');
    await verifyLayout(root, name + ' review');
    await tabs.nth(3).press('Enter');
    await verifyLayout(root, name + ' hours');
    const scroller = root.locator('.weekly-table-scroll');
    if (width < 400) {
      await scroller.evaluate(el => { el.scrollIntoView({ block: 'start' }); el.scrollLeft = el.scrollWidth; });
      const offsets = await scroller.evaluate(el => {
        const dateCell = el.querySelector('tbody th').getBoundingClientRect();
        const cells = [...el.querySelectorAll('tbody tr:first-child td')].map(cell => cell.getBoundingClientRect());
        return {
          left: el.scrollLeft, pin: dateCell.left - el.getBoundingClientRect().left,
          cut: cells.some(rect => rect.left < dateCell.right - 3 && rect.right > dateCell.right + 3),
        };
      });
      assert.ok(offsets.left > 0 && Math.abs(offsets.pin) <= 3);
      await shot('12-compare-' + name);
      assert.equal(offsets.cut, false, name + ' clipped a metric at the end of the table');
    }
    await tabs.nth(4).press('Enter');
    await root.locator('textarea').first().fill(long);
    await verifyLayout(root, name + ' notes');
    await root.locator('.weekly-scope button').last().press('Enter');
    await root.locator('.weekly-toolbar select').selectOption(long);
    await root.locator('.weekly-day').nth(2).press('Enter');
    await verifyLayout(root, name + ' team');
    await finish();
  }
};

checks['manual planning accounts for work outside the filter and never invents a missing estimate'] = async () => {
  const shared = {
    ...plan, allocations: [...plan.allocations, allocation(214, 23, 90, 'u3'), allocation(215, 24, 120, 'u3')],
  };
  const { page, root, shot, finish, getPlan } = await open({ storage: { [key]: JSON.stringify(shared) } });
  const dialog = dialogOf(page);
  const duration = dialog.getByRole('textbox');
  await tab(root, /Rà soát/);
  await button(root, 'Xếp việc APP-214').click();
  assert.equal(await duration.inputValue(), '30m');
  assert.match(await dialog.innerText(), /Đã xếp ngoài phạm vi này 1h 30m · Còn cần xếp 30m/);
  await duration.fill('1h');
  await dialog.getByText(/nhiều hơn phần còn thiếu/).waitFor();
  await shot('13-shared');
  await page.keyboard.press('Escape');
  for (const id of [215, 218]) {
    await button(root, 'Xếp việc APP-' + id).click();
    assert.equal(await duration.inputValue(), '');
    assert.ok(await button(dialog, 'Lưu kế hoạch cục bộ').isDisabled());
    await duration.fill('1h30');
    assert.ok(await button(dialog, 'Lưu kế hoạch cục bộ').isEnabled());
    await page.keyboard.press('Escape');
  }
  assert.deepEqual(await getPlan(), shared);
  await finish();
};

checks['a bulk preview covers all filtered pages, including shortfalls on later pages'] = async () => {
  const catalog = [...issues, ...Array.from({ length: 300 }, (_, index) => issue(300 + index, 'Đợt kiểm thử ' + index, 25, 60))];
  const { page, root, shot, finish, getPlan } = await open({ catalog, width: 1280 });
  await tab(root, /Chuẩn bị tuần/);
  const queue = root.locator('.weekly-queue');
  await queue.getByRole('searchbox').fill('dot kiem thu');
  await button(queue, /Chọn việc thiếu giờ.*300/).click();
  assert.equal(await queue.getByRole('checkbox', { checked: true }).count(), 10);
  const nextPage = button(queue, 'Trang sau');
  await nextPage.click();
  const preview = button(queue, /Xem trước gợi ý.*300/);
  assert.ok(await preview.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
  }), 'the preview must remain reachable while browsing later pages');
  await preview.click();
  const dialog = dialogOf(page);
  const stats = dialog.locator('.weekly-preview-stats');
  assert.match(await stats.innerText(), /Đã chọn 300/);
  assert.match(await stats.innerText(), /Xếp thêm 9h/);
  assert.match(await stats.innerText(), /Chưa xếp được 291h/);
  await dialog.getByText('1–10 / 291').waitFor();
  await button(dialog, 'Trang sau').click();
  await dialog.getByText('11–20 / 291').waitFor();
  await shot('14-bulk');
  await page.keyboard.press('Escape');
  await button(queue, 'Bỏ chọn').click();
  assert.ok(await button(queue, /Xem trước gợi ý/).isDisabled());
  assert.deepEqual(await getPlan(), plan);
  await finish();
};

try {
  for (const [name, check] of Object.entries(checks)) {
    await check();
    console.log('PASS', name);
  }
  console.log(Object.keys(checks).length, 'Weekly Planning checks passed');
} finally {
  await browser.close();
}
