/**
 * Smoke test + screenshots at 1920×1080 (and one at 3840×2160).
 * Needs the dev server (`pnpm dev`) and a local Chrome/Chromium:
 *   CHROME_PATH=/usr/bin/google-chrome pnpm screenshots
 */
import { chromium, type Page } from 'playwright-core';

const BASE = process.env.APP_URL ?? 'http://localhost:5173/';
const OUT = process.env.OUT_DIR ?? 'screenshots';
const exe = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';

type W = Window & { __aes: { getState(): any; setState(p: any): void } };

async function state(page: Page) {
  return page.evaluate(() => {
    const s = (window as unknown as W).__aes.getState();
    return { active: s.combat.active?.unitId as string | undefined, tick: s.combat.tick as number, result: s.combat.result as string | undefined };
  });
}

async function clickCard(page: Page, name: string) {
  await page.locator('.hand .card', { hasText: name.toUpperCase() }).first().click();
}
async function clickUnit(page: Page, name: string) {
  await page.getByRole('button', { name: new RegExp(`^${name},`) }).click();
}
async function waitActive(page: Page, unit: string) {
  await page.waitForFunction((u) => (window as unknown as W).__aes.getState().combat.active?.unitId === u, unit, { timeout: 15000 });
}

const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${BASE}?encounter=subura-opening&motion=reduced`);
  await page.waitForSelector('.card');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/01-opening-1080p.png` });

  // Hover Somnus: forecast only, state must not change.
  const before = JSON.stringify(await page.evaluate(() => (window as unknown as W).__aes.getState().combat));
  await page.locator('.hand .card', { hasText: 'SOMNUS' }).hover();
  await page.waitForTimeout(150);
  const after = JSON.stringify(await page.evaluate(() => (window as unknown as W).__aes.getState().combat));
  results.push(`hover does not mutate state: ${before === after}`);

  await clickCard(page, 'Somnus');
  await clickUnit(page, 'Vigiles Enforcer');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/02-somnus-preview-1080p.png` });
  await page.keyboard.press('Escape');
  results.push(`cancel restores view: ${(await page.locator('.confirm__headline').innerText()) === 'YOUR MOVE'}`);

  // Scripted opening (GDD §5.8) through the UI.
  await clickCard(page, 'Ping');
  await clickUnit(page, 'Vigiles Enforcer');
  await page.keyboard.press('Enter');
  await clickCard(page, 'Somnus');
  await clickUnit(page, 'Vigiles Enforcer');
  await page.locator('.confirm__play').click();
  await clickCard(page, 'Mercurius');
  await clickUnit(page, 'Medicus');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/03-mercurius-preview-1080p.png` });
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await waitActive(page, 'gladiator');
  await clickCard(page, 'Execute');
  await clickUnit(page, 'Vigiles Enforcer');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/04-execute-sync-1080p.png` });
  await page.keyboard.press('Enter');
  await clickCard(page, 'Gladius Thrust');
  await clickUnit(page, 'Vigiles Enforcer');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await waitActive(page, 'medicus');
  await clickCard(page, 'Scalpel');
  await clickUnit(page, 'Subura Cutter');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/05-enemy-turn-1080p.png` });
  await waitActive(page, 'medicus');
  const s1 = await page.evaluate(() => {
    const c = (window as unknown as W).__aes.getState().combat;
    return { tick: c.tick, g: c.units.gladiator.hp, e1: c.units.cutter.hp, e2: c.units.enforcer.hp };
  });
  results.push(`after opening via UI: ${JSON.stringify(s1)} (expected tick 5, G 42, E1 23, E2 15)`);

  // Play to the end with simple choices: first playable card on first valid target.
  for (let i = 0; i < 300; i++) {
    const st = await state(page);
    if (st.result) break;
    if (!st.active) {
      if (await page.locator('.reactions__btn').count()) {
        await page.locator('.reactions__btn').first().click();
        await page.locator('.confirm__play').click();
      } else await page.waitForTimeout(120);
      continue;
    }
    const playable = page.locator('.hand .card:not(.card--blocked)');
    if ((await playable.count()) === 0) {
      await page.keyboard.press('Space');
      continue;
    }
    await playable.first().click();
    const targets = page.locator('.unit--targetable .unit__hit');
    if ((await targets.count()) > 0 && !(await page.locator('.unit--targeted').count())) {
      const enemyT = page.locator('.unit--enemy.unit--targetable .unit__hit');
      await ((await enemyT.count()) ? enemyT.first() : targets.first()).click();
    }
    if (await page.locator('.confirm__play:enabled').count()) await page.locator('.confirm__play').click();
    else await page.keyboard.press('Escape');
  }
  await page.waitForSelector('.end', { timeout: 20000 });
  await page.screenshot({ path: `${OUT}/06-end-1080p.png` });
  results.push(`ended: ${(await state(page)).result}`);
  await page.locator('.end .aes-action').first().click();
  const restarted = await state(page);
  results.push(`deterministic restart: tick ${restarted.tick}, active ${restarted.active}`);

  // Four enemies + 4K.
  await page.goto(`${BASE}?encounter=subura-crowd&motion=reduced`);
  await page.waitForSelector('.card');
  await clickCard(page, (await page.locator('.hand .card:not(.card--blocked) .card__title').first().innerText()).trim());
  const tgt = page.locator('.unit--enemy.unit--targetable .unit__hit');
  if (await tgt.count()) await tgt.nth(1).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/07-four-enemies-1080p.png` });
  const p4k = await browser.newPage({ viewport: { width: 3840, height: 2160 } });
  await p4k.goto(`${BASE}?encounter=subura-opening&motion=reduced`);
  await p4k.waitForSelector('.card');
  await p4k.waitForTimeout(300);
  await p4k.screenshot({ path: `${OUT}/08-opening-4k.png` });
  // Flatline + Toll + Stabilize reaction (INTERFACE.md check 5).
  await page.goto(`${BASE}?encounter=subura-opening&motion=reduced`);
  await page.waitForSelector('.card');
  await page.evaluate(() => {
    const st = (window as unknown as W).__aes;
    const c = structuredClone(st.getState().combat);
    c.units.gladiator.hp = 5;
    st.setState({ combat: c });
  });
  await page.keyboard.press('Space'); // Augur passes → 3
  await waitActive(page, 'gladiator');
  await page.keyboard.press('Space'); // Gladiator passes; Cutter's Slash at 2 flatlines him
  await waitActive(page, 'augur');
  await page.waitForSelector('.reactions__btn');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/09-flatline-toll-reaction-1080p.png` });
  await page.locator('.reactions__btn').first().click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/10-stabilize-preview-1080p.png` });
  await page.locator('.confirm__play').click();
  const g = await page.evaluate(() => {
    const c = (window as unknown as W).__aes.getState().combat;
    return { hp: c.units.gladiator.hp, flat: !!c.units.gladiator.flatline, debt: c.units.medicus.reactionDebt };
  });
  results.push(`stabilize via reaction: ${JSON.stringify(g)} (expected hp 9, flat false, debt 1)`);

  results.push(`console errors: ${errors.length ? errors.join(' | ') : 'none'}`);
} finally {
  await browser.close();
}
console.log(results.join('\n'));
