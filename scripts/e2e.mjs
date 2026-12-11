// End-to-end check in a headless Chromium against the production build (vite preview).
// Usage: CHROMIUM_PATH=/path/to/chromium node scripts/e2e.mjs [baseUrl]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] || 'http://localhost:4173';
const shots = new URL('../test-results/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });

let server = null;
if (!process.argv[2]) {
  server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
}

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--no-sandbox', '--disable-gpu', '--use-angle=swiftshader'],
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: false });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

async function square(sq, orientation = 'w') {
  const box = await page.locator('cg-board').boundingBox();
  const file = sq.charCodeAt(0) - 97;
  const rank = Number(sq[1]) - 1;
  const size = box.width / 8;
  const col = orientation === 'w' ? file : 7 - file;
  const row = orientation === 'w' ? 7 - rank : rank;
  return { x: box.x + col * size + size / 2, y: box.y + row * size + size / 2 };
}
async function move(from, to, orientation = 'w', after = 250) {
  const a = await square(from, orientation);
  const b = await square(to, orientation);
  await page.mouse.click(a.x, a.y);
  await page.waitForTimeout(after < 250 ? 30 : 120);
  await page.mouse.click(b.x, b.y);
  await page.waitForTimeout(after);
}

try {
  // 1. App loads
  await page.goto(base);
  await page.waitForFunction(() => window.__avangReady === true, null, { timeout: 15000 });
  const cards = await page.locator('.card').count();
  check('app loads with 3 starter repertoires', cards === 3, `${cards} cards`);
  await page.screenshot({ path: shots + '01-home.png' });

  // 2. Service worker precaches everything (incl. engine wasm)
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async () => {
    const keys = await caches.keys();
    for (const k of keys) {
      const c = await caches.open(k);
      const reqs = await c.keys();
      if (reqs.some((r) => r.url.includes('stockfish-19-lite-single.wasm'))) return true;
    }
    return false;
  }, null, { timeout: 30000 });
  check('service worker cached the engine and app files', true);
  await page.reload();
  await page.waitForFunction(() => window.__avangReady === true);
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  check('page is controlled by the service worker', controlled);

  // 3. Stockfish answers
  const best = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const w = new Worker('/engine/stockfish-19-lite-single.js');
        const t = setTimeout(() => reject(new Error('timeout')), 20000);
        w.onmessage = (e) => {
          if (String(e.data).startsWith('bestmove')) {
            clearTimeout(t);
            resolve(String(e.data));
            w.terminate();
          }
        };
        ['uci', 'isready', 'position fen r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', 'go depth 10'].forEach((c) => w.postMessage(c));
      }),
  );
  check('Stockfish answers in the browser', /^bestmove [a-h][1-8][a-h][1-8]/.test(best), best);

  // 4. Learn flow: first white repertoire, first move e4
  await page.locator('.card').first().getByRole('button', { name: 'Õpi uusi' }).click();
  const previewWhy = await page.locator('.why').first().innerText().catch(() => '');
  check('the preview explains why the move is played', /keskvälja/.test(previewWhy), previewWhy);
  await page.getByRole('button', { name: 'Nüüd ise' }).click();
  await page.waitForTimeout(400);
  await move('d2', 'd4'); // wrong on purpose
  const wrongText = await page.locator('.panel p').first().innerText();
  check('a wrong move is caught and the right one shown', wrongText.includes('e4'), wrongText);
  await move('e2', 'e4');
  const why = await page.locator('.why').first().innerText().catch(() => '');
  check('a correct move comes with an explanation', why.length > 10, why);
  await page.waitForTimeout(900); // opponent replies
  const fen1 = await page.locator('.moves').innerText();
  check('correct move accepted and opponent replied', /e4/.test(fen1) && /e5/.test(fen1), fen1.replace(/\s+/g, ' '));
  await move('g1', 'f3');
  await page.waitForTimeout(900);
  await page.screenshot({ path: shots + '02-drill.png' });
  const fb = await page.locator('.panel p').first().innerText();
  check('second move graded', /Õige|Sinu käik/.test(fb), fb);

  // 5. Progress survives a reload
  await page.reload();
  await page.waitForFunction(() => window.__avangReady === true);
  const learnedText = await page.locator('.card').first().innerText();
  check('progress is saved (IndexedDB) across reloads', /[1-9]\d*\/\d+ käiku õpitud/.test(learnedText), learnedText.split('\n')[1]);
  check('daily streak counts today', /Päevi järjest: 1/.test(await page.locator('.daystats').innerText()));

  // 5b. Mistakes drill: the move missed above comes back
  const fixBtn = page.getByRole('button', { name: /Paranda vigu/ });
  check('home offers the mistakes drill', await fixBtn.isVisible());
  await fixBtn.click();
  await page.waitForTimeout(500);
  const top = await page.locator('.topbar').innerText();
  check('mistakes drill opens the missed line', /Vigade parandus/.test(top), top.replace(/\s+/g, ' '));
  await move('e2', 'e4');
  check('mistakes drill accepts the fixed move', /Õige/.test(await page.locator('.panel p').first().innerText()));
  await page.getByRole('button', { name: '‹ Tagasi' }).click();

  // 6. Offline: reload with network off, app and engine still work
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__avangReady === true, null, { timeout: 15000 });
  check('app opens offline', (await page.locator('.card').count()) === 3);
  await page.locator('.card').first().getByRole('button', { name: 'Mängi' }).click();
  await page.waitForTimeout(300);
  // play out of the repertoire so the engine must answer: 1.a3, and queue 2.h3 as a premove
  await move('a2', 'a3', 'w', 30);
  const h2 = await square('h2');
  const h3 = await square('h3');
  await page.mouse.click(h2.x, h2.y);
  await page.waitForTimeout(30);
  await page.mouse.click(h3.x, h3.y);
  await page.waitForTimeout(60);
  const premoveShown = (await page.locator('cg-board square.current-premove').count()) > 0;
  await page.waitForFunction(() => document.querySelectorAll('.moves .mv').length >= 3, null, { timeout: 20000 });
  const playMoves = await page.locator('.moves').innerText();
  check('Stockfish plays offline (out of book)', true, playMoves.replace(/\s+/g, ' '));
  check('a premove is queued while the bot thinks and played right after', premoveShown && /h3/.test(playMoves), `queued=${premoveShown}`);
  await page.screenshot({ path: shots + '03-play-offline.png' });

  // 6b. Move list browsing
  await page.getByRole('button', { name: 'Eelmine käik' }).click();
  const browseText = await page.locator('.panel p').first().innerText();
  check('you can step back through the game', /varasemat seisu/.test(browseText), browseText);
  await page.getByRole('button', { name: 'Praegune seis' }).click();
  await page.waitForTimeout(1500);

  // 6c. Resign and review (engine analysis works offline too)
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Loobu' }).click();
  await page.getByRole('button', { name: 'Analüüsi mängu' }).click();
  await page.waitForSelector('.stats', { timeout: 60000 });
  const rev = await page.locator('.panel').innerText();
  check('after-game review runs and says where you left the repertoire', /lahkusid repertuaarist/.test(rev) && /suurt viga/.test(rev), rev.split('\n')[0]);
  await page.screenshot({ path: shots + '05-review.png' });

  // 7. New game from the repertoire: book reply follows weights
  await page.getByRole('button', { name: 'Uus mäng' }).click();
  await move('e2', 'e4');
  await page.waitForFunction(() => document.querySelectorAll('.moves .mv').length >= 2, null, { timeout: 20000 });
  const note = await page.locator('.panel p').last().innerText();
  check('bot picks a repertoire reply by frequency', /repertuaarist/.test(note), note);
  await context.setOffline(false);
  await page.getByRole('button', { name: '‹ Tagasi' }).click();

  // 7b. Promotion picker (repertoire editor lets you play both sides)
  await page.locator('.card').first().getByRole('button', { name: 'Liinid' }).click();
  await page.getByRole('button', { name: '+ Lisa liin' }).click();
  for (const [a, b] of [['a2', 'a4'], ['b7', 'b5'], ['a4', 'b5'], ['a7', 'a6'], ['b5', 'a6'], ['c8', 'b7'], ['a6', 'b7'], ['b8', 'c6'], ['b7', 'a8']]) await move(a, b);
  const pickerUp = await page.locator('.promo').isVisible();
  await page.screenshot({ path: shots + '06-promotion.png' });
  await page.getByRole('button', { name: 'knight' }).click();
  await page.waitForTimeout(300);
  const promoMoves = await page.locator('.moves').innerText();
  check('promotion picker appears and the chosen piece is used', pickerUp && /bxa8=N/.test(promoMoves), promoMoves.replace(/\s+/g, ' ').slice(-30));
  await page.getByRole('button', { name: '‹ Loobu' }).click();
  await page.getByRole('button', { name: '‹ Avaleht' }).click();

  // 7c. Black repertoire: board from black's side, explanation in the line viewer
  await page.locator('.card').nth(1).getByRole('button', { name: 'Liinid' }).click();
  await page.locator('.lines li').first().click();
  const orientationBlack = await page.waitForSelector('.cg-wrap.orientation-black', { timeout: 5000 }).then(() => 1).catch(() => 0);
  check('black repertoire shows the board from black', orientationBlack === 1);
  await page.locator('.moves .mv').nth(1).click();
  await page.waitForTimeout(400); // let the pieces finish sliding
  const caroWhy = await page.locator('.why').innerText();
  check('line viewer shows why 1...c6 is played', /d5/.test(caroWhy), caroWhy);
  await page.screenshot({ path: shots + '07-black-line.png' });
  await page.getByRole('button', { name: '‹ Liinid' }).click();
  await page.getByRole('button', { name: '‹ Avaleht' }).click();

  // 8. Settings page
  await page.getByRole('button', { name: 'Seaded ja varukoopia' }).click();
  const settingsOk = await page.getByText('Tee varukoopia').isVisible();
  check('settings with backup button render', settingsOk);
  await page.screenshot({ path: shots + '04-settings.png' });

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('e2e run finished', false, String(e));
  await page.screenshot({ path: shots + 'error.png' }).catch(() => {});
} finally {
  await browser.close();
  server?.kill();
}
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `${failed} check(s) failed` : 'all e2e checks passed');
process.exit(failed ? 1 : 0);
