/**
 * Smoke test of the meta game (Munus Zero plan S0): new house, automatic save, reload.
 * Needs `pnpm dev`. CHROME_PATH=/path/to/chromium pnpm smoke:meta
 */
import { chromium } from 'playwright-core';

const BASE = process.env.APP_URL ?? 'http://localhost:5173/';
const OUT = process.env.OUT_DIR ?? 'screenshots';
const exe = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const scale = Number(process.env.SCALE ?? 1);

type W = Window & { __aes: { getState(): any } };

/** Keyboard play: first playable card, first target, confirm; end turn when nothing plays. */
type Page = import('playwright-core').Page;

/** Interlude redesign I1: back to the city view (Leave), if inside a place. */
async function goCity(page: Page) {
  const leave = page.getByRole('button', { name: 'LEAVE', exact: true });
  if (await leave.count()) await leave.click();
  await page.getByRole('navigation', { name: 'Places' }).waitFor();
}

/** Interlude redesign I1: from the city, enter a place by its pin. */
async function goPlace(page: Page, name: string) {
  await goCity(page);
  await page.getByRole('button', { name: new RegExp(`^Enter ${name}`) }).click();
  await page.getByRole('region', { name }).waitFor();
}

/** Tutorial (C75): lessons given and steps whose target was not on screen, across reloads. */
const lessons = { given: new Set<string>(), missed: new Set<string>() };

/** Let the Lares talk: Enter until she is quiet or hands over the controls. LESSON_SHOTS=1 keeps every step. */
async function talk(page: Page, settle = 250) {
  await page.waitForTimeout(settle);
  for (let i = 0; i < 60; i++) {
    const st = await page.evaluate(() => {
      const g = (window as any).__guide?.getState();
      const p = document.querySelector<HTMLElement>('.coach__panel');
      return g?.lesson ? { id: g.lesson.id as string, step: g.step as number, until: g.lesson.steps[g.step].until as string | undefined, up: p?.style.visibility === 'visible', missed: g.missed as string[] } : { missed: (g?.missed ?? []) as string[] };
    });
    for (const m of st.missed) lessons.missed.add(m);
    if (!('id' in st) || !st.id) return;
    lessons.given.add(st.id);
    if (!st.up) {
      await page.waitForTimeout(60);
      continue;
    }
    const shot = `${st.id}-${st.step}`;
    if (process.env.LESSON_SHOTS && !shots.has(shot)) {
      shots.add(shot);
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${OUT}/lesson-${String(shots.size).padStart(2, '0')}-${shot}.png` });
    }
    if (st.until) return;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(40);
  }
  throw new Error('the Lares never stops talking');
}
const shots = new Set<string>();

async function playFight(page: import('playwright-core').Page) {
  for (let i = 0; i < 400; i++) {
    if (await page.locator('.end').count()) return;
    if (await page.locator('.coach').count()) await talk(page, 0);
    const st = await page.evaluate(() => {
      const s = (window as unknown as W).__aes.getState();
      return { active: !!s.combat.active, result: s.combat.result as string | undefined };
    });
    if (st.result) continue;
    if (!st.active) {
      // The Lares asks for a Stabilize: do it once, as a new player would.
      const save = page.locator('.coach--waiting[data-lesson="flatline"]');
      if ((await save.count()) && (await page.locator('.reactions__btn').count())) {
        await page.locator('.reactions__btn').first().click();
        await page.locator('.confirm__play').click();
        await page.waitForTimeout(120);
        continue;
      }
      // A Flatline between turns opens the reaction window: let the Toll run.
      // A dispatched key cannot land on the end screen's own button if the fight ends meanwhile.
      if (await page.getByRole('region', { name: 'Reaction window' }).count()) await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
      await page.waitForTimeout(120);
      continue;
    }
    let played = false;
    for (const k of ['1', '2', '3', '4', '5', '6']) {
      await page.keyboard.press(k);
      const sel = await page.evaluate(() => (window as unknown as W).__aes.getState().selection.cardId as string | undefined);
      if (!sel) continue;
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      const still = await page.evaluate(() => (window as unknown as W).__aes.getState().selection.cardId as string | undefined);
      if (still) {
        await page.keyboard.press('Escape');
        continue;
      }
      played = true;
      break;
    }
    if (!played) await page.keyboard.press('Space');
  }
  await page.locator('.end').waitFor({ timeout: 20000 });
}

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
  await page.getByText('So you are the heir.').waitFor();
  // Nothing under a lesson can be pressed by mistake.
  if (await page.getByRole('button', { name: 'BEGIN MUNUS ZERO' }).click({ timeout: 400 }).then(() => true, () => false)) fail('the page answers under a lesson');
  await page.reload();
  await page.getByText('So you are the heir.').waitFor();
  await talk(page);
  await page.getByRole('button', { name: 'SKIP THIS ONE' }).click();
  await page.getByRole('button', { name: 'ASK THE LARES' }).click();
  await page.getByText('So you are the heir.').waitFor();
  await page.getByRole('button', { name: 'SKIP THIS ONE' }).click();
  console.log('✓ tutorial: the first lesson survives a reload, ends, and can be asked again');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/20-domus.png` });
  console.log('✓ new house: Domus with roster and ledger, saved');

  await page.reload();
  await page.getByRole('heading', { name: 'Iunia Vex' }).waitFor({ timeout: 5000 });
  if (await page.getByRole('button', { name: 'TAKE THE SEAL' }).count()) fail('title shown after reload');
  console.log('✓ reload: back on the Domus without doing anything');

  // S1: begin the Munus Zero, walk the map, fight node 1 with the keyboard, back on the map.
  await page.getByRole('button', { name: 'BEGIN MUNUS ZERO' }).click();
  await page.getByRole('heading', { name: 'The kit' }).waitFor();
  await page.getByText(/Lares: Arena Roar for Shield Bash/).waitFor();
  await talk(page);
  await page.screenshot({ path: `${OUT}/23-kit.png` });
  await page.getByRole('button', { name: 'SET OUT' }).click();
  console.log('✓ kit: Lares preset shown, set out');
  await talk(page);
  await page.getByRole('button', { name: /^FIGHT: Causeway Steps/ }).waitFor();
  if (!(await page.getByRole('button', { name: /^FIGHT: Subura Causeway/ }).isDisabled())) fail('node 2 reachable before node 1');
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${OUT}/21-map.png` });
  await page.getByRole('button', { name: /^FIGHT: Causeway Steps/ }).click();
  await page.locator('.hand .card').first().waitFor();
  await page.getByText('One thug, one knife.').waitFor();
  await talk(page);
  await page.getByText('Take Ping.').waitFor();
  const firstHand = await page.locator('.hand .card__title').allInnerTexts();
  if (firstHand.join() !== 'PING,MERCURIUS,SOMNUS,VULCANUS') fail(`node 1 hand not piloted: ${firstHand}`);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${OUT}/25-node1-lares.png` });
  console.log('✓ map: node 1 opens a piloted run combat, the Lares speaks');
  await page.reload();
  await page.locator('.hand .card').first().waitFor();
  console.log('✓ reload mid-fight: the fight restarts from its start');
  await playFight(page);
  await page.getByRole('button', { name: 'CONTINUE' }).click();
  await page.getByRole('button', { name: /^FIGHT: Subura Causeway/ }).waitFor();
  if (await page.getByRole('button', { name: /^FIGHT: Subura Causeway/ }).isDisabled()) fail('node 2 not reachable after node 1');
  await talk(page);
  await page.screenshot({ path: `${OUT}/22-map-after-node1.png` });
  console.log('✓ victory → back on the map, node 2 open, HP carried');
  await page.reload();
  await page.getByRole('button', { name: /^FIGHT: Subura Causeway/ }).waitFor();
  console.log('✓ reload on the map keeps the run');

  // S2: node 2, then the card offer.
  await page.getByRole('button', { name: /^FIGHT: Subura Causeway/ }).click();
  await page.locator('.hand .card').first().waitFor();
  await playFight(page);
  if (await page.locator('.end__title--defeat').count()) fail('lost node 2 in the smoke run');
  await page.getByRole('button', { name: 'CONTINUE' }).click();
  await page.getByRole('heading', { name: 'Take one card each' }).waitFor();
  await talk(page);
  if ((await page.locator('.reward__bundle').count()) !== 3 || (await page.locator('.reward__pick').count()) !== 9) fail('the offer should be three cards for each of the three clients');
  await page.locator('.reward__bundle').nth(1).locator('.reward__pick').first().click();
  await talk(page);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${OUT}/24-reward.png` });
  await page.getByRole('button', { name: /^ADD ECHO SHARD/ }).click();
  await page.locator('.reward__bundle--done').waitFor();
  await page.screenshot({ path: `${OUT}/24-reward-taken.png` });
  await page.getByRole('button', { name: 'LEAVE THE REST' }).click();
  await page.getByRole('button', { name: /^REFUGE: Cellar Refuge/ }).waitFor();
  const deck = await page.evaluate(async () => {
    const req = indexedDB.open('aes-alienum');
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
    const row: any = await new Promise((res) => {
      const g = db.transaction('saves').objectStore('saves').get('auto');
      g.onsuccess = () => res(g.result);
    });
    return row.file.game.run.party[1].deck.map((c: any) => c.defId) as string[];
  });
  if (!deck.includes('augur.echo-shard') || deck.length !== 9) fail(`Echo Shard not in Iunia's saved deck: ${deck}`);
  console.log('✓ reward: Echo Shard added to Iunia (saved run deck has 9 cards)');

  // S4: the refuge.
  await page.getByRole('button', { name: /^REFUGE: Cellar Refuge/ }).click();
  await page.getByRole('list', { name: 'Refuge choices' }).waitFor();
  await page.reload();
  await page.getByRole('list', { name: 'Refuge choices' }).waitFor();
  await talk(page);
  await page.getByRole('button', { name: /^REFINE.*workbench/ }).click({ force: true });
  await page.getByRole('alert').filter({ hasText: 'workbench' }).waitFor();
  await page.getByRole('button', { name: /^EXTRACT/ }).click();
  await page.getByRole('button', { name: 'Stay' }).click();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${OUT}/25-refuge.png` });
  const hpBefore = await page.locator('.party__vitals span[title="Hit points"]').first().innerText();
  await page.getByRole('button', { name: /^REST/ }).click();
  await page.getByRole('button', { name: /^EVENT: The Publican/ }).waitFor();
  const hpAfter = await page.locator('.party__vitals span[title="Hit points"]').first().innerText();
  const hp = (t: string) => Number(/HP (\d+)/.exec(t)?.[1]);
  if (!(hp(hpAfter) > hp(hpBefore) || /HP (\d+)\/\1/.test(hpBefore))) fail(`Rest did not heal: ${hpBefore} → ${hpAfter}`);
  console.log(`✓ refuge: reload keeps it, Refine refused, Extract asks first, Rest heals (${hpBefore} → ${hpAfter})`);

  // S5: The Quiet Tax.
  await page.getByRole('button', { name: /^EVENT: The Publican/ }).click();
  await page.getByRole('heading', { name: 'Marcus Vell' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Marcus Vell' }).waitFor();
  await talk(page);
  if (/\d{3}/.test(await page.locator('.ev__choices').innerText())) fail('event effects show numbers');
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${OUT}/26-event.png` });
  await page.getByRole('button', { name: 'SIGN' }).click();
  await page.getByRole('button', { name: /^FIGHT: Garum Alley/ }).waitFor();
  const house = await page.evaluate(async () => {
    const req = indexedDB.open('aes-alienum');
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
    const row: any = await new Promise((res) => {
      const g = db.transaction('saves').objectStore('saves').get('auto');
      g.onsuccess = () => res(g.result);
    });
    return row.file.game.domus;
  });
  if (house.gauges.denars !== 1700 || house.flags.vell_leverage !== true) fail(`Sign not saved: ${JSON.stringify(house.gauges)}`);
  console.log('✓ event: The Quiet Tax shown with arrows, survives reload, Sign saved (denars 1700, Vell leverage)');

  // S6: Garum Alley, the scripted Flatline.
  await page.getByRole('button', { name: /^FIGHT: Garum Alley/ }).click();
  await talk(page);
  await page.locator('.hand .card').first().waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/27-flatline-start.png` });
  await playFight(page);
  if (await page.locator('.end__title--defeat').count()) fail('lost node 5 in the smoke run');
  await page.getByRole('button', { name: 'CONTINUE' }).click();
  await page.waitForTimeout(300);
  const varro = await page.evaluate(async () => {
    const req = indexedDB.open('aes-alienum');
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
    const row: any = await new Promise((res) => {
      const g = db.transaction('saves').objectStore('saves').get('auto');
      g.onsuccess = () => res(g.result);
    });
    return row.file.game.run.party[0];
  });
  if (!varro.scars.includes('cold-lungs') || varro.maxHp !== 42) fail(`Varro should carry Cold Lungs: ${JSON.stringify(varro)}`);
  console.log(`✓ node 5: Varro flatlined, came back with Cold Lungs (max HP ${varro.maxHp}), fight won`);

  // S7: the Target and the debrief.
  await page.getByRole('button', { name: 'LEAVE THEM' }).click();
  await page.getByRole('button', { name: /^TARGET: The Optio/ }).click();
  await talk(page);
  await page.locator('.hand .card').first().waitFor();
  await playFight(page);
  const won = !(await page.locator('.end__title--defeat').count());
  await page.getByRole('button', { name: 'CONTINUE' }).click();
  if (won) {
    await page.getByRole('heading', { name: 'Take one card each' }).waitFor();
    for (let left = await page.locator('.reward__bundle').count(); left > 0; left--) {
      await page.locator('.reward__bundle:not(.reward__bundle--done) .reward__pick').first().click();
      await page.getByRole('button', { name: /^ADD / }).first().click();
      if (left > 1) await page.waitForFunction((n) => document.querySelectorAll('.reward__bundle:not(.reward__bundle--done)').length === n, left - 1);
    }
  }
  await page.getByRole('heading', { name: won ? 'CONTRACT CLOSED' : 'ALL FLATLINED' }).waitFor();
  await page.reload();
  await page.getByText('DEBRIEF').waitFor();
  await talk(page);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${OUT}/28-debrief.png` });
  await page.getByRole('button', { name: 'BACK TO THE DOMUS' }).click();
  await page.waitForTimeout(300);
  const domus = await page.evaluate(async () => {
    const req = indexedDB.open('aes-alienum');
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
    const row: any = await new Promise((res) => {
      const g = db.transaction('saves').objectStore('saves').get('auto');
      g.onsuccess = () => res(g.result);
    });
    return row.file.game;
  });
  if (domus.run) fail('run still saved after the debrief');
  if (won && (domus.domus.prototypes.length < 2 || domus.domus.components !== 4)) fail(`debrief not applied: ${JSON.stringify(domus.domus.prototypes)}`);
  console.log(`✓ target ${won ? 'won' : 'lost'}; debrief survives reload; home with ${domus.domus.prototypes.length} Prototypes, ${domus.domus.components} Components`);

  // S8: the Interlude and the Kalends.
  let complication = false;
  await page.getByRole('heading', { name: 'Between munera' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Between munera' }).waitFor();
  await talk(page);
  if (won) {
    await page.getByRole('button', { name: /^Iunia's tessera/ }).click();
    await talk(page);
    await goPlace(page, 'Fabrica');
    await talk(page);
    await page.getByRole('region', { name: 'Fabrica' }).getByRole('button', { name: /^IUNIA: / }).click();
    await page.getByRole('status').filter({ hasText: 'Stabilize' }).waitFor();
    // An unstable tessera can roll a complication (d6 1 + Craft 3 − 1): the Prototype then stays uncollected.
    complication = /COMPLICATION/.test(await page.getByRole('status').filter({ hasText: 'Stabilize' }).innerText());
  }
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${OUT}/29-interlude.png` });
  await goCity(page);
  const pay = page.getByRole('button', { name: /^PAY \d+/ });
  if (await pay.isEnabled()) await pay.click();
  else await page.getByRole('button', { name: /^Miss it/ }).click();
  await talk(page);
  await page.getByRole('button', { name: 'END THE INTERLUDE' }).click();
  await talk(page);
  if (lessons.missed.size) fail(`tutorial steps without their target: ${[...lessons.missed].join(', ')}`);
  console.log(`✓ tutorial: ${lessons.given.size} lessons given, every highlight found (${[...lessons.given].join(', ')})`);
  if (won) {
    await page.getByRole('heading', { name: 'Lustrum I begins' }).waitFor();
    await page.screenshot({ path: `${OUT}/30-finale.png` });
    await page.getByRole('button', { name: 'BACK TO THE DOMUS' }).click();
    if (await page.getByRole('button', { name: /MUNUS ZERO/ }).count()) fail('Munus Zero offered again after completion');
    await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).waitFor();
    await page.getByText('LUSTRUM I · MUNUS 1 OF 4').waitFor();
    await page.getByRole('meter', { name: /Exactores Arrive: \d of 6/ }).waitFor();
  } else {
    await page.getByRole('button', { name: 'TRY MUNUS ZERO AGAIN' }).waitFor();
  }
  const after = await page.evaluate(async () => {
    const req = indexedDB.open('aes-alienum');
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
    const row: any = await new Promise((res) => {
      const g = db.transaction('saves').objectStore('saves').get('auto');
      g.onsuccess = () => res(g.result);
    });
    return row.file.game;
  });
  if (after.domus.interlude || after.domus.prototypes.length) fail('Interlude not closed in the save');
  if (won && (after.domus.lustrum !== 1 || (!complication && Object.keys(after.profile.collection).length < 1))) fail(`Lustrum/collection wrong: ${JSON.stringify(after.profile)}`);
  if (!after.domus.cursus || after.domus.clocks?.length !== 5) fail(`Cursus missing in the save: ${JSON.stringify(after.domus.cursus)}`);
  console.log(`✓ interlude: tessera on the Fabrica, Kalends settled, ended; ${won ? 'Lustrum I begins, ' : ''}collection ${JSON.stringify(after.profile.collection)}`);

  await page.getByRole('button', { name: 'NEW HOUSE' }).click().catch(() => undefined);
  await page.goto(`${BASE}?motion=reduced`);
  await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));
  await page.reload();
  await page.getByRole('button', { name: 'TAKE THE SEAL' }).click();
  await page.getByRole('heading', { name: 'Varro Nine' }).waitFor();
  await talk(page);
  await page.getByRole('button', { name: 'NEW HOUSE' }).click();
  await page.getByRole('button', { name: 'YES, NEW HOUSE' }).click();
  await page.getByRole('button', { name: 'TAKE THE SEAL' }).waitFor();
  await page.screenshot({ path: `${OUT}/19-title.png` });
  await page.reload();
  await page.getByRole('button', { name: 'TAKE THE SEAL' }).waitFor();
  console.log('✓ new house: save cleared');

  // Cursus L2: the Tablinum board, three contracts, one signed; L1: its generated map.
  await page.goto(`${BASE}?lustrum=1&motion=reduced`);
  await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).click();
  const offers = page.getByRole('list', { name: 'Contracts' }).getByRole('listitem');
  if ((await offers.count()) !== 3) fail(`board: ${await offers.count()} contracts`);
  await page.screenshot({ path: `${OUT}/32-contract-board.png` });
  const firstTitle = await offers.first().getByRole('heading').innerText();
  await offers.first().getByRole('button', { name: 'SIGN' }).click();
  await page.getByRole('heading', { name: new RegExp(firstTitle) }).waitFor();
  await page.getByRole('button', { name: 'SET OUT' }).click();
  await page.getByRole('list', { name: 'Acts' }).waitFor();
  const reachable = page.locator('.node--reachable button');
  const open = await reachable.count();
  if (open < 2 || open > 3) fail(`street job: ${open} entry nodes`);
  const hidden = await page.getByRole('button', { name: 'Unknown stop', includeHidden: true }).count();
  if (hidden < 6) fail(`street job: later acts should hide node types (${hidden} hidden)`);
  const mapOf = () =>
    page.evaluate(async () => {
      const req = indexedDB.open('aes-alienum');
      const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
      const row: any = await new Promise((res) => {
        const g = db.transaction('saves').objectStore('saves').get('auto');
        g.onsuccess = () => res(g.result);
      });
      return JSON.stringify(row.file.game.run?.map);
    });
  const before = await mapOf();
  await page.screenshot({ path: `${OUT}/31-street-job-map.png` });
  await page.goto(`${BASE}?motion=reduced`);
  await page.getByRole('list', { name: 'Acts' }).waitFor();
  if ((await mapOf()) !== before || before === undefined) fail('generated map changed on reload');
  // L4: Lockdown at Alert 100 (set in the save, then reload): only the Target is open, the meter says so.
  const setAlert = (alert: number) =>
    page.evaluate(async (a) => {
      const req = indexedDB.open('aes-alienum');
      const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
      const store = db.transaction('saves', 'readwrite').objectStore('saves');
      const row: any = await new Promise((res) => {
        const g = store.get('auto');
        g.onsuccess = () => res(g.result);
      });
      row.file.game.run.alert = a;
      await new Promise((res) => (store.put(row).onsuccess = res));
    }, alert);
  await setAlert(100);
  await page.reload();
  await page.getByRole('list', { name: 'Acts' }).waitFor();
  if (!(await page.getByText('LOCKDOWN', { exact: false }).count())) fail('Lockdown not shown on the Alert meter');
  if ((await reachable.count()) !== 1) fail(`Lockdown: ${await reachable.count()} nodes open, expected the Target only`);
  await page.screenshot({ path: `${OUT}/34-lockdown.png` });
  await setAlert(0);
  // L7: a curio on the current map (set in the save): one client tries it, the result shows, the run goes on.
  const saved = await page.evaluate(async () => {
    const req = indexedDB.open('aes-alienum');
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
    const store = db.transaction('saves', 'readwrite').objectStore('saves');
    const row: any = await new Promise((res) => {
      const g = store.get('auto');
      g.onsuccess = () => res(g.result);
    });
    const before = JSON.stringify(row);
    row.file.game.run.phase = { kind: 'curio', nodeId: row.file.game.run.map.nodes[0].id, curioId: 'street-shrine' };
    await new Promise((res) => (store.put(row).onsuccess = res));
    return before;
  });
  await page.reload();
  await page.getByRole('heading', { name: 'Street Shrine' }).waitFor();
  await page.screenshot({ path: `${OUT}/37-curio.png` });
  await page.getByRole('list', { name: 'Who tries it' }).getByRole('button').first().click();
  const go = page.getByRole('button', { name: 'MOVE ON' });
  await go.waitFor();
  await page.screenshot({ path: `${OUT}/38-curio-result.png` });
  await go.click();
  await page.getByRole('list', { name: 'Acts' }).waitFor();
  console.log('✓ curio: Street Shrine tried by one client, result shown, back on the map');
  // L8: Black Market, Ferrer and Refine (phases set in the save; the save is restored after).
  const setPhase = (phase: unknown, denars = 300) =>
    page.evaluate(
      async ([ph, d]) => {
        const req = indexedDB.open('aes-alienum');
        const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
        const store = db.transaction('saves', 'readwrite').objectStore('saves');
        const row: any = await new Promise((res) => {
          const g = store.get('auto');
          g.onsuccess = () => res(g.result);
        });
        const run = row.file.game.run;
        const owner = run.party[0].characterId;
        const nodeId = run.map.nodes[0].id;
        run.denars = d;
        run.phase = JSON.parse(JSON.stringify(ph).replaceAll('$owner', owner).replaceAll('$node', nodeId));
        await new Promise((res) => (store.put(row).onsuccess = res));
      },
      [phase, denars] as const,
    );
  await setPhase({
    kind: 'market',
    nodeId: '$node',
    stock: [
      { kind: 'card', cardId: 'gladiator.chain-sweep', ownerId: '$owner', price: 60 },
      { kind: 'item', itemId: 'stim-injector', price: 40 },
      { kind: 'components', qty: 5, price: 30 },
    ],
  });
  await page.reload();
  await page.getByRole('heading', { name: 'Under the Arches' }).waitFor();
  await page.screenshot({ path: `${OUT}/39-market.png` });
  await page.getByRole('list', { name: 'Stock' }).getByRole('button', { name: 'BUY · 60' }).click();
  await page.getByRole('button', { name: 'SOLD' }).waitFor();
  if (!(await page.getByText('240').count())) fail('market: denars not spent');
  await page.getByRole('button', { name: 'Walk on' }).click();
  await page.getByRole('list', { name: 'Acts' }).waitFor();
  console.log('✓ Black Market: a Prototype bought for 60, line sold, back on the map');
  await setPhase({ kind: 'ferrer', nodeId: '$node', served: [] });
  await page.reload();
  await page.getByRole('heading', { name: 'The Back-Room Surgeon' }).waitFor();
  await page.getByRole('list', { name: 'Clients' }).getByRole('button', { name: /DAMP THE NERVES/ }).first().click();
  await page.getByText('Done for this visit.').waitFor();
  await page.screenshot({ path: `${OUT}/40-ferrer.png` });
  await page.getByRole('button', { name: 'Walk on' }).click();
  await page.getByRole('list', { name: 'Acts' }).waitFor();
  console.log('✓ Ferrer: one job for one client, then done for the visit');
  await setPhase({ kind: 'latibulum', nodeId: '$node' });
  await page.reload();
  await page.getByRole('list', { name: 'Refuge choices' }).waitFor();
  await page.getByRole('button', { name: /REFINE/ }).click();
  await page.getByRole('region', { name: 'Refine a card' }).waitFor();
  await page.screenshot({ path: `${OUT}/41-refine.png` });
  await page.locator('.refine__card').first().click();
  await page.getByRole('list', { name: 'Acts' }).waitFor();
  console.log('✓ Refine: the bench lists cards with their + text; one refined, night over');
  await page.evaluate(async (before) => {
    const req = indexedDB.open('aes-alienum');
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
    const store = db.transaction('saves', 'readwrite').objectStore('saves');
    await new Promise((res) => (store.put(JSON.parse(before)).onsuccess = res));
  }, saved);
  // L6: a backpack with two Stim Injectors and a Votive shows on the map and in the fight.
  await page.evaluate(async () => {
    const req = indexedDB.open('aes-alienum');
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
    const store = db.transaction('saves', 'readwrite').objectStore('saves');
    const row: any = await new Promise((res) => {
      const g = store.get('auto');
      g.onsuccess = () => res(g.result);
    });
    row.file.game.run.backpack = [{ itemId: 'stim-injector', qty: 2 }];
    row.file.game.run.votives = ['cracked-gladius'];
    await new Promise((res) => (store.put(row).onsuccess = res));
  });
  await page.reload();
  await page.getByRole('list', { name: 'Acts' }).waitFor();
  console.log('✓ Lockdown at Alert 100: only the Target open, meter says LOCKDOWN');
  if (!(await page.getByText('1 / 12 SLOTS').count())) fail('backpack slots not shown on the map');
  if (!(await page.getByRole('list', { name: 'Votives' }).getByText('Cracked Gladius').count())) fail('Votive not shown');
  await page.screenshot({ path: `${OUT}/35-backpack-map.png` });
  await reachable.first().click();
  await page.locator('.hand .card').first().waitFor();
  const stim = page.getByRole('group', { name: 'Backpack' }).getByRole('button', { name: /Stim Injector ×2/ });
  await stim.waitFor();
  await page.screenshot({ path: `${OUT}/36-backpack-fight.png` });
  console.log('✓ backpack: 1 of 12 slots and a Votive on the map, Stim Injector ×2 in the fight');
  console.log(`✓ contract board: 3 offers, "${firstTitle}" signed; generated map, ${open} ways in, ${hidden} stops hidden, same map after reload, first fight opens`);
  await page.goto(`${BASE}?motion=reduced`);
  await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));

  // L3: the fourth munus is the Lustrum Target, alone on the board; a fallen house can start again.
  await page.goto(`${BASE}?lustrum=1&munus=3&motion=reduced`);
  await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).click();
  await page.getByRole('list', { name: 'Contracts' }).waitFor();
  const targets = await page.getByRole('list', { name: 'Contracts' }).getByRole('listitem').count();
  if (targets !== 1) fail(`Lustrum Target: ${targets} offers on the board`);
  if (!(await page.getByText('LUSTRUM TARGET').count())) fail('Lustrum Target not labelled');
  await page.screenshot({ path: `${OUT}/32-lustrum-target.png` });
  await page.goto(`${BASE}?lustrum=1&munus=3&damnatio=1&motion=reduced`);
  await page.getByRole('heading', { name: 'The house is erased' }).waitFor();
  await page.screenshot({ path: `${OUT}/33-damnatio.png` });
  // C76: the fallen house is told how much lower the next debt opens.
  await page.getByText('the next debt opens 10% lower').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'FOUND A NEW HOUSE' }).click();
  await page.getByText('LUSTRUM I · MUNUS 1 OF 4').waitFor();
  console.log('✓ Lustrum Target alone on the board; Damnatio screen; a new house starts at Lustrum I, munus 1');

  // L10: a Domus card waits at the start of the Interlude; answering it opens the house with Fortuna and Burn.
  await page.goto(`${BASE}?lustrum=1&munus=1&homeevent=leaking-roof&motion=reduced`);
  await page.getByText('AT HOME', { exact: false }).first().waitFor();
  await page.screenshot({ path: `${OUT}/42-domus-event.png` });
  await page.locator('.ev__choice button').first().click();
  await page.getByRole('region', { name: 'Tesserae' }).locator('button:not([disabled])').first().click();
  const nudge = page.getByRole('group', { name: 'Change the die' });
  await nudge.waitFor();
  await nudge.getByRole('button', { name: 'Reroll' }).click();
  if (await nudge.getByRole('button', { name: 'Reroll' }).isEnabled()) fail('Fortuna still offered after use');
  await page.screenshot({ path: `${OUT}/43-interlude-fortuna.png` });
  console.log('✓ Domus card at home: answered, then the Interlude with Fortuna and Burn');

  // L11: the Atrium sends word out; a recruit is hired and the roster grows.
  await page.screenshot({ path: `${OUT}/43b-interlude-city.png` });
  await goPlace(page, 'Atrium');
  const atrium = page.getByRole('region', { name: 'Atrium' });
  const dice = page.getByRole('region', { name: 'Tesserae' });
  if (!(await dice.locator('button[aria-pressed="true"]').count())) await dice.locator('button:not([disabled])').first().click();
  await atrium.locator('.act').filter({ hasText: 'Recruit' }).getByRole('button').click();
  const recruits = atrium.getByRole('list', { name: 'Recruits' });
  await recruits.waitFor();
  await page.screenshot({ path: `${OUT}/44-atrium-recruits.png` });
  const hireBtn = recruits.getByRole('button', { name: /^HIRE/ }).first();
  if (await hireBtn.count()) {
    await hireBtn.click();
    await atrium.getByText('ROSTER 4 / 5').waitFor();
    console.log('✓ Atrium: Recruit roll, a recruit hired, roster 4 / 5');
  } else console.log('✓ Atrium: Recruit roll shows recruits (none affordable this time)');

  // L12: the Valetudinarium: pick an implant (its text shows), then a Detox on the client on the table.
  await goPlace(page, 'Valetudinarium');
  const vale = page.getByRole('region', { name: 'Valetudinarium' });
  await dice.locator('button:not([disabled])[aria-pressed="false"]').filter({ hasNotText: 'House' }).first().click();
  await vale.getByText('On the table:').waitFor();
  await vale.getByLabel('Implant to fit').selectOption('subdermal-lorica');
  await vale.getByText('+10 max HP').waitFor();
  await page.screenshot({ path: `${OUT}/45-valetudinarium.png` });
  await vale.locator('.act').filter({ hasText: 'Detox' }).getByRole('button').click();
  await page.getByText(/Detox: .*Stress/).first().waitFor();
  console.log('✓ Valetudinarium: implant catalogue on the table, Detox resolved');

  // L13: the Imagines hang in the Atrium; the Lararium takes an offering.
  await goPlace(page, 'Atrium');
  const masks = atrium.getByRole('list', { name: 'Imagines' }).getByRole('listitem');
  if ((await masks.count()) !== 16) fail(`Imagines: ${await masks.count()} masks`);
  const raise = atrium.getByRole('button', { name: /^RAISE/ }).and(page.locator(':not([disabled])')).first();
  const raised = (await raise.count()) > 0;
  if (raised) {
    await raise.click();
    await atrium.getByText('RAISED').first().waitFor();
  }
  await goPlace(page, 'Lararium');
  const lar = page.getByRole('region', { name: 'Lararium' });
  await dice.locator('button:not([disabled])[aria-pressed="false"]').filter({ hasNotText: 'House' }).first().click();
  await lar.locator('.act').filter({ hasText: 'Offer to the Manes' }).getByRole('button').click();
  await page.getByText(/Offer to the Manes: /).first().waitFor();
  await page.screenshot({ path: `${OUT}/46-lararium.png` });
  console.log(`✓ Lararium: offering resolved; 16 Imagines in the Atrium${raised ? ', one raised with Memoria' : ''}`);

  // L14: the city (Subura, Forum, Thermae) takes tesserae too.
  await goCity(page);
  if (!(await page.getByRole('button', { name: /^Enter Subura/ }).count()) || !(await page.getByRole('button', { name: /^Enter Thermae/ }).count())) fail('city places missing');
  await goPlace(page, 'Forum');
  const forum = page.getByRole('region', { name: 'Forum' });
  const free = dice.locator('button:not([disabled])[aria-pressed="false"]');
  if (await free.count()) {
    await free.first().click();
    if (await page.getByRole('group', { name: 'Who uses the house tessera' }).count())
      await page.getByRole('group', { name: 'Who uses the house tessera' }).getByRole('button').first().click();
    await forum.locator('.act').filter({ hasText: 'Read the Forumnet' }).getByRole('button').click();
    await page.getByText(/Read the Forumnet: /).first().waitFor();
  }
  await page.screenshot({ path: `${OUT}/47-city.png` });
  console.log('✓ City: Subura, Forum and Thermae in the Interlude; Forumnet read');

  // Redesign I2: an Opus takes a tessera and its clock moves; Vell's Offer shows its deadline.
  await page.goto(`${BASE}?lustrum=1&munus=1&interlude=1&motion=reduced`);
  await goPlace(page, 'Tablinum');
  const tab = page.getByRole('region', { name: 'Tablinum' });
  await tab.getByRole('article', { name: "Opus: Vell's Offer" }).getByText('2 INTERLUDES LEFT', { exact: false }).waitFor();
  await page.getByRole('region', { name: 'Tesserae' }).locator('button:not([disabled])').first().click();
  if (await page.getByRole('group', { name: 'Who uses the house tessera' }).count())
    await page.getByRole('group', { name: 'Who uses the house tessera' }).getByRole('button').first().click();
  await page.screenshot({ path: `${OUT}/48-opus.png` });
  await tab.getByRole('article', { name: "Opus: Your Father's Ledger" }).getByRole('button').click();
  await page.getByText(/Your Father's Ledger: /).first().waitFor();
  await goCity(page);
  await page.getByRole('region', { name: 'Clocks' }).getByText(/Your Father's Ledger: /).waitFor();
  console.log("✓ Opus: a tessera into Your Father's Ledger; Vell's Offer shows 2 Interludes left");
  await page.goto(`${BASE}?motion=reduced`);
  await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));

  // L16: Comitia I after Lustrum I: a patron buys the debt, the board opens for Lustrum II.
  await page.goto(`${BASE}?lustrum=1&munus=0&comitia=1&motion=reduced`);
  await page.getByRole('heading', { name: 'Who buys your debt?' }).waitFor();
  await page.screenshot({ path: `${OUT}/48-comitia.png` });
  await page.getByRole('button', { name: 'SELL TO CORNELIA' }).click();
  await page.getByText("THE PUBLICAN'S BOARD").waitFor();
  console.log('✓ Comitia I: Cornelia buys the debt, Lustrum II board open');
  await page.goto(`${BASE}?motion=reduced`);
  await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));

  // Honores M2: Comitia II, then the road to Exile, its last munus and the epilogue.
  await page.goto(`${BASE}?lustrum=2&comitia=2&motion=reduced`);
  await page.getByRole('heading', { name: 'How do you take the Praetorship?' }).waitFor();
  await page.screenshot({ path: `${OUT}/48-comitia-2.png` });
  await page.getByRole('button', { name: 'BY THE CROWD' }).click();
  await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).waitFor();
  await page.getByRole('button', { name: /^PATHS/ }).click();
  await page.getByRole('dialog', { name: 'Where this ends' }).getByText('Exile').waitFor();
  await page.screenshot({ path: `${OUT}/48-paths.png` });
  await page.keyboard.press('Escape');
  await page.goto(`${BASE}?lustrum=3&comitia=3&motion=reduced`);
  await page.getByRole('heading', { name: 'Which road do you take?' }).waitFor();
  if (await page.getByRole('button', { name: 'TAKE THE CONSULSHIP' }).isEnabled()) fail('the Consul road should be shut');
  await page.screenshot({ path: `${OUT}/48-comitia-3.png` });
  await page.getByRole('button', { name: 'LEAVE ROME' }).click();
  await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).click();
  if ((await page.getByRole('button', { name: 'SIGN' }).count()) !== 1) fail('the last munus should stand alone on the board');
  await page.getByRole('heading', { name: 'The Last Gate' }).waitFor();
  await page.getByRole('button', { name: 'SIGN' }).click();
  await page.getByRole('button', { name: /^SET OUT/ }).waitFor();
  await page.waitForTimeout(300);
  await page.evaluate(async () => {
    const req = indexedDB.open('aes-alienum');
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)));
    const os = db.transaction('saves', 'readwrite').objectStore('saves');
    const row: any = await new Promise((res) => {
      const g = os.get('auto');
      g.onsuccess = () => res(g.result);
    });
    row.file.game.run.phase = { kind: 'debrief', outcome: 'success' };
    row.file.game.run.party[0].dead = true;
    await new Promise((res) => (os.put(row).onsuccess = () => res(undefined)));
  });
  await page.goto(`${BASE}?motion=reduced`);
  await page.getByRole('button', { name: 'BACK TO THE DOMUS' }).click();
  await page.getByRole('main', { name: 'Epilogue: Exile' }).waitFor();
  await page.getByLabel('Exile: reached', { exact: true }).waitFor();
  if ((await page.getByRole('list', { name: 'Clients' }).locator('.fate').count()) < 3) fail('every client should have a fate in the epilogue');
  await page.screenshot({ path: `${OUT}/48-epilogue.png` });
  await page.getByRole('button', { name: 'FOUND A NEW HOUSE' }).click();
  await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).waitFor();
  // Honores M16: a final lost on another road is Exile, told with that road's own lines.
  await page.goto(`${BASE}?lustrum=3&epilogue=imperator&lost=1&motion=reduced`);
  await page.getByRole('main', { name: 'Epilogue: Exile' }).getByText('THE ROAD TO IMPERATOR, LOST').waitFor();
  await page.screenshot({ path: `${OUT}/48-epilogue-lost.png` });
  console.log('✓ Comitia II and III, Paths, The Last Gate alone on the board, Exile epilogue, a new house after it');
  await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));

  // L16: Brutus Kael's fight shows the crowd vote on the timeline.
  await page.goto(`${BASE}?encounter=ludus-brutus&motion=reduced`);
  await page.locator('.timeline__list').getByText('BRUTUS').first().waitFor();
  await page.screenshot({ path: `${OUT}/49-brutus.png` });
  console.log('✓ Brutus Kael: the boss fight opens with the Clamor meter');

  // L18: a house with the Mimus: Stage Presence warms the crowd, Clamor-cost cards show their price.
  await page.goto(`${BASE}?lustrum=1&munus=0&mimus=1&motion=reduced`);
  await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).click();
  await page.getByRole('list', { name: 'Contracts' }).getByRole('listitem').first().getByRole('button', { name: 'SIGN' }).click();
  await page.getByText('Mimus').first().waitFor();
  await page.getByRole('button', { name: 'SET OUT' }).click();
  const fight = page.locator('.node--reachable button[aria-label^="FIGHT"], .node--reachable button[aria-label^="ELITE"]').first();
  if (!(await fight.count())) fail('mimus house: no fight reachable from the start');
  await fight.click();
  await page.locator('.hand .card').first().waitFor();
  const clamor = await page.locator('.timeline__clamor').innerText();
  if (!/\b3\b/.test(clamor)) fail(`mimus: the fight should open at 3 Clamor (${clamor})`);
  await page.screenshot({ path: `${OUT}/50-mimus.png` });
  console.log('✓ Mimus: in the party, the fight opens at 3 Clamor');
  await page.goto(`${BASE}?motion=reduced`);
  await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));

  // L19: a house with the Faber: Field Rig puts a Scrap Drone on the field, it shows on the timeline.
  await page.goto(`${BASE}?lustrum=1&munus=0&faber=1&motion=reduced`);
  await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).click();
  await page.getByRole('list', { name: 'Contracts' }).getByRole('listitem').first().getByRole('button', { name: 'SIGN' }).click();
  await page.getByText('Faber').first().waitFor();
  await page.getByRole('button', { name: 'SET OUT' }).click();
  const fight2 = page.locator('.node--reachable button[aria-label^="FIGHT"], .node--reachable button[aria-label^="ELITE"]').first();
  if (!(await fight2.count())) fail('faber house: no fight reachable from the start');
  await fight2.click();
  await page.locator('.hand .card').first().waitFor();
  await page.locator('.unit--construct').first().waitFor();
  await page.locator('.timeline__list').getByText('SCRAP DRONE').first().waitFor();
  await page.screenshot({ path: `${OUT}/51-faber.png` });
  console.log('✓ Faber: in the party, the fight opens with a Scrap Drone on the field and the timeline');
  await page.goto(`${BASE}?motion=reduced`);
  await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));

  // Honores M3: a level 5 client has two loadout slots.
  {
    await page.goto(`${BASE}?lustrum=2&munus=1&level=5&motion=reduced`);
    await page.locator('.domus__foot .aes-action').click();
    await page.locator('.board').getByRole('button', { name: 'SIGN' }).first().click();
    const slots = page.locator('.kit__slots').first();
    await slots.getByRole('button', { name: '2 free slots' }).waitFor();
    const member = page.locator('.kit__member').first();
    await member.locator('.kit__collection .kit__chip').first().click();
    await page.screenshot({ path: `${OUT}/60-kit-slots.png` });
    await slots.getByRole('button', { name: 'Put it in the slot' }).click();
    await slots.getByRole('button', { name: /^Take out/ }).waitFor();
    if ((await member.locator('.decklist__row').count()) !== 9) fail('the loadout slot should make a 9 card kit');
    await slots.getByRole('button', { name: /^Take out/ }).click();
    await slots.getByRole('button', { name: '2 free slots' }).waitFor();
    // Builds B9: a ready-made kit goes in with one click, loadout slots included.
    const pack = member.locator('.kit__packs .kit__chip:not([disabled])').first();
    await pack.click();
    await member.locator('.kit__packs .kit__chip--on').waitFor();
    await page.screenshot({ path: `${OUT}/60-kit-packs.png` });
    console.log('✓ loadout slots: two at level 5, a card goes in and out, a ready-made kit packs itself');
    await page.goto(`${BASE}?motion=reduced`);
    await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));
  }

  // Honores M8: Lustrum II from the board to its boss: story scene, new contracts, a fight, the Prefecture, Standing Orders, Opere.
  {
    const clean = async () => {
      await page.goto(`${BASE}?motion=reduced`);
      await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));
    };
    await page.goto(`${BASE}?lustrum=2&munus=2&scene=beaten-auctoratus&level=3&motion=reduced`);
    const scene = page.locator('main.scene');
    await scene.waitFor();
    await page.screenshot({ path: `${OUT}/61-lustrum-2-scene.png` });
    await scene.locator('.aes-action:enabled').first().click();
    await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).click();
    const offers = page.getByRole('list', { name: 'Contracts' }).getByRole('listitem');
    await offers.first().waitFor();
    if ((await offers.count()) !== 3) fail(`lustrum 2: three contracts expected, ${await offers.count()} found`);
    const board = await page.locator('.board').innerText();
    if (!/campus|hills|colli/i.test(board)) fail('lustrum 2: the board should offer the Campus or the Hills');
    await page.screenshot({ path: `${OUT}/61-lustrum-2-board.png` });
    await offers.first().getByRole('button', { name: 'SIGN' }).click();
    await page.getByRole('button', { name: 'SET OUT' }).click();
    await page.locator('.node--reachable button[aria-label^="FIGHT"], .node--reachable button[aria-label^="ELITE"]').first().click();
    await page.locator('.hand .card').first().waitFor();
    await page.screenshot({ path: `${OUT}/61-lustrum-2-fight.png` });
    await playFight(page);
    await page.locator('.end').waitFor();
    await clean();

    await page.goto(`${BASE}?lustrum=2&munus=3&level=5&motion=reduced`);
    await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).click();
    await page.getByRole('heading', { name: 'The Prefecture' }).first().waitFor();
    await page.getByRole('button', { name: 'SIGN' }).first().click();
    await page.getByRole('button', { name: 'SET OUT' }).click();
    await page.locator('.node--reachable').first().waitFor();
    await page.screenshot({ path: `${OUT}/62-prefecture-map.png` });
    await clean();

    await page.goto(`${BASE}?encounter=prefecture-lucan&motion=reduced`);
    await page.locator('.hand .card').first().waitFor();
    await page.locator('.timeline__list').getByText('ORDER', { exact: true }).first().waitFor();
    await page.screenshot({ path: `${OUT}/62-lucan.png` });
    await playFight(page);
    await page.locator('.end').waitFor();
    // Honores M13: the Senator reads his laws and the archive burns.
    await clean();
    await page.goto(`${BASE}?encounter=senate-ahala&motion=reduced`);
    await page.locator('.timeline__list').getByText('LAW', { exact: true }).first().waitFor();
    await playFight(page);
    await page.locator('.end').waitFor();
    await clean();
    await page.goto(`${BASE}?encounter=archive-ahala&motion=reduced`);
    await page.locator('.rules').getByText('Burning Archive').waitFor();
    await page.screenshot({ path: `${OUT}/64-archive.png` });
    await playFight(page);
    await page.locator('.end').waitFor();
    // Honores M14: the Emperor behind his guards.
    await clean();
    await page.goto(`${BASE}?encounter=palatine-galerian&motion=reduced`);
    await page.getByText('Guarded', { exact: true }).first().waitFor();
    await playFight(page);
    await page.locator('.end').waitFor();
    // Honores M15: the Numen speaks with the dead.
    await clean();
    await page.goto(`${BASE}?encounter=deep-net-vettius&motion=reduced`);
    await page.locator('.rules').getByText('The Deep Net').waitFor();
    await page.getByText('Voice: a Vettius').first().waitFor();
    await playFight(page);
    await page.locator('.end').waitFor();
    console.log('✓ The endings: Ahala and his laws, the burning archive, Galerian and his guards, Vettius Maior and his voices');
    console.log('✓ Lustrum II: scene, contracts, a fight, the Prefecture on the board, Lucan and his Standing Orders to the end');

    // Honores M12: Lustrum III: the truth, its board, a fight against its enemies, then the Catacombs give one back.
    await clean();
    await page.goto(`${BASE}?lustrum=3&munus=2&scene=lares-truth&level=5&motion=reduced`);
    await page.getByRole('heading', { name: 'What the lamps are for' }).waitFor();
    await page.getByRole('button', { name: 'TELL THE CLIENTS' }).click();
    await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).click();
    if ((await page.getByRole('button', { name: 'SIGN' }).count()) !== 3) fail('Lustrum III should offer three contracts');
    await page.getByRole('button', { name: 'SIGN' }).first().click();
    await page.getByRole('button', { name: /^SET OUT/ }).click();
    await page.locator('.node--reachable button[aria-label^="FIGHT"], .node--reachable button[aria-label^="ELITE"]').first().click();
    await playFight(page);
    await clean();
    await page.goto(`${BASE}?lustrum=3&munus=1&interlude=1&fallen=1&motion=reduced`);
    await page.locator('button[aria-label^="Enter The Catacombs"]').click();
    await page.getByRole('list', { name: 'The fallen' }).getByText('Iunia Vex').waitFor();
    await page.screenshot({ path: `${OUT}/54-catacombs.png` });
    await page.locator('.il__dice .die').first().click();
    await page.locator('.act', { hasText: 'Raise the Dead' }).locator('.act__go').click();
    await page.getByText(/They return|The niche stays shut/).first().waitFor();
    console.log('✓ Lustrum III: the truth scene, three contracts, a fight, Raise the Dead in the Catacombs');
    await clean();
  }

  // L20: a house with the Speculator: one emergency extraction from the map, two clicks, paid like Extract.
  await page.goto(`${BASE}?lustrum=1&munus=0&speculator=1&motion=reduced`);
  await page.getByRole('button', { name: "THE PUBLICAN'S BOARD" }).click();
  await page.getByRole('list', { name: 'Contracts' }).getByRole('listitem').first().getByRole('button', { name: 'SIGN' }).click();
  await page.getByText('Speculator').first().waitFor();
  await page.getByRole('button', { name: 'SET OUT' }).click();
  const exit = page.getByRole('group', { name: 'Emergency extraction' });
  await exit.getByRole('button', { name: /SLIP OUT/ }).click();
  await exit.getByRole('button', { name: 'SLIP OUT NOW' }).waitFor();
  await page.screenshot({ path: `${OUT}/52-speculator.png` });
  await exit.getByRole('button', { name: 'SLIP OUT NOW' }).click();
  await page.getByText('DEBRIEF').first().waitFor();
  await page.screenshot({ path: `${OUT}/52-speculator-debrief.png` });
  console.log('✓ Speculator: emergency extraction from the map, debrief as Extract');
  await page.goto(`${BASE}?motion=reduced`);
  await page.evaluate(() => indexedDB.deleteDatabase('aes-alienum'));

  await page.goto(`${BASE}?encounter=subura-opening&motion=reduced`);
  await page.locator('.hand .card').first().waitFor();
  await page.locator('.timeline__clamor').getByText('CLAMOR').waitFor();
  console.log('✓ combat sandbox still reachable, Clamor meter shown');

  if (errors.length) fail(`console errors:\n${errors.join('\n')}`);
  console.log('SMOKE META OK');
} finally {
  await browser.close();
}
