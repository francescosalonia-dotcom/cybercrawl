/** Screenshots of the v0.2 UI improvements: tooltips, fanned hand, planning view. */
import { chromium } from 'playwright-core';
const BASE = process.env.APP_URL ?? 'http://localhost:5173/';
const OUT = process.env.OUT_DIR ?? 'screenshots';
type W = Window & { __aes: { getState(): any; setState(p: any): void } };
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const out: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${BASE}?encounter=subura-opening&motion=reduced`);
  await page.waitForSelector('.card');
  await page.waitForTimeout(300);
  // 1. Keyword panel on hover.
  await page.locator('.hand .card', { hasText: 'SOMNUS' }).hover();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/11-keyword-tooltip.png` });
  out.push(`keyword panel visible: ${await page.locator('.kwpanel').isVisible()}`);
  // 2. Status chip tooltip.
  await page.locator('.chip--stress').first().hover();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/12-chip-tooltip.png` });
  // 3. Seven cards in hand: fan.
  await page.evaluate(() => {
    const st = (window as unknown as W).__aes.getState();
    const c = structuredClone(st.combat);
    const u = c.units[c.active.unitId];
    while (u.deck.hand.length < 7 && u.deck.draw.length) u.deck.hand.push(u.deck.draw.shift());
    (window as unknown as W).__aes.setState({ combat: c });
  });
  await page.mouse.move(960, 300);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/13-hand-7-fanned.png` });
  const cards = page.locator('.hand .card');
  await cards.nth(3).hover();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/14-hand-7-hover.png` });
  const box = await page.locator('.confirm').boundingBox();
  const hand = await page.locator('.hand').boundingBox();
  out.push(`confirm panel inside screen: ${!!box && box.x + box.width <= 1920}; hand right ${hand && Math.round(hand.x + hand.width)} confirm left ${box && Math.round(box.x)}`);
  const last = await cards.nth(6).boundingBox();
  out.push(`last card right edge ${last && Math.round(last.x + last.width)} (confirm starts ${box && Math.round(box.x)})`);
  // 4. Planning view: click an ally that is not acting.
  await page.mouse.move(960, 300);
  const active = await page.evaluate(() => (window as unknown as W).__aes.getState().combat.active?.unitId);
  const other = active === 'medicus' ? 'Augur' : 'Medicus';
  await page.getByRole('button', { name: new RegExp(`^${other},`) }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/15-planning-view.png` });
  out.push(`inspecting: ${await page.evaluate(() => (window as unknown as W).__aes.getState().inspectUnitId)}`);
  await page.keyboard.press('i');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/16-planning-cycle.png` });
  out.push(`after I: ${await page.evaluate(() => (window as unknown as W).__aes.getState().inspectUnitId)}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  out.push(`esc returns to acting: ${(await page.evaluate(() => (window as unknown as W).__aes.getState().inspectUnitId)) === undefined}`);
  out.push(`errors: ${errors.length ? errors.join(' | ') : 'none'}`);
} finally {
  await browser.close();
}
console.log(out.join('\n'));
