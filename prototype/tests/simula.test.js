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
async function toCrash(sum) {
  await page.goto(base); if (sum) await page.locator('#somma').fill(String(sum));
  await page.click('[data-do=mondo]'); await phase('mondo'); await page.click('[data-do=parti]'); await next('scelta');
}
async function next(p) { await phase('run'); await page.click('[data-do=salta]'); await phase(p); }

test('opens with idle savings, up to 200.000', async () => {
  await page.goto(base); await fits();
  assert.match(await text('h1'), /100\.000 € fermi per 30 anni/); assert.match(await text('#potere'), /55\.210 €/);
  assert.equal(await page.getAttribute('#somma', 'max'), '200000');
  await page.locator('#somma').fill('200000');
  assert.match(await text('h1'), /200\.000 €/); assert.match(await text('#potere'), /110\.410 €/);
});
test('explains the companies inside', async () => {
  await page.goto(base); await page.click('[data-do=mondo]'); await phase('mondo'); await fits();
  const t = await text('main');
  assert.match(t, /1\.250 aziende/); assert.match(t, /23 Paesi/); for (const n of ['NVIDIA', 'Apple', 'Microsoft']) assert.ok(t.includes(n));
});
test('holding for thirty years', async () => {
  await toCrash(); await fits();
  assert.match(await text('main'), /2002/); assert.match(await text('h1'), /42%/); assert.match(await text('main'), /118\.0\d0 €/);
  await page.click('[data-flip=no]'); await next('scelta');
  assert.match(await text('h1'), /41%/); await page.click('[data-flip=no]'); await next('fine'); await fits();
  assert.match(await text('h1'), /1\.011\.990 €/);
  assert.equal(await page.locator('#confronto .pot').count(), 2);
  const t = await text('main');
  assert.match(t, /1999/); assert.match(t, /Giappone/); assert.match(t, /dollari/); assert.match(t, /non garantisce/);
});
test('selling, then coming back', async () => {
  await toCrash(200000); await page.click('[data-flip=si]'); await next('scelta');
  assert.match(await text('main'), /Sei fuori dal mercato/); assert.match(await text('[data-flip=si]'), /Rientro/);
  await page.click('[data-flip=si]'); await next('fine');
  assert.equal(await page.locator('#confronto .pot').count(), 3); assert.match(await text('#confronto .mine'), /Le tue scelte/);
});
test('double tap does not decide in the crash', async () => {
  await page.goto(base); await page.click('[data-do=mondo]'); await phase('mondo'); await page.click('[data-do=parti]'); await phase('run');
  const b = await page.locator('[data-do=salta]').boundingBox();
  for (let i = 0; i < 2; i++) { await page.mouse.click(b.x + 50, b.y + 20); await page.waitForTimeout(120); }
  await page.waitForTimeout(400); assert.equal(await page.locator('main').getAttribute('data-fase'), 'scelta');
});
test('years run by themselves', async () => {
  await page.goto(base); await page.click('[data-do=mondo]'); await phase('mondo'); await page.click('[data-do=parti]');
  await page.waitForFunction(() => document.querySelector('h1').textContent === '1998');
});
test('reduced motion waits for the person', async () => {
  await page.emulateMedia({reducedMotion: 'reduce'}); await page.goto(base); await page.click('[data-do=mondo]'); await phase('mondo'); await page.click('[data-do=parti]');
  await page.waitForTimeout(500); assert.equal(await page.locator('main').getAttribute('data-fase'), 'run');
  await page.click('[data-do=salta]'); await phase('scelta');
});
test('saying no is accepted, and restarting works', async () => {
  await toCrash(); await page.click('[data-flip=no]'); await next('scelta'); await page.click('[data-flip=no]'); await next('fine');
  for (const [k, t] of [['capire', 'Prima dei soldi veri'], ['no', 'Va benissimo']]) {
    await page.click(`[data-esci=${k}]`); await phase('uscita'); assert.equal(await text('h1'), t); await fits();
    await page.click('[data-do=fine]'); await phase('fine');
  }
  await page.click('[data-do=conto]'); await phase('conto');
});
