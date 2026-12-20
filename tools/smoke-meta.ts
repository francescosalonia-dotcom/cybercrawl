/**
 * Smoke test of the meta game (Munus Zero plan S0): new house, automatic save, reload.
 * Needs `pnpm dev`. CHROME_PATH=/path/to/chromium pnpm smoke:meta
 */
import { chromium } from 'playwright-core';

const BASE = process.env.APP_URL ?? 'http://localhost:5173/';
const OUT = process.env.OUT_DIR ?? 'screenshots';
const exe = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const scale = Number(process.env.SCALE ?? 1);

const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const fail = (m: string) => {
  throw new Error(m);
};
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(`${BASE}?motion=reduced`);
  await page.getByRole('button', { name: 'TAKE THE SEAL' }).click();
  await page.getByRole('heading', { name: 'Varro Nine' }).waitFor();
  await page.getByText(/^SAVED \d\d:\d\d$/).waitFor();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/20-domus.png` });
  console.log('✓ new house: Domus with roster and ledger, saved');

  await page.reload();
  await page.getByRole('heading', { name: 'Iunia Vex' }).waitFor({ timeout: 5000 });
  if (await page.getByRole('button', { name: 'TAKE THE SEAL' }).count()) fail('title shown after reload');
  console.log('✓ reload: back on the Domus without doing anything');

  await page.getByRole('button', { name: 'NEW HOUSE' }).click();
  await page.getByRole('button', { name: 'YES, NEW HOUSE' }).click();
  await page.getByRole('button', { name: 'TAKE THE SEAL' }).waitFor();
  await page.screenshot({ path: `${OUT}/19-title.png` });
  await page.reload();
  await page.getByRole('button', { name: 'TAKE THE SEAL' }).waitFor();
  console.log('✓ new house: save cleared');

  await page.goto(`${BASE}?encounter=subura-opening&motion=reduced`);
  await page.locator('.hand .card').first().waitFor();
  console.log('✓ combat sandbox still reachable');

  if (errors.length) fail(`console errors:\n${errors.join('\n')}`);
  console.log('SMOKE META OK');
} finally {
  await browser.close();
}
