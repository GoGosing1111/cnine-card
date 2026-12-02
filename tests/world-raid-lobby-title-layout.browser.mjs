import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = new URL('../', import.meta.url);

function contains(outer, inner) {
  return inner.width > 0 && inner.height > 0 &&
    outer.left <= inner.left + 0.5 && outer.top <= inner.top + 0.5 &&
    outer.right >= inner.right - 0.5 && outer.bottom >= inner.bottom - 0.5;
}

function overlaps(a, b) {
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
}

test('world raid lobby keeps illustrated titles, names and power within each member row', async t => {
  const server = spawn(process.execPath, ['scripts/serve-world-raid-v2.mjs'], {
    cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, WORLD_RAID_QA_PORT: '0' },
  });
  t.after(() => { server.kill(); });
  const [ready] = await once(server.stdout, 'data', { signal: AbortSignal.timeout(15000) });
  const origin = String(ready).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  const response = await fetch(origin + '/qa/control', { method: 'POST', body: JSON.stringify({ status: 'LOBBY' }) });
  assert.ok(response.ok);
  const lobby = await response.json();
  const heir = { code: 'COMMON_S1_TITLE', stylePreset: 'IMMORTAL_HEIR' };
  const ordinary = { code: 'COLLECTION_COMPLETIONIST', stylePreset: 'COMPLETIONIST', name: '폐인' };
  const titles = [heir, ordinary, null, heir];
  lobby.participants = lobby.participants.slice(0, titles.length).map((member, i) => ({
    ...member, title: titles[i], totalPower: 125011037,
  }));
  lobby.current.participantCount = lobby.participants.length;
  lobby.me = lobby.participants[0];

  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());
  for (const width of [320, 390, 1024, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 880 }, isMobile: width < 500, serviceWorkers: 'block' });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/api/raid/status') return route.fulfill({ json: lobby });
      return route.continue();
    });
    const page = await context.newPage();
    await page.goto(origin + '/review/?screen=battle', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-pve-mode="raid"]').first().click();
    const rows = page.locator('#pveRaidView .raid-lobby-members article');
    await rows.first().waitFor();
    const plates = rows.locator('.title-style-immortal_heir > img');
    assert.equal(await plates.count(), 2);
    await plates.evaluateAll(images => Promise.all(images.map(image => image.decode())));
    const layout = await rows.evaluateAll(members => members.map(member => {
      const rect = el => el?.getBoundingClientRect().toJSON();
      const [deck, identity, power] = member.children;
      const badge = identity.querySelector('.public-title-badge');
      const plate = badge?.querySelector('img');
      return {
        row: rect(member), deck: rect(deck), cards: Array.from(deck.children, rect),
        name: rect(identity.querySelector('.player-card-name')), power: rect(power), powerText: power.innerText,
        badge: rect(badge), badgeText: badge?.innerText, plate: rect(plate),
        aspect: plate && plate.naturalWidth / plate.naturalHeight,
      };
    }));
    assert.equal(layout.length, titles.length);
    for (const [i, item] of layout.entries()) {
      const label = width + 'px, member ' + (i + 1);
      assert.equal(item.cards.length, 5, label);
      assert.ok(item.cards.every(card => contains(item.deck, card) && card.height > card.width), label);
      assert.equal(item.powerText, '전투력 125,011,037', label);
      const elements = [item.deck, item.name, item.power];
      if (item.badge) elements.push(item.badge);
      for (const [j, el] of elements.entries()) {
        assert.ok(contains(item.row, el), label);
        assert.ok(elements.slice(j + 1).every(other => !overlaps(el, other)), label);
      }
      if (titles[i] === heir) {
        assert.ok(contains(item.badge, item.plate), label);
        assert.ok(Math.abs(item.plate.width - item.plate.height * item.aspect) < 1, label);
      } else if (titles[i] === ordinary) {
        assert.equal(item.badgeText, '[폐인]', label);
      } else {
        assert.equal(item.badge, undefined, label);
      }
    }
    await context.close();
  }
});
