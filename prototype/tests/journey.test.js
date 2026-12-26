import {test, before, after, beforeEach, afterEach} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)('playwright');

const ROOT = new URL('../', import.meta.url);
const TYPES = {html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2'};
let server, browser, base, page, errors, foreign;

before(async () => {
  server = http.createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
    try {
      const body = await readFile(new URL(path, ROOT));
      res.writeHead(200, {'content-type': TYPES[path.split('.').pop()] ?? 'text/plain'}).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });
beforeEach(async () => {
  errors = []; foreign = [];
  page = await browser.newPage({viewport: {width: 360, height: 740}, locale: 'it-IT'});
  page.setDefaultTimeout(4000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (!r.url().startsWith(base)) foreign.push(r.url()); });
  await page.goto(base + '?oggi=2027-01-01');
});
afterEach(async () => {
  await page.close();
  assert.deepEqual(errors, []); assert.deepEqual(foreign, []);
});

const text = async sel => (await page.locator(sel).innerText()).replace(/\s+/g, ' ');
const go = r => page.evaluate(h => { location.hash = h; }, r).then(() => page.waitForSelector(`main[data-screen="${r}"]`));
const settle = () => page.waitForTimeout(500);
async function goal(over = {}) {
  await go('obiettivo');
  const v = {name: 'Giappone', amount: '3.000', date: '2028-12-29', saved: '0', monthly: '800', ...over};
  for (const [k, x] of Object.entries(v)) await page.fill('#' + k, x);
  await page.click('#salva');
  await settle();
}
async function deposit(amount) {
  await go('versamento'); await page.fill('#importo', amount); await page.click('#salva'); await settle();
}

test('set a goal', async () => {
  assert.match(await text('main'), /Granary non tiene e non sposta i tuoi soldi\. Restano sul tuo conto\./);
  await page.click('text=Crea il tuo obiettivo');
  await settle();
  await goal();
  assert.match(await text('main'), /0 € di 52 €/);
  assert.match(await text('main'), /Registrato da te\. Non è il saldo del tuo conto\./);
});
test('past date', async () => {
  await goal({date: '2026-12-31'});
  assert.match(await text('main'), /Scegli una data futura\./);
  assert.equal(await page.inputValue('#name'), 'Giappone');
  assert.equal(await page.inputValue('#amount'), '3.000');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'date');
});
test('double tap saves once', async () => {
  await goal(); await go('versamento');
  await page.fill('#importo', '25'); await page.dblclick('#salva'); await settle();
  assert.equal(await page.locator('main').getAttribute('data-screen'), 'settimana');
  assert.match(await text('main'), /25 € di 52 €/);
});
test('cannot withdraw more than recorded', async () => {
  await goal(); await deposit('25'); await go('versamento');
  await page.check('#prelievo'); await page.fill('#importo', '30'); await page.click('#salva');
  assert.match(await text('main'), /Non puoi riprendere più di quanto hai registrato\./);
});
test('skip keeps the streak', async () => {
  await goal(); await deposit('25');
  await page.click('summary'); await page.click('#prossima'); await settle(); await page.click('#salta');
  assert.match(await text('main'), /Settimana 2/);
  assert.equal(await text('#serie'), '1 settimana di risparmio');
});
test('name is text', async () => {
  await goal({name: '<img src=x onerror=alert(1)>'});
  assert.match(await text('main'), /<img src=x onerror=alert\(1\)>/);
  assert.equal(await page.locator('main img').count(), 0);
});
test('reload keeps data', async () => {
  await goal(); await deposit('25'); await page.reload(); await go('settimana');
  assert.match(await text('main'), /25 € di 52 €/);
});
test('fits and has labelled controls', async () => {
  await goal({name: 'Unviaggiolunghissimosenzaspaziinmezzoalnome'});
  for (const r of ['inizio', 'obiettivo', 'settimana', 'versamento', 'acquisto', 'investire', 'amici']) {
    await go(r);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 360, r);
    const bad = await page.evaluate(() => [...document.querySelectorAll('button,a,input,summary')]
      .filter(e => e.offsetParent && ((/radio|checkbox/.test(e.type) ? e.closest('label') : e).getBoundingClientRect().height < 44 || (e.matches('input') && !e.labels.length)))
      .map(e => e.outerHTML.slice(0, 80)));
    assert.deepEqual(bad, [], r);
    assert.equal(await page.locator('h1').count(), 1, r);
  }
});
test('skip and save', async () => {
  await goal(); await go('acquisto');
  await page.fill('#prezzo', '60'); await page.click('#pesa');
  assert.match(await text('main'), /circa 1 settimana/);
  await page.click('text=Rinuncia e risparmia');
  assert.equal(await page.inputValue('#importo'), '60');
  await go('settimana');
  assert.match(await text('main'), /0 € di 52 €/);
  await go('versamento');
  assert.equal(await page.inputValue('#importo'), ''); // la proposta vale una volta sola
});
test('buy anyway', async () => {
  await goal(); await deposit('25'); await go('acquisto');
  await page.fill('#prezzo', '60'); await page.click('#pesa');
  await page.click('text=Ricordamelo domani');
  assert.match(await text('main'), /Nel servizio reale riceverai un promemoria domani\./);
  await page.click('text=Compra comunque'); await page.waitForSelector('main[data-screen="settimana"]');
  assert.match(await text('main'), /25 € di 52 €/);
  assert.equal(await text('#serie'), '1 settimana di risparmio');
});
test('investing warns before the buffer is full', async () => {
  await goal(); await go('investire');
  assert.match(await text('main'), /Prima completa la tua riserva per le emergenze\./);
});
test('short goal', async () => {
  await goal({saved: '2.400'}); await go('investire');
  const t = await text('main');
  assert.doesNotMatch(t, /Prima completa/);
  assert.match(t, /meno di cinque anni/); assert.doesNotMatch(t, /Scenario/);
});
test('three outcomes', async () => {
  await goal({saved: '2.400', date: '2034-01-01'}); await go('investire');
  const t = await text('main');
  for (const s of ['Scenario negativo', 'Scenario intermedio', 'Scenario positivo', 'Puoi perdere denaro.', 'Ipotesi inventate, non previsioni', 'Sezione in revisione legale'])
    assert.ok(t.includes(s), s);
});
test('friends see no amounts', async () => {
  await goal(); await go('amici');
  const t = await text('main');
  assert.match(t, /Esempio/); assert.doesNotMatch(await text('#sfida'), /€/);
});

test('double tap on skip and save records nothing', async () => {
  await goal();
  for (const dy of [5, 26, 47]) {
    await go('acquisto'); await page.fill('#prezzo', '60'); await page.click('#pesa'); await settle();
    const b = await page.locator('#rinuncia').boundingBox();
    await page.mouse.click(b.x + 100, b.y + dy); await page.waitForTimeout(150); await page.mouse.click(b.x + 100, b.y + dy);
    await settle();
    assert.equal(await page.locator('main').getAttribute('data-screen'), 'versamento');
    await go('settimana'); assert.match(await text('main'), /0 € di 52 €/);
  }
});
test('reminder confirmation is visible above the navigation', async () => {
  await goal(); await go('acquisto'); await page.fill('#prezzo', '60'); await page.click('#pesa'); await page.click('#domani');
  await page.waitForTimeout(100);
  const p = await page.locator('#promemoria').boundingBox(), n = await page.locator('#nav').boundingBox();
  assert.ok(p.height > 0 && p.y >= 0 && p.y + p.height <= n.y);
});
test('changing the price clears the old result', async () => {
  await goal(); await go('acquisto'); await page.fill('#prezzo', '60'); await page.click('#pesa');
  await page.fill('#prezzo', '600'); assert.equal(await page.locator('#rinuncia').count(), 0);
});
test('self-reported notice shows on the first screen', async () => {
  await goal();
  const p = await page.getByText('Registrato da te.').boundingBox(), n = await page.locator('#nav').boundingBox();
  assert.ok(p.y + p.height <= n.y);
});
test('goal reached is announced', async () => {
  await goal({amount: '100', monthly: '0'}); await deposit('100');
  assert.match(await text('main'), /Hai raggiunto il tuo obiettivo/); assert.doesNotMatch(await text('main'), /È troppo/);
});
