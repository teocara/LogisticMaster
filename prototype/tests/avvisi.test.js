import {test, before, after, beforeEach, afterEach} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)('playwright');
const ROOT = new URL('../', import.meta.url);
const TYPES = {html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2'};
let server, browser, base, ctx, page, errors;
before(async () => {
  server = http.createServer(async (req, res) => {
    const p = new URL(req.url, 'http://x').pathname.slice(1);
    try { const b = await readFile(new URL(p, ROOT)); res.writeHead(200, {'content-type': TYPES[p.split('.').pop()]}).end(b); } catch { res.writeHead(404).end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/avvisi.html`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });
beforeEach(async () => {
  errors = [];
  ctx = await browser.newContext({viewport: {width: 360, height: 740}});
  page = await ctx.newPage(); page.setDefaultTimeout(4000);
  page.on('pageerror', e => errors.push(e.message));
});
afterEach(async () => { await ctx.close(); assert.deepEqual(errors, []); });
const text = async s => (await page.locator(s).innerText()).replace(/\s+/g, ' ');
const wait = () => page.waitForTimeout(450);
const go = async r => { await page.evaluate(h => { location.hash = h; }, r); await page.waitForSelector(`main[data-screen="${r}"]`); };
const ask = async p => { await page.fill('#prezzo', p); await page.click('#calcola'); };

test('price shows ten-year value with its range', async () => {
  await page.goto(base); await ask('60');
  const t = await text('#esito');
  assert.match(t, /circa 81 €/); assert.match(t, /circa 8\.370 €/); assert.match(t, /49 € o 107 €/); assert.match(t, /Puoi perdere denaro/);
});
test('skipping counts only once the money is moved', async () => {
  await page.goto(base); await ask('60');
  await page.click('[data-esito=rinuncio]'); await wait();
  await go('registro'); assert.match(await text('main'), /Soldi trasferiti 0 €/); assert.match(await text('main'), /da trasferire/);
  await page.click('[data-sent]'); await wait();
  assert.match(await text('main'), /Soldi trasferiti 60 €/);
  await page.reload(); assert.match(await text('main'), /Soldi trasferiti 60 €/);
  await page.click('[data-drop]'); assert.match(await text('main'), /Soldi trasferiti 0 €/);
});
test('double tap on skip does not mark a transfer', async () => {
  await page.goto(base); await ask('60');
  const b = await page.locator('[data-esito=rinuncio]').boundingBox();
  for (let i = 0; i < 2; i++) { await page.mouse.click(b.x + 90, b.y + 25); await page.waitForTimeout(150); }
  await wait(); await go('registro');
  assert.match(await text('main'), /Soldi trasferiti 0 €/); assert.equal(await page.locator('.log li').count(), 1);
});
test('home within five years drops the investment figures', async () => {
  await page.goto(base); await go('avvisi');
  assert.match(await text('#testo'), /60 € al mese per 10 anni: ne versi 7\.200 €, investiti potrebbero diventare circa 8\.370 €/);
  await page.fill('#motivo', 'a <b>noi</b>'); await page.selectOption('#casa', 'vicina'); await page.click('#aggiorna');
  assert.match(await text('#testo'), /pensa a <b>noi<\/b>\. 60 € al mese in meno sono 720 € in più per l'anticipo/);
  await go('spesa'); await ask('60'); assert.doesNotMatch(await text('#esito'), /Investiti/);
});
test('address to paste is a real page link', async () => {
  await page.goto(base); await go('avvisi'); assert.match(await text('#indirizzo'), /^https:\/\/claude\.ai\/artifact\/\w+$/);
});
test('fits 360px', async () => {
  await page.goto(base);
  for (const r of ['spesa', 'avvisi', 'registro']) { await go(r); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 360, r); }
});
test('uses the private account store when present', async () => {
  await page.addInitScript(() => {
    const rows = window.__rows = {vecchia: {prezzo: 1000, esito: 'rinuncio', trasferito: true, quando: 1}}; let cb;
    const fire = () => cb?.({metadata: {fromCache: false}, docs: Object.entries(rows).map(([id, d]) => ({id, data: () => Object.freeze({...d})}))});
    const col = {doc: id => ({set: async d => { rows[id] = d; fire(); }, delete: async () => { delete rows[id]; fire(); }}), onSnapshot: f => { cb = f; setTimeout(fire, 50); }};
    window.claude = {use: async n => (n === 'db' ? {collection: p => { window.__path = p; return col; }} : {id: async () => 'u1'})};
  });
  await page.goto(base); await page.waitForTimeout(150);
  await ask('60'); await page.click('[data-esito=rinuncio]'); await wait(); await page.click('[data-sent]'); await wait();
  assert.match(await text('main'), /Soldi trasferiti 70 €/); assert.match(await text('#salvataggio'), /visibile solo a te/);
  assert.equal(await page.evaluate(() => window.__path), 'data/users/u1/lists/spese');
  assert.equal(await page.evaluate(() => Object.keys(window.__rows).length), 2);
});
