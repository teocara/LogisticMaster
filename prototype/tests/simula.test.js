import {test, before, after, beforeEach, afterEach} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)('playwright');
const ROOT = new URL('../', import.meta.url);
const TYPES = {html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2'};
let server, browser, base, page, errors;
before(async () => {
  server = http.createServer(async (req, res) => {
    const p = new URL(req.url, 'http://x').pathname.slice(1);
    try { const b = await readFile(new URL(p, ROOT)); res.writeHead(200, {'content-type': TYPES[p.split('.').pop()]}).end(b); } catch { res.writeHead(404).end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/simula.html`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });
beforeEach(async () => { errors = []; page = await browser.newPage({viewport: {width: 360, height: 740}}); page.setDefaultTimeout(4000); page.on('pageerror', e => errors.push(e.message)); });
afterEach(async () => { await page.close(); assert.deepEqual(errors, []); });
const text = async s => (await page.locator(s).innerText()).replace(/\s+/g, ' ');
const phase = p => page.waitForSelector(`main[data-fase="${p}"]`).then(() => page.waitForTimeout(430));
const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 360);
async function open(id = '') { await page.goto(`${base}?storia=${id}`); await page.click('[data-do=prova]'); await phase('start'); }
async function toCrash(id) { await open(id); await page.click('text=Inizia i dieci anni'); await phase('run'); await page.click('[data-do=salta]'); await phase('crash'); }
async function finish() { await phase('run'); await page.click('[data-do=salta]'); await phase('end'); }

test('keep investing through a recovery', async () => {
  await toCrash('ripresa'); await fits();
  assert.match(await text('main'), /crollato del 40%/); assert.match(await text('main'), /Hai versato 3\.100 €/); assert.match(await text('main'), /in meno di quanto hai versato/);
  await page.click('[data-crash=keep]'); await finish(); await fits();
  assert.match(await text('h1'), /in più/); assert.match(await text('#scelte .mine'), /Continuare a investire \(la tua scelta\)/);
  assert.equal(await page.locator('#storie .pot').count(), 4); assert.equal(await page.locator('#storie .loss').count(), 2);
});
test('a long decline ends in a loss and says so', async () => {
  await toCrash('discesa'); await page.click('[data-crash=keep]'); await finish();
  assert.match(await text('h1'), /Hai perso/); assert.match(await text('main'), /sarebbe finita meglio: lasciare tutto sul conto/);
});
test('selling and coming back is shown as its own choice', async () => {
  await toCrash('ripresa'); await page.click('[data-crash=sell]'); await phase('run'); await page.click('[data-do=salta]'); await phase('later');
  assert.match(await text('main'), /Il mercato è salito|mercato è salito/i);
  await page.click('[data-later=resume]'); await finish();
  assert.match(await text('#scelte .mine'), /Vendere e poi rientrare \(la tua scelta\)/);
});
test('double tap does not decide in the crash', async () => {
  await open('ripresa'); await page.click('text=Inizia i dieci anni'); await phase('run');
  const b = await page.locator('[data-do=salta]').boundingBox();
  await page.mouse.click(b.x + 50, b.y + 20); await page.waitForTimeout(120); await page.mouse.click(b.x + 50, b.y + 20);
  await page.waitForTimeout(500); assert.equal(await page.locator('main').getAttribute('data-fase'), 'crash');
});
test('time runs by itself', async () => {
  await open('ripresa'); await page.click('text=Inizia i dieci anni');
  await page.waitForFunction(() => document.querySelector('h1').textContent === 'Dopo 1 anno');
});
test('reduced motion waits for the person', async () => {
  await page.emulateMedia({reducedMotion: 'reduce'}); await open('ripresa'); await page.click('text=Inizia i dieci anni');
  await page.waitForTimeout(500); assert.equal(await page.locator('main').getAttribute('data-fase'), 'run');
  await page.click('[data-do=salta]'); await phase('crash');
});
test('every way out is accepted and replays change story', async () => {
  await toCrash('scossa'); await page.click('[data-crash=keep]'); await finish();
  for (const [k, t] of [['capire', 'Prima dei soldi veri'], ['nonancora', 'Va bene così'], ['no', 'Va benissimo']]) {
    await page.click(`[data-esci=${k}]`); await phase('exit'); assert.equal(await text('h1'), t); await fits();
    await page.click('[data-do=risultato]'); await phase('end');
  }
  await open(); const seen = new Set();
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(100); await page.click('text=Inizia i dieci anni'); await phase('run'); await page.click('[data-do=salta]'); await phase('crash');
    await page.click('[data-crash=keep]'); await finish(); seen.add(await text('#storie .mine .row')); await page.click('[data-do=ancora]'); await phase('start');
  }
  assert.equal(seen.size, 4);
});

test('opens with what happens to idle savings', async () => {
  await page.goto(base); await fits();
  assert.match(await text('h1'), /soldi fermi sul conto/);
  assert.match(await text('#potere'), /8\.200 €/);
  await page.locator('#anni').fill('20'); assert.match(await text('#potere'), /6\.730 €/); assert.match(await text('#potere'), /20 anni/);
  await page.check('#p0'); assert.match(await text('#potere'), /10\.000 €/);
  await page.check('#s1000'); assert.match(await text('#potere'), /1\.000 €/);
  assert.match(await text('main'), /emergenze/); assert.match(await text('main'), /interessi/);
});
test('result shows the never-invested choice and today-money value', async () => {
  await toCrash('ripresa'); await page.click('[data-crash=keep]'); await finish();
  assert.match(await text('#scelte'), /Lasciare tutto sul conto 6\.000 €/);
  assert.match(await text('#oggi'), /2% all'anno/); assert.match(await text('#oggi'), /4\.92\d €/);
});
