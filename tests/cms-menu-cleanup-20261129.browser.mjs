import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://cms.test';
const removedViews = ['pve-v3', 'joint-runtime', 'v3-connections', 'limitedaudit', 'mineral'];
const removedAssets = /\/admin\/(?:pve-v3-settings|joint-runtime-settings|v3-live-connections|admin-v1109-limited-audit)\./;

test('old expedition and joint policy CMS bookmarks return to the dashboard', () => {
  const redirects = readFileSync(path.join(root, '_redirects'), 'utf8').split(/\r?\n/);
  for (const page of ['cms', 'runtime-cms']) {
    for (const extension of ['', '.html']) {
      assert.ok(redirects.includes(`/pve-v3/${page}${extension} /admin/ 302`));
    }
  }
});

test('the CMS omits the five tools and preserves the hidden mineral rate on save', async t => {
  const module = process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright';
  const {chromium} = await import(module);
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  t.after(() => browser.close());
  for (const width of [1440, 390]) {
    await t.test(`${width}px`, async () => {
      const context = await browser.newContext({
        viewport: {width, height: 900}, hasTouch: width === 390, isMobile: width === 390, serviceWorkers: 'block'
      });
      try {
        const page = await context.newPage();
        const requested = new Set();
        const errors = [];
        page.on('pageerror', error => errors.push(error.stack));
        let savedRates;
        await page.addInitScript(() => localStorage.setItem('cnine_admin_token', 'isolated-cms-test'));
        await page.route('**/*', async route => {
          const request = route.request();
          const url = new URL(request.url());
          if (url.origin !== origin) return route.abort();
          const pathname = url.pathname;
          requested.add(pathname);
          if (pathname === '/api/admin/dashboard') {
            return route.fulfill({json: {role: 'OWNER', admin: {id: 1, role: 'OWNER', nickname: '테스트'}, stats: {}}});
          }
          if (pathname === '/api/admin/mercenaries/opening') {
            return route.fulfill({json: {mode: 'OFF', rankCounts: {}, ready: false}});
          }
          if (pathname === '/api/admin/high-grade-reroll/settings') {
            if (request.method() === 'POST') savedRates = request.postDataJSON().settings.dropRates;
            return route.fulfill({json: {settings: {dropRates: {PVE: 1, MINERAL: 4.25}}}});
          }
          if (pathname.startsWith('/api/')) {
            return route.fulfill({json: {settings: {}, config: {}, items: [], logs: [], requests: [], cards: [], members: []}});
          }
          const file = path.resolve(root, '.' + (pathname === '/admin/' ? '/admin/index.html' : pathname));
          if (!file.startsWith(root) || !existsSync(file)) return route.fulfill({status: 404});
          return route.fulfill({path: file, ...(file.endsWith('.mjs') ? {contentType: 'text/javascript'} : {})});
        });
        await page.goto(origin + '/admin/#pve-v3');
        await page.locator('#sss-miracle-cube-cms-entry').waitFor({state: 'visible'});
        for (const view of removedViews) {
          assert.equal(await page.locator(`#nav [data-view="${view}"], #view-${view}`).count(), 0, view);
        }
        await page.locator('#nav [data-view="logs"]').click();
        await page.locator('#logs .panel').waitFor({state: 'visible'});
        await page.locator('#nav [data-view="settings"]').click();
        const pveRate = page.locator('.hgrDropRateV1430[data-content="PVE"]');
        await pveRate.fill('2.75');
        assert.equal(await page.locator('.hgrDropRateV1430[data-content="MINERAL"]').count(), 0);
        const saved = page.waitForResponse(r => r.url().endsWith('/admin/high-grade-reroll/settings') && r.request().method() === 'POST');
        await page.locator('#hgrSaveV1354').click();
        await saved;
        assert.equal(savedRates.PVE, 2.75);
        assert.equal(savedRates.MINERAL, 4.25);
        await page.locator('#nav [data-view="dashboard"]').click();
        await page.locator('#view-dashboard').waitFor({state: 'visible'});
        assert.deepEqual([...requested].filter(p => removedAssets.test(p) || /^\/api\/admin\/(?:mineral-exchange|limited-audit)(?:\/|$)/.test(p)), []);
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    });
  }
});
