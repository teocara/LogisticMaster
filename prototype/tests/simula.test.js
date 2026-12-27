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
async function toWorld(sum) {
  await page.goto(base); if (sum) await page.locator('#somma').fill(String(sum));
  await page.click('[data-do=conto]'); await phase('conto'); await page.click('[data-do=mondo]'); await phase('mondo');
}
async function toCrash(sum) { await toWorld(sum); await page.click('[data-do=parti]'); await next('scelta'); }
async function next(p) { await phase('run'); await page.click('[data-do=salta]'); await phase(p); }

test('one idea per step, with a way back', async () => {
  await page.goto(base); await fits();
  assert.match(await text('.steps'), /Passo 1 di 7/); assert.match(await text('#scelti'), /100\.000 €/);
  await page.locator('#somma').fill('200000'); assert.match(await text('#scelti'), /200\.000 €/);
  await page.click('[data-do=conto]'); await phase('conto'); await fits();
  assert.match(await text('.steps'), /Passo 2 di 7/); assert.match(await text('#potere'), /110\.410 €/);
  await page.click('.steps button'); await phase('cifra'); assert.match(await text('#scelti'), /200\.000 €/);
});
test('explains the companies inside', async () => {
  await toWorld(); await fits();
  const t = await text('main');
  assert.match(t, /1\.250 aziende/); assert.match(t, /23 Paesi/); for (const n of ['NVIDIA', 'Apple', 'Microsoft']) assert.ok(t.includes(n));
});
test('going back during the years stops them and starts clean', async () => {
  await toCrash(); await page.click('[data-flip=si]'); await phase('run'); await page.click('.steps button'); await phase('mondo');
  await page.waitForTimeout(1200); assert.equal(await page.locator('main').getAttribute('data-fase'), 'mondo');
  await page.click('[data-do=parti]'); await next('scelta'); assert.match(await text('main'), /Avevi/);
});
test('holding for thirty years', async () => {
  await toCrash(); await fits();
  assert.match(await text('main'), /2002/); assert.match(await text('h1'), /42%/); assert.match(await text('main'), /118\.0\d0 €/);
  await page.click('[data-flip=no]'); await next('scelta');
  assert.match(await text('h1'), /41%/); await page.click('[data-flip=no]'); await next('fine'); await fits();
  assert.match(await text('h1'), /1\.011\.990 €/);
  assert.equal(await page.locator('#confronto .pot').count(), 2);
  assert.match(await text('main'), /dollari/);
  await page.click('[data-do=rischi]'); await phase('rischi'); await fits();
  const t = await text('main'); assert.match(t, /1999/); assert.match(t, /Giappone/); assert.match(t, /non garantisce/);
});
test('selling, then coming back', async () => {
  await toCrash(200000); await page.click('[data-flip=si]'); await next('scelta');
  assert.match(await text('main'), /Sei fuori dal mercato/); assert.match(await text('[data-flip=si]'), /Rientro/);
  await page.click('[data-flip=si]'); await next('fine');
  assert.equal(await page.locator('#confronto .pot').count(), 3); assert.match(await text('#confronto .mine'), /Le tue scelte/);
});
test('double tap does not decide in the crash', async () => {
  await toWorld(); await page.click('[data-do=parti]'); await phase('run');
  const b = await page.locator('[data-do=salta]').boundingBox();
  for (let i = 0; i < 2; i++) { await page.mouse.click(b.x + 50, b.y + 20); await page.waitForTimeout(120); }
  await page.waitForTimeout(400); assert.equal(await page.locator('main').getAttribute('data-fase'), 'scelta');
});
test('years run by themselves', async () => {
  await toWorld(); await page.click('[data-do=parti]');
  await page.waitForFunction(() => document.querySelector('h1').textContent === '1998');
});
test('reduced motion waits for the person', async () => {
  await page.emulateMedia({reducedMotion: 'reduce'}); await toWorld(); await page.click('[data-do=parti]');
  await page.waitForTimeout(500); assert.equal(await page.locator('main').getAttribute('data-fase'), 'run');
  await page.click('[data-do=salta]'); await phase('scelta');
});
test('saying no is accepted, and restarting works', async () => {
  await toCrash(); await page.click('[data-flip=no]'); await next('scelta'); await page.click('[data-flip=no]'); await next('fine'); await page.click('[data-do=rischi]'); await phase('rischi');
  await page.click('[data-esci=no]'); await phase('uscita'); assert.equal(await text('h1'), 'Va benissimo'); await fits();
  await page.click('[data-do=rischi]'); await phase('rischi');
  await page.click('[data-do=cifra]'); await phase('cifra');
});
test('monthly payments, also starting from zero', async () => {
  await page.goto(base); await page.locator('#somma').fill('0');
  assert.ok(await page.isDisabled('[data-do=conto]'));
  await page.locator('#mese').fill('200'); assert.match(await text('#mensili'), /200 €/);
  await page.click('[data-do=conto]'); await phase('conto'); await fits();
  assert.match(await text('main'), /72\.000 €/); assert.match(await text('#potere'), /39\.750 €/);
  await page.click('[data-do=mondo]'); await phase('mondo'); await page.click('[data-do=parti]'); await next('scelta'); await fits();
  assert.match(await text('main'), /Hai versato\s*16\.800 €/);
  await page.click('[data-flip=no]'); await next('scelta'); await page.click('[data-flip=no]'); await next('fine'); await fits();
  assert.match(await text('main'), /Hai versato 72\.000 €/); assert.match(await text('#confronto'), /Fermi sul conto\s*72\.000 €/);
});
async function quiz(list) {
  await toCrash(); await page.click('[data-flip=no]'); await next('scelta'); await page.click('[data-flip=no]'); await next('fine');
  await page.click('[data-do=rischi]'); await phase('rischi'); await page.click('[data-do=quiz]');
  for (const [i, a] of list.entries()) {
    await page.waitForFunction(n => document.querySelector('main').textContent.includes(`Domanda ${n} di 5`), i + 1); await page.waitForTimeout(420); await fits();
    await page.click(`[data-risposta=${a}]`);
  }
  await phase('esito'); await fits();
}
test('all basics in place leads to concrete actions, no product', async () => {
  await quiz(['no', 'si', 'no', 'no', 'si']);
  assert.equal(await text('h1'), 'Le basi ci sono'); assert.match(await text('.week'), /Scegli una cifra/);
  const t = await text('main'); assert.match(t, /Consob/); assert.match(t, /non sono una consulenza/);
});
test('gaps are listed in order, unsure counts as a gap, back undoes an answer', async () => {
  await quiz(['si', 'boh', 'no', 'no', 'si']);
  assert.equal(await text('h1'), 'Non ancora'); assert.match(await text('main'), /2 cose da sistemare/);
  assert.match(await text('.week'), /debiti costosi/); assert.match(await text('ol'), /Crea una riserva/);
  await page.click('.steps button'); await phase('domanda'); assert.match(await text('main'), /Domanda 5 di 5/);
  await page.click('[data-risposta=no]'); await phase('esito'); assert.match(await text('main'), /3 cose da sistemare/);
});
