// Optional browser checks: run `npx playwright-core install chromium` once and start Vite on port 4318.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath:
    process.env.CAPACITY_BROWSER_PATH || chromium.executablePath(),
  headless: true,
});
const errors = [];
const writes = [];
const user = {
  id: 'u1',
  name: 'Planner',
  site: 'example.atlassian.net',
  scope: 'test',
  method: 'token',
};
const issues = [1, 2].map((n) => ({
  key: `TEST-${n}`,
  title: 'Capacity planner test issue ' + n,
  project: 'TEST',
  assignee: { id: 'u' + n, name: n === 1 ? 'Andrew' : 'Paul' },
  status: 'In progress',
  category: 'indeterminate',
  parent: 'TEST-10',
  versions: ['v1'],
  due: '2026-12-16',
  start: '2026-12-14',
  estimate: 600,
  remaining: 600,
  updated: '2026-12-14',
}));
const remote = {
  version: 1,
  revision: 'remote1',
  allocations: [
    {
      id: 'a1',
      issue: 'TEST-1',
      member: 'u1',
      date: '2026-12-14',
      minutes: 600,
      note: 'Existing planned work',
    },
  ],
};
try {
  const context = await browser.newContext({
    viewport: { width: 1366, height: 900 },
  });
  await context.addInitScript(() => localStorage.setItem('ja-language', 'en'));
  await context.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const b = route.request().postDataJSON() || {};
    let body = path.endsWith('/session')
      ? user
      : path.endsWith('/week')
        ? []
        : path.endsWith('/issues')
          ? { items: [] }
          : {};
    if (path.endsWith('/capacity')) {
      if (b.action === 'load')
        body = {
          issues,
          plans: { 'TEST-1': remote, 'TEST-2': null },
          more: false,
          warnings: [],
        };
      else if (b.action === 'sync') {
        writes.push(b);
        body = b.value;
      } else body = null; // Dev Team lookup: this fixture has no such field.
    }
    await route.fulfill({ json: body });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto('http://127.0.0.1:4318');
  await page
    .getByRole('button', { name: 'Capacity Plan', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Load Jira scope', exact: true })
    .first()
    .click();
  await page.locator('.cp-person').first().waitFor();
  await page.getByLabel('Week starting', { exact: true }).fill('2026-12-14');
  assert.equal(await page.locator('.cp-person').count(), 2);
  assert.equal(await page.locator('.cp-person.cp-over').count(), 1);
  await page.screenshot({ path: '.local/capacity-people.png', fullPage: true });
  await page.getByRole('button', { name: 'Heatmap', exact: true }).click();
  assert.match(await page.locator('.cp-matrix').innerText(), /125%/);
  await page.getByLabel('Units', { exact: true }).selectOption('hours');
  await page.screenshot({
    path: '.local/capacity-heatmap.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  await page.locator('.cp-card-title').first().click();
  let dialog = page.getByRole('dialog').last();
  await dialog.getByLabel('Hours on each selected day').fill('6');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  assert.match(await page.locator('.cp-card-title').first().innerText(), /6h/);
  await page
    .getByRole('button', { name: 'Add allocation', exact: true })
    .click();
  dialog = page.getByRole('dialog').last();
  await dialog.getByLabel('Issue', { exact: true }).fill('TEST-2');
  await dialog.getByLabel('Person', { exact: true }).selectOption('u2');
  await dialog.getByLabel('From', { exact: true }).fill('2026-12-15');
  await dialog.getByLabel('To', { exact: true }).fill('2026-12-16');
  await dialog.getByLabel('Hours on each selected day').fill('4');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  assert.equal(await page.locator('.cp-allocation').count(), 3);
  await page.getByRole('button', { name: /Sync plan to Jira/ }).click();
  dialog = page.getByRole('dialog').last();
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.equal(writes.length, 2);
  assert.equal(writes[0].action, 'sync');
  // Native drop handler moves one allocation without creating another one.
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.setData('application/x-capacity-allocation', 'a1');
    const row = document.querySelector(
      '.cp-timeline tbody tr:not(.cp-group-row)',
    );
    row
      .querySelectorAll('td')[1]
      .dispatchEvent(
        new DragEvent('drop', { bubbles: true, dataTransfer: transfer }),
      );
  });
  assert.equal(await page.locator('.cp-allocation').count(), 3);
  assert.match(
    await page
      .locator('.cp-timeline tbody tr:not(.cp-group-row)')
      .first()
      .locator('td')
      .nth(1)
      .innerText(),
    /TEST-1/,
  );
  await page.locator('.cp-fit > summary').click();
  await page
    .locator('.cp-fit')
    .getByLabel('Person', { exact: true })
    .selectOption('u2');
  await page
    .locator('.cp-fit')
    .getByLabel('Issue', { exact: true })
    .fill('TEST-2');
  await page
    .locator('.cp-fit')
    .getByLabel('From', { exact: true })
    .fill('2026-12-17');
  await page
    .locator('.cp-fit')
    .getByLabel('To', { exact: true })
    .fill('2026-12-18');
  await page.locator('.cp-fit').getByLabel('Hours', { exact: true }).fill('8');
  await page
    .locator('.cp-fit')
    .getByRole('button', { name: 'Check fit', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Apply suggested allocation', exact: true })
    .click();
  assert.equal(await page.locator('.cp-allocation').count(), 4);
  await page.locator('.cp-fit > summary').click();
  await page.screenshot({
    path: '.local/capacity-schedule.png',
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'People & availability', exact: true })
    .click();
  dialog = page.getByRole('dialog').last();
  await dialog
    .getByRole('button', { name: 'Edit', exact: true })
    .first()
    .click();
  dialog = page.getByRole('dialog').last();
  await dialog.getByLabel('Team', { exact: true }).fill('Partner Service');
  await dialog.getByLabel('From', { exact: true }).fill('2026-12-15');
  await dialog.getByLabel('To', { exact: true }).fill('2026-12-15');
  await dialog
    .getByRole('button', { name: 'Add allocation', exact: true })
    .click();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Close', exact: true })
    .click();
  await page.getByRole('button', { name: 'Heatmap', exact: true }).click();
  assert.match(await page.locator('.cp-matrix').innerText(), /Leave/);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const view of ['People', 'Heatmap', 'Schedule']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `${view} overflows viewport`,
    );
    await page.screenshot({
      path: `.local/capacity-${view.toLowerCase()}-mobile.png`,
      fullPage: true,
    });
  }
  await page.reload();
  await page
    .getByRole('button', { name: 'Capacity Plan', exact: true })
    .click();
  await page.locator('.cp-person').first().waitFor();
  assert.equal(await page.locator('.cp-person').count(), 2);
  assert.match(
    await page.locator('.cp-person').first().innerText(),
    /Partner Service/,
  );
  const peer = await context.newPage();
  await peer.goto('http://127.0.0.1:4318');
  await peer.evaluate(() => {
    const key = 'ja-capacity-v1:example.atlassian.net:u1';
    const plan = JSON.parse(localStorage.getItem(key));
    plan.revision = 'other-tab';
    localStorage.setItem(key, JSON.stringify(plan));
  });
  await page
    .getByRole('button', { name: 'Reload local plan', exact: true })
    .waitFor();
  assert.equal(
    await page
      .getByRole('button', { name: 'Add allocation', exact: true })
      .isDisabled(),
    true,
  );
  await page
    .getByRole('button', { name: 'Reload local plan', exact: true })
    .click();
  assert.equal(
    await page
      .getByRole('button', { name: 'Add allocation', exact: true })
      .isEnabled(),
    true,
  );
  await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  await page.screenshot({ path: '.local/capacity-dark.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: Jira loading, People, Heatmap, Schedule, editing, multi-day allocation, sync preview, leave, persistence and mobile overflow checks. All API requests mocked.',
  );
} finally {
  await browser.close();
}
