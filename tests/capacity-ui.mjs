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
const loads = [];
// Dev Team lookup result: no such field until the reload check below.
let devTeams = null;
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
          : path.endsWith('/search-options')
            ? {
                projects: [
                  { key: 'TEST', name: 'Test project' },
                  { key: 'PAY', name: 'Payments' },
                ],
                statuses: ['To Do', 'In progress', 'Done'],
                issueTypes: [],
                priorities: [],
                labels: [],
                unavailable: [],
              }
            : path.endsWith('/search-users')
              ? [{ id: 'u9', name: 'Linh Tran' }]
              : {};
    if (path.endsWith('/capacity')) {
      if (b.action === 'load') {
        loads.push(b);
        body = {
          issues,
          plans: { 'TEST-1': remote, 'TEST-2': null },
          more: false,
          warnings: [],
        };
      } else if (b.action === 'sync') {
        writes.push(b);
        body = b.value;
      } else if (b.action === 'actual') {
        body = {
          totals: { u1: { 'TEST-1': 21600 } },
          names: { u1: 'Andrew', u2: 'Paul' },
        };
      } else body = devTeams;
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
  await page.getByText('Advanced JQL', { exact: true }).click();
  await page.getByLabel('Issue scope (JQL)').fill('project = TEST');
  await page
    .getByRole('button', { name: 'Load Jira scope', exact: true })
    .first()
    .click();
  await page.locator('.cp-person').first().waitFor();
  assert.equal(loads.at(-1).jql, 'project = TEST');
  await page.getByLabel('Week starting', { exact: true }).fill('2026-12-14');
  assert.equal(await page.locator('.cp-person').count(), 2);
  assert.equal(await page.locator('.cp-person.cp-over').count(), 1);
  // The plan itself has to start on the first screen, below the week, the filters and the totals.
  const top = (await page.locator('.cp-people').boundingBox()).y;
  assert.ok(top < 420, `People starts at ${Math.round(top)}px`);
  // A day opens the same person and day in Schedule.
  await page.locator('.cp-person-days button.cp-over').first().click();
  assert.equal(
    await page.evaluate(
      () => document.activeElement.closest('td')?.dataset.cell,
    ),
    'u1|2026-12-14',
  );
  await page.getByRole('button', { name: 'People', exact: true }).click();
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
  await dialog.getByLabel('Hours', { exact: true }).fill('6');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  assert.match(await page.locator('.cp-card-title').first().innerText(), /6h/);
  await page
    .getByRole('button', { name: 'Add allocation', exact: true })
    .click();
  dialog = page.getByRole('dialog').last();
  const ticketField = dialog.getByLabel('Issue', { exact: true });
  await ticketField.fill('TEST-2');
  assert.ok(
    await ticketField.evaluate(
      (field) =>
        field.getBoundingClientRect().left +
          parseFloat(getComputedStyle(field).paddingLeft) >=
        field.parentElement.querySelector('svg').getBoundingClientRect().right,
    ),
    'The search icon covers the issue key',
  );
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
  const fitToggle = page.getByRole('button', {
    name: 'Can this fit?',
    exact: true,
  });
  await fitToggle.click();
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
  await fitToggle.click();
  assert.equal(await page.locator('.cp-fit').isVisible(), false);
  const compare = page.getByRole('button', {
    name: 'Plan vs actual',
    exact: true,
  });
  await compare.click();
  assert.match(await page.locator('.cp-reconciliation').innerText(), /TEST-1/);
  await page
    .getByRole('button', { name: 'Close comparison', exact: true })
    .click();
  assert.equal(await page.locator('.cp-reconciliation').count(), 0);
  assert.ok(await compare.evaluate((el) => el === document.activeElement));
  await page.screenshot({
    path: '.local/capacity-schedule.png',
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'People & availability', exact: true })
    .click();
  dialog = page.getByRole('dialog').last();
  await dialog.getByRole('checkbox', { name: 'In progress' }).check();
  await dialog.getByRole('button', { name: 'Edit · Andrew' }).click();
  dialog = page.getByRole('dialog').last();
  await dialog.getByLabel('Member group', { exact: true }).fill('Partner Service');
  await dialog.getByLabel('From', { exact: true }).fill('2026-12-15');
  await dialog.getByLabel('To', { exact: true }).fill('2026-12-15');
  await dialog
    .getByRole('button', { name: 'Add exception', exact: true })
    .click();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Close', exact: true })
    .click();
  // The mapping chosen in the dialog is what makes the Dev Delivered filter usable.
  await page.getByRole('button', { name: 'Issue filters', exact: true }).click();
  assert.ok(await page.getByLabel('Dev Delivered only').isEnabled());
  await page.getByRole('button', { name: 'Issue filters', exact: true }).click();
  await page.getByRole('button', { name: 'Heatmap', exact: true }).click();
  assert.match(await page.locator('.cp-matrix').innerText(), /Leave/);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const view of ['People', 'Work', 'Heatmap', 'Schedule']) {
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
  // One Dev Team is now detected. That must not replace the scope the user has loaded.
  const team = { value: 'Partner Service', label: 'Partner Service' };
  devTeams = {
    fieldId: '10101',
    operator: '=',
    truncated: false,
    defaultValue: team.value,
    fields: [
      { fieldId: '10101', name: 'Dev Team', operator: '=', teams: [team] },
    ],
    teams: [team],
    atlassianTeamFieldIds: [],
  };
  const loaded = loads.length;
  await page.reload();
  await page
    .getByRole('button', { name: 'Capacity Plan', exact: true })
    .click();
  await page.locator('.cp-person').first().waitFor();
  await page.getByRole('button', { name: 'Jira source', exact: true }).click();
  // This button is enabled once detection has finished; a trial click waits for that.
  await page
    .getByRole('button', { name: 'Refresh lists', exact: true })
    .click({ trial: true });
  assert.equal(loads.length, loaded);
  assert.equal(
    await page.getByLabel('Issue scope (JQL)').inputValue(),
    'project = TEST',
  );
  assert.equal(await page.locator('.cp-scope-pending').count(), 0);
  await page.getByRole('button', { name: 'Jira source', exact: true }).click();
  assert.equal(await page.locator('.cp-person').count(), 2);
  assert.match(
    await page.locator('.cp-person').first().innerText(),
    /Partner Service/,
  );
  // A team that was loaded comes back in its own field, so a preset cannot drop it.
  const openSource = async () => {
    await page
      .getByRole('button', { name: 'Jira source', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Refresh lists', exact: true })
      .click({ trial: true });
  };
  const picker = (name) => page.getByRole('button', { name, exact: true });
  const chosen = async (name, text) =>
    assert.equal((await picker(name).innerText()).trim(), text);
  const loadScope = async () => {
    const before = loads.length;
    await page
      .locator('.cp-source-form')
      .getByRole('button', { name: 'Load Jira scope', exact: true })
      .click();
    await page.locator('.cp-source-form').waitFor({ state: 'detached' });
    assert.equal(loads.length, before + 1);
  };
  const reopen = async () => {
    await page.reload();
    await page
      .getByRole('button', { name: 'Capacity Plan', exact: true })
      .click();
    await page.locator('.cp-person').first().waitFor();
  };
  await openSource();
  await chosen('Project', 'Test project (TEST)');
  // Every value is picked from a list; typing only narrows it.
  await picker('Jira Team').click();
  await page.getByRole('searchbox', { name: 'Search: Jira Team' }).fill('part');
  await page.keyboard.press('Enter');
  await chosen('Jira Team', team.label);
  await picker('Status').click();
  await page.getByRole('checkbox', { name: 'Completed', exact: true }).check();
  await page.keyboard.press('Escape');
  await loadScope();
  // Assignees without a group take the loaded Dev Team, so the group filter offers it.
  assert.ok((await page.getByLabel('Member group', { exact: true }).locator('option').allInnerTexts()).includes(team.label));
  assert.ok(await page.locator('datalist option[value="Andrew"]').count());
  await reopen();
  await openSource();
  assert.equal(await page.locator('.cp-scope-pending').count(), 0);
  await chosen('Jira Team', team.label);
  await chosen('Status', 'Completed');
  await picker('Status').click();
  await page.getByRole('checkbox', { name: 'Incomplete', exact: true }).check();
  await page.keyboard.press('Escape');
  await picker('Assignee').click();
  await page.getByRole('searchbox', { name: 'Search: Assignee' }).fill('linh');
  await page.getByRole('checkbox', { name: 'Linh Tran', exact: true }).check();
  await page.keyboard.press('Escape');
  await chosen('Assignee', 'Linh Tran');
  // On a phone, a list opened in the right-hand column stays on screen and does not move the page.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of ['Project', 'Jira Team', 'Status', 'Assignee']) {
    await picker(name).click();
    const box = await page.locator('.filter-multi-panel').boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 390, `${name} list`);
    assert.ok((await page.locator('.cp-scope').boundingBox()).x >= 0, name);
    await page.keyboard.press('Escape');
  }
  await page.setViewportSize({ width: 1366, height: 900 });
  await loadScope();
  const planningQuery =
    '(project = "TEST" AND assignee = "u9" AND statusCategory != Done) AND cf[10101] = "Partner Service" ORDER BY updated DESC';
  assert.equal(loads.at(-1).jql, planningQuery);
  // When the browser has no room for a new catalog, the old one keeps its own query.
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.endsWith(':catalog')) throw new Error('QuotaExceededError');
      write.call(this, key, value);
    };
  });
  await openSource();
  // A JQL the pickers cannot show locks them instead of being shown as something else.
  await page.getByText('Advanced JQL', { exact: true }).click();
  await page.getByLabel('Issue scope (JQL)').fill('labels = urgent');
  assert.ok(await picker('Project').isDisabled());
  assert.ok(await picker('Jira Team').isEnabled());
  await loadScope();
  await reopen();
  assert.equal(
    await page.evaluate(
      () =>
        JSON.parse(
          localStorage.getItem(
            'ja-capacity-v1:example.atlassian.net:u1:catalog-meta',
          ),
        ).query,
    ),
    planningQuery,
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
  // A background tab is throttled, which would slow every click below.
  await peer.close();
  // Removing an allocation names it first, and Cancel keeps it.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  const cards = page.locator('.cp-allocation');
  const planned = await cards.count();
  await cards
    .filter({ hasText: 'TEST-2' })
    .first()
    .locator('.cp-card-title')
    .click();
  const lastDialog = () => page.getByRole('dialog').last();
  const press = (name) =>
    lastDialog().getByRole('button', { name, exact: true }).click();
  await press('Delete');
  assert.match(await lastDialog().innerText(), /TEST-2 · Paul/);
  await press('Cancel');
  assert.equal(await cards.count(), planned);
  await press('Delete');
  await press('Delete');
  assert.equal(await cards.count(), planned - 1);
  // Loading keeps unsynced edits; the Jira plan replaces them only when chosen.
  await page.getByRole('button', { name: 'Reload from Jira' }).click();
  const unsynced = page.locator('.cp-conflict').filter({ hasText: 'TEST-1' });
  await page.locator('.cp-conflicts > summary').click();
  await unsynced.getByRole('button').click();
  assert.match(await lastDialog().innerText(), /TEST-1[^]*10h/);
  await press('Confirm');
  assert.equal(await unsynced.count(), 0);
  // A slightly too wide week opens at Monday as long as today is already in sight.
  await page.clock.setFixedTime('2026-12-16T05:00:00Z');
  await page
    .getByRole('button', { name: 'Add allocation', exact: true })
    .click();
  await lastDialog().getByLabel('Issue', { exact: true }).fill('TEST-2');
  await lastDialog()
    .getByLabel('Person', { exact: true })
    .selectOption('u2');
  await lastDialog().getByLabel('From', { exact: true }).fill('2026-12-19');
  await lastDialog().getByLabel('Working days only').uncheck();
  await press('Save');
  await page.getByRole('button', { name: 'People', exact: true }).click();
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  await page.locator('.cp-timeline thead .cp-today').waitFor();
  assert.deepEqual(
    await page
      .locator('.cp-timeline')
      .evaluate((el) => [el.scrollWidth > el.clientWidth, el.scrollLeft]),
    [true, 0],
  );
  await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  await page.screenshot({ path: '.local/capacity-dark.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: Jira loading, People, Work, Heatmap, Schedule, editing, multi-day allocation, sync preview, comparison, leave, Dev Delivered mapping, persistence, kept Jira scope and team, full storage, delete and unsynced confirmations, week start and mobile overflow checks. All API requests mocked.',
  );
} finally {
  await browser.close();
}
