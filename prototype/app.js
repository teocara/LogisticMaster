import {copy} from './copy.js';
import {parseEuro, purchaseWeeks} from './rules.js';
import {screens} from './screens.js';
import {createStore} from './state.js';

const $ = id => document.getElementById(id);
const main = $('main'), nav = $('nav');
const pad = n => String(n).padStart(2, '0');
const d = new Date();
const asked = new URLSearchParams(location.search).get('oggi');
const today = /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
let storage = null;
try { storage = localStorage; } catch { /* bloccato: solo memoria */ }
const store = createStore(storage, today);

let prefill = null, entryId = null, price = null, lockUntil = 0, lastClick = -1e9;
const newId = () => `${Date.now()}-${Math.random()}`;

function render(focus = true) {
  const s = store.get();
  let name = location.hash.slice(1);
  if (!Object.hasOwn(screens, name)) name = s.goal ? 'settimana' : 'inizio';
  if (!s.goal && name !== 'obiettivo') name = 'inizio';
  if (name === 'versamento') entryId = newId();
  main.dataset.screen = name;
  main.innerHTML = screens[name](s, {prefill});
  prefill = null;
  // Se la schermata cambia per un tocco, il secondo di un doppio tocco cadrebbe su quella nuova.
  if (performance.now() - lastClick < 400) lockUntil = performance.now() + 400;
  nav.hidden = !s.goal;
  nav.innerHTML = copy.nav.map(([id, label]) => `<a href="#${id}" ${id === name ? 'aria-current="page"' : ''}>${label}</a>`).join('');
  if (focus) { scrollTo(0, 0); main.querySelector('h1').focus({preventScroll: true}); }
}

function go(name) {
  if (location.hash === '#' + name) render(); else location.hash = name;
}
const say = text => { $('annuncio').textContent = text; };

function showErrors(errors) {
  for (const p of main.querySelectorAll('.error')) {
    const id = p.id.slice(0, -2);
    p.textContent = errors[id] ?? '';
    $(id).setAttribute('aria-invalid', String(id in errors));
  }
  const first = [...main.querySelectorAll('input')].find(i => i.id in errors);
  first?.focus();
  return !first;
}

const submit = {
  'form-obiettivo'() {
    const v = {name: $('name').value.trim(), date: $('date').value};
    for (const k of ['amount', 'saved', 'monthly']) v[k] = parseEuro($(k).value);
    const e = {};
    if (!v.name) e.name = copy.errors.name;
    if (!v.amount) e.amount = copy.errors.amount;
    if (!(v.date > store.get().today)) e.date = copy.errors.date;
    for (const k of ['saved', 'monthly']) if (v[k] === null) e[k] = copy.errors.amountOrZero;
    if (!showErrors(e)) return;
    if (!store.setGoal(v)) return void showErrors({saved: copy.errors.initialSaved});
    go('settimana');
  },
  'form-versamento'() {
    const amount = parseEuro($('importo').value);
    const type = $('prelievo').checked ? 'withdrawal' : 'deposit';
    if (!showErrors(amount ? {} : {importo: copy.errors.amount})) return;
    if (!store.addEntry({id: entryId, type, amount})) return void showErrors({importo: copy.errors.withdrawal});
    say('Movimento registrato.'); go('settimana');
  },
  'form-acquisto'() {
    price = parseEuro($('prezzo').value);
    $('esito').innerHTML = '';
    if (!showErrors(price ? {} : {prezzo: copy.errors.amount})) return;
    const weeks = purchaseWeeks(price, store.get().target);
    $('esito').innerHTML = `${weeks ? `<p>Vale</p><p class="big">${weeks}</p><p>di risparmio, alla tua quota di oggi.</p>` : '<p>Oggi non hai una quota settimanale con cui confrontare il prezzo.</p>'}
      <button class="btn" id="rinuncia">Rinuncia e risparmia</button>
      <button class="btn quiet" id="compra">Compra comunque</button>
      <button class="btn quiet" id="domani">Ricordamelo domani</button><p id="promemoria"></p>`;
  },
};

const click = {
  salta() { store.skipWeek(); render(); },
  prossima() { store.nextWeek(); render(); },
  ricomincia(b) {
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tocca di nuovo per cancellare tutto'; return; }
    store.reset(); go('inizio');
  },
  rinuncia() { prefill = price; go('versamento'); },
  compra() { go('settimana'); },
  domani() { $('promemoria').textContent = copy.reminder; $('promemoria').scrollIntoView({block: 'center'}); },
};

document.addEventListener('click', e => {
  if (performance.now() < lockUntil) { e.preventDefault(); e.stopPropagation(); } else lastClick = performance.now();
}, true);
main.addEventListener('submit', e => { e.preventDefault(); submit[e.target.id]?.(); });
main.addEventListener('click', e => { const b = e.target.closest('button'); if (b) click[b.id]?.(b); });
main.addEventListener('input', e => { if (e.target.id === 'prezzo') $('esito').innerHTML = ''; });
addEventListener('hashchange', () => render());

// Quando la pagina viene ripubblicata, si ritrova quello che si stava scrivendo.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({hash: location.hash, fields: [...main.querySelectorAll('input')].map(i => [i.id, i.type === 'radio' || i.type === 'checkbox' ? i.checked : i.value])}));
function start(saved) {
  if (saved?.hash && !location.hash) history.replaceState(null, '', saved.hash);
  render(false);
  for (const [id, v] of saved?.fields ?? []) {
    const i = $(id);
    if (i) typeof v === 'boolean' ? i.checked = v : i.value = v;
  }
}
if (hot?.ready) hot.ready(start); else start(hot?.data);
