// Optional browser checks for Calendar: same setup as capacity-ui.mjs (Vite on port 4318, API mocked).
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CAPACITY_BROWSER_PATH || chromium.executablePath(),
  headless: true,
});
const user = { id: 'u1', name: 'Planner', site: 'example.atlassian.net', scope: 'test', method: 'token' };
// Tuesday 22 December 2026, so Monday is over and Wednesday has not come yet.
const now = new Date(2026, 11, 22, 15, 0);
const at = (date, hour, minute = 0) => new Date(2026, 11, date, hour, minute).getTime();
const log = (id, key, title, start, minutes, extra = {}) => ({ id, key, title, start, seconds: minutes * 60, note: '', synced: true, ...extra });
const logs = [
  log('w1', 'OPS-7', 'Daily meeting', at(21, 9), 15),
  log('w2', 'PAY-1', 'Checkout totals', at(21, 9, 15), 165, { note: 'Rounding issue' }),
  log('w3', 'PAY-1', 'Checkout totals', at(22, 8), 60),
  log('w4', 'PAY-2', 'Refund flow', at(22, 8, 30), 60),
  log('w5', 'PAY-2', 'Refund flow', at(22, 13), 60, { synced: false }),
];
const errors = [];
let failing = false;
async function open(size) {
  const context = await browser.newContext({ viewport: size });
  await context.addInitScript(() => localStorage.setItem('ja-language', 'en'));
  await context.clock.setFixedTime(now);
  await context.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/week') && failing) return route.fulfill({ status: 503, json: { error: 'errors:network' } });
    const body = path.endsWith('/session') ? user
      : path.endsWith('/week') ? logs
        : path.endsWith('/issues') ? { items: [] }
          : path.endsWith('/favourite-filters') ? [] : {};
    return route.fulfill({ json: body });
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(6000);
  await page.goto('http://127.0.0.1:4318', { timeout: 20000 });
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  return page;
}
const button = (page, name) => page.locator('.calendar').getByRole('button', { name, exact: true });

async function desktop() {
  const page = await open({ width: 1024, height: 800 });
  await button(page, 'Week').click();
  await page.locator('.cal-event').first().waitFor();
  assert.equal(await page.locator('.cal-event').count(), 5);
  // A 15-minute entry does not push the entry that starts right after it into half a column.
  const column = (await page.locator('.cal-day').first().boundingBox()).width;
  const box = (key, index = 0) => page.locator('.cal-event', { hasText: key }).nth(index).boundingBox();
  assert.ok((await box('PAY-1')).width > column * 0.9, 'back-to-back entries use the full column');
  assert.equal(await page.locator('.cal-conflict').count(), 2);
  // All seven days fit without scrolling sideways.
  assert.ok(await page.locator('.cal-scroll').evaluate((area) => area.scrollWidth <= area.clientWidth + 1));
  const heading = (index) => page.locator('.cal-header button').nth(index).innerText();
  assert.match(await heading(0), /3h\s*\/ 8h[^]*Remaining 5h/);
  assert.match(await heading(1), /2h\s*\/ 8h[^]*Draft 1h[^]*Remaining 6h/);
  assert.doesNotMatch(await heading(2), /Remaining|Draft/);
  assert.match(await page.locator('.calendar-summary').innerText(), /^\s*Review drafts \(1\)\s*$/);
  // The search box offers the issues logged this week before anything is typed.
  const search = page.locator('.cal-filter-bar input[type="search"]');
  await search.click();
  assert.equal(await page.locator('.ticket-search-options li').count(), 3);
  await page.getByRole('option', { name: /PAY-2/ }).click();
  assert.equal(await page.locator('.cal-event').count(), 2);
  assert.match(await page.locator('.cal-filter-summary').innerText(), /Logged 1h · Draft 1h/);
  await page.getByLabel('Worklog status').selectOption('draft');
  assert.equal(await page.locator('.cal-event').count(), 1);
  await button(page, 'Clear filters').click();
  assert.equal(await page.locator('.ticket-search-options li').count(), 0);
  assert.equal(await page.locator('.cal-event').count(), 5);
  await search.fill('rounding');
  assert.equal(await page.locator('.cal-event').count(), 1);
  await search.fill('nothing like this');
  assert.match(await page.locator('.cal-filter-summary').innerText(), /No matching/i);
  await button(page, 'Clear filters').click();
  // The target is entered in hours and kept after a reload.
  await button(page, 'Calendar settings').click();
  await page.getByLabel('Daily target (hours)').fill('7.5');
  await button(page, 'Apply settings').click();
  await button(page, 'Agenda').click();
  assert.equal(await button(page, 'Agenda').getAttribute('aria-pressed'), 'true');
  await page.reload({ timeout: 20000 });
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await page.locator('.cal-agenda-entry').first().waitFor();
  assert.equal(await page.locator('.cal-agenda-entry').count(), 5);
  assert.match(await page.locator('.cal-agenda-heading').first().innerText(), /Monday[^]*7h 30m/);
  await page.screenshot({ path: '.local/calendar-agenda.png' });
  await button(page, 'Timeline').click();
  // Dragging over an empty hour opens the editor with that range.
  const wednesday = page.locator('.cal-day').nth(2);
  await wednesday.locator('[aria-label="2026-12-23 09:00"]').scrollIntoViewIfNeeded();
  const from = await wednesday.locator('[aria-label="2026-12-23 09:00"]').boundingBox();
  const to = await wednesday.locator('[aria-label="2026-12-23 09:45"]').boundingBox();
  await page.mouse.move(from.x + 20, from.y + 5);
  await page.mouse.down();
  await page.mouse.move(to.x + 20, to.y + 5, { steps: 4 });
  assert.match(await page.locator('.cal-selection').innerText(), /09:00 - 10:00/);
  await page.mouse.up();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.screenshot({ path: '.local/calendar-week.png' });
}
async function phone() {
  const page = await open({ width: 390, height: 844 });
  await page.locator('.cal-scroll').waitFor();
  const area = await page.locator('.cal-scroll').boundingBox();
  assert.ok(area.height >= 400, `timeline is ${Math.round(area.height)}px high`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.screenshot({ path: '.local/calendar-mobile.png' });
}
try {
  await Promise.all([desktop(), phone()]);
  // Hours that could not be read stay unknown instead of showing 0h.
  failing = true;
  const page = await open({ width: 1366, height: 900 });
  await page.locator('.cal-day-totals').first().waitFor();
  await page.getByRole('button', { name: 'Retry', exact: true }).first().waitFor();
  assert.deepEqual([...new Set(await page.locator('.cal-day-totals').allInnerTexts())], ['-']);
  assert.match(await page.locator('.cal-week-total').innerText(), /: - \/ 40h/);
  assert.deepEqual(errors, []);
  console.log('PASS: lanes, day totals, suggestions, filters, settings, agenda, drag to log, unknown hours and mobile height. All API requests mocked.');
} finally {
  await browser.close();
}
