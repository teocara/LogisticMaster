import {formatEuro as eur, grow, illustrate, parseEuro} from './rules.js';

const PAGE_URL = 'https://claude.ai/artifact/1jvgoymPpLZCuwjkzQhKH3';
const KEY = 'granary-avvisi';
const $ = id => document.getElementById(id);
const main = $('main');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const round10 = c => Math.round(c / 1000) * 1000;
const say = t => { $('annuncio').textContent = t; };

// ---- Dati: copia nel browser, piu' lo spazio privato della persona quando c'e'.
let items = {}, pending = [], removed = [], remote = null, busy = false, failed = false;
try {
  const d = JSON.parse(localStorage.getItem(KEY));
  if (d?.items && Array.isArray(d.pending) && Array.isArray(d.removed)) ({items, pending, removed} = d);
} catch { /* assente o bloccato */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({items, pending, removed})); } catch { /* solo memoria */ } };

async function flush() {
  if (!remote || busy) return;
  busy = true;
  try {
    while (pending.length || removed.length) {
      const id = pending[0] ?? removed[0];
      if (pending.length) {
        const sent = JSON.stringify(items[id]);
        await remote.doc(id).set(JSON.parse(sent));
        if (JSON.stringify(items[id]) === sent) pending = pending.filter(x => x !== id);
      } else { await remote.doc(id).delete(); removed = removed.filter(x => x !== id); }
      keep();
    }
    failed = false;
  } catch { failed = true; }
  busy = false;
  status();
}
function put(id, item) {
  items[id] = item;
  if (!pending.includes(id)) pending.push(id);
  keep(); flush();
}
function drop(id) {
  delete items[id];
  pending = pending.filter(x => x !== id); removed.push(id);
  keep(); flush();
}
function status() {
  const p = $('salvataggio');
  if (p) p.textContent = remote && !failed ? 'Registro salvato nel tuo account, visibile solo a te.' : 'Per ora il registro è salvato solo in questo browser.';
}
async function connect() {
  try {
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]);
    const id = db && user && await user.id();
    if (!id) return;
    remote = db.collection(`data/users/${id}/lists/spese`);
    remote.onSnapshot(snap => {
      if (snap.metadata?.fromCache && !snap.docs.length) return;
      const next = {};
      for (const d of snap.docs) if (!removed.includes(d.id)) next[d.id] = d.data();
      for (const p of pending) next[p] = items[p];
      items = next; keep();
      if (route() === 'registro') render(false); else totals();
    }, () => { failed = true; status(); });
    flush();
  } catch { failed = true; status(); }
}

const DEFAULTS = {motivo: 'alla casa e alla tua famiglia', spesa: 6000, casa: 'lontana'};
const settings = () => ({...DEFAULTS, ...items.impostazioni});
const log = () => Object.entries(items).filter(([k]) => k !== 'impostazioni').sort((a, b) => b[1].quando - a[1].quando);
const moved = () => log().reduce((t, [, e]) => t + (e.trasferito ? e.prezzo : 0), 0);

// ---- Testi
const near = () => settings().casa === 'vicina';
function notice() {
  const {motivo, spesa} = settings();
  return `Prima di spendere, pensa ${motivo}. ` + (near()
    ? `${eur(spesa)} al mese in meno sono ${eur(spesa * 12)} in più per l'anticipo in un anno.`
    : `${eur(spesa)} al mese per 10 anni: ne versi ${eur(spesa * 120)}, investiti potrebbero diventare circa ${eur(round10(illustrate(spesa, 10, 3)))}.`);
}
function impact(p) {
  if (near()) return `<p>Se rinunci, sono</p><p class="big">${eur(p)}</p><p>in più per l'anticipo della casa. Ogni mese per un anno: <strong>${eur(p * 12)}</strong>.</p>`;
  const r = pct => eur(Math.round(grow(p, 10, pct) / 100) * 100);
  return `<p>Investiti, in 10 anni potrebbero diventare circa</p><p class="big">${r(3)}</p>
    <p>Se rinunci ogni mese per 10 anni: circa <strong>${eur(round10(illustrate(p, 10, 3)))}</strong>.</p>
    <p class="hint">Ipotesi del 3% all'anno, prima di costi e tasse. Con -2% o 6% all'anno, ${eur(p)} diventerebbero ${r(-2)} o ${r(6)}. Puoi perdere denaro.</p>`;
}
const house = `<svg class="scene house" viewBox="0 100 360 150" role="img" aria-label="Una casa in un campo di grano">
  <path class="hill" d="M-900 178H0q90-40 190-12t170-14h900v98H-900z"/><path class="field-far" d="M-900 206H0q120-22 360 0h900v44H-900z"/>
  <path class="cast" d="M250 226l60 14H130l-10-14z"/>
  <path class="wall" d="M116 152h92v74h-92z"/><path class="side" d="M208 152h46v74h-46z"/>
  <path class="roof" d="M106 156l30-42h92l-14 42z"/><path class="roof2" d="M228 114l36 42h-50z"/><path class="roof2" d="M150 104h14v18h-14z"/>
  <path class="door" d="M154 190h20v36h-20z"/><path class="pane" d="M126 172h18v18h-18zM182 172h18v18h-18zM222 172h18v18h-18z"/>
  <path class="field-near" d="M-900 226H0q170-14 360 4h900v20H-900z"/>
  ${[[30, 208, 1.1], [56, 218, .8], [318, 206, 1], [340, 216, .75]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="stem" d="M0 0q3 14-1 30"/><path class="petal" d="M-11-2C-14-13-3-15 0-9 3-15 14-13 11-2 9 7-9 7-11-2z"/><circle class="seed" cy="-3" r="3"/></g>`).join('')}</svg>`;

const copyBox = (id, text) => `<p class="copy" id="${id}">${esc(text)}</p><button class="btn quiet" data-copy="${id}">Copia</button>`;
const NAMES = {rinuncio: 'Rinuncia', necessario: 'Necessario', compro: 'Comprato'};

const screens = {
  spesa: () => `<section class="sky"><div class="body top"><h1 tabindex="-1">Ti serve davvero?</h1><p class="total" id="totale"></p></div>${house}</section>
    <section class="body"><form id="form" novalidate><div class="field"><label for="prezzo">Quanto stai per spendere, in euro?</label>
      <input id="prezzo" inputmode="decimal" autocomplete="off" aria-describedby="errore"><p class="error" id="errore"></p></div>
      <button class="btn" id="calcola">Fammi vedere</button></form><div id="esito" aria-live="polite"></div></section>`,

  avvisi: () => {
    const s = settings();
    return `<section class="body"><h1 tabindex="-1">Attiva gli avvisi</h1>
      <p>Apple non permette di installare automazioni già pronte: vanno create sul tuo iPhone. Qui trovi i testi da incollare.</p>
      <form id="form-impostazioni" novalidate>
        <div class="field"><label for="motivo">Prima di spendere, pensa…</label><input id="motivo" maxlength="80" autocomplete="off" value="${esc(s.motivo)}"></div>
        <div class="field"><label for="spesa">Quanto vorresti risparmiare al mese, in euro?</label><input id="spesa" inputmode="decimal" autocomplete="off" value="${esc(String(s.spesa / 100).replace('.', ','))}" aria-describedby="errore"><p class="error" id="errore"></p></div>
        <div class="field"><label for="casa">Quando vorresti comprare casa?</label><select id="casa"><option value="lontana">Tra cinque anni o più, oppure non lo so</option><option value="vicina" ${near() ? 'selected' : ''}>Entro cinque anni</option></select></div>
        <button class="btn" id="aggiorna">Aggiorna i testi</button></form>
      <div class="step"><h2>Quando arrivi in un negozio</h2>
        <ol><li>Apri <strong>Comandi Rapidi</strong>, tocca <strong>Automazione</strong> e poi <strong>+</strong>.</li><li>Scegli <strong>Arrivo</strong> e cerca il negozio.</li><li>Scegli <strong>Esegui immediatamente</strong> e vai avanti.</li><li>Aggiungi l'azione <strong>Mostra notifica</strong> e incolla questo testo.</li></ol>
        ${copyBox('testo', notice())}
        <p class="hint">Ripeti per tre negozi al massimo. L'avviso può arrivare già nelle vicinanze o con qualche minuto di ritardo.</p></div>
      <div class="step"><h2>Quando apri un'app di shopping</h2>
        <ol><li>Crea un'altra automazione e scegli <strong>App</strong>.</li><li>Seleziona le app dove compri più spesso e scegli <strong>Viene aperta</strong>.</li><li>Scegli <strong>Esegui immediatamente</strong> e vai avanti.</li><li>Aggiungi l'azione <strong>Apri URL</strong> e incolla questo indirizzo.</li></ol>
        ${copyBox('indirizzo', PAGE_URL)}
        <p class="hint">Così, al posto del negozio, vedi prima questa pagina. Dopo aver deciso puoi tornare all'app: l'avviso ripartirà ogni volta che la apri.</p></div>
      <p class="hint">I nomi dei pulsanti possono cambiare un po' secondo la versione di iOS.</p></section>`;
  },

  registro: () => {
    const l = log(), n = k => l.filter(([, e]) => e.esito === k).length;
    return `<section class="body"><h1 tabindex="-1">Le tue decisioni</h1>
      <div class="week"><h2>Soldi trasferiti</h2><p class="big">${eur(moved())}</p><p class="hint">Segnato da te. Questa pagina non tiene e non sposta soldi.</p></div>
      <div class="figs">${[['rinuncio', 'rinunce'], ['necessario', 'necessari'], ['compro', 'comprati']].map(([k, t]) => `<p><b>${n(k)}</b>${t}</p>`).join('')}</div>
      ${l.length ? `<ul class="log">${l.map(([id, e]) => `<li><span><strong>${eur(e.prezzo)}</strong> ${NAMES[e.esito]}${e.esito === 'rinuncio' ? (e.trasferito ? ', trasferiti' : ', da trasferire') : ''}<br><span class="hint">${new Date(e.quando).toLocaleDateString('it-IT', {day: 'numeric', month: 'long'})}</span></span>
        <span>${e.esito === 'rinuncio' && !e.trasferito ? `<button data-sent="${esc(id)}">Ho trasferito</button>` : ''}<button data-drop="${esc(id)}" aria-label="Elimina ${eur(e.prezzo)}">Elimina</button></span></li>`).join('')}</ul>`
      : '<p class="note">Qui comparirà ogni decisione che prendi prima di un acquisto.</p>'}
      <p class="hint" id="salvataggio"></p></section>`;
  },
};
const NAV = [['spesa', 'Sto per comprare'], ['avvisi', 'Avvisi'], ['registro', 'Decisioni']];
const route = () => (Object.hasOwn(screens, location.hash.slice(1)) ? location.hash.slice(1) : 'spesa');
function totals() { if ($('totale')) $('totale').textContent = moved() ? `Già messi da parte: ${eur(moved())}` : 'Pensa ' + settings().motivo + '.'; }

let price = null, current = null, lastClick = -1e9, lockUntil = 0;
function render(focus = true) {
  const name = route();
  if (performance.now() - lastClick < 400) lockUntil = performance.now() + 400;
  main.dataset.screen = name;
  main.innerHTML = screens[name]();
  $('nav').innerHTML = NAV.map(([id, t]) => `<a href="#${id}" ${id === name ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  totals(); status();
  if (focus) { scrollTo(0, 0); main.querySelector('h1').focus({preventScroll: true}); }
}
function error(input, text) {
  $('errore').textContent = text;
  $(input).setAttribute('aria-invalid', String(!!text));
  if (text) $(input).focus();
}

const submit = {
  form() {
    price = parseEuro($('prezzo').value);
    $('esito').innerHTML = '';
    error('prezzo', price ? '' : 'Scrivi un importo maggiore di zero, per esempio 60.');
    if (!price) return;
    current = `s${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    $('esito').innerHTML = `${impact(price)}<button class="btn" data-esito="rinuncio">Rinuncio</button>
      <button class="btn quiet" data-esito="necessario">È necessario</button><button class="btn quiet" data-esito="compro">Compro lo stesso</button>`;
    $('prezzo').blur();
    $('esito').scrollIntoView({block: 'start'});
  },
  'form-impostazioni'() {
    const spesa = parseEuro($('spesa').value);
    error('spesa', spesa ? '' : 'Scrivi un importo maggiore di zero, per esempio 60.');
    if (!spesa) return;
    put('impostazioni', {motivo: $('motivo').value.trim() || DEFAULTS.motivo, spesa, casa: $('casa').value});
    $('testo').textContent = notice();
    $('testo').scrollIntoView({block: 'center'}); say('Testi aggiornati.');
  },
};
main.addEventListener('submit', e => { e.preventDefault(); submit[e.target.id]?.(); });
main.addEventListener('input', e => { if (e.target.id === 'prezzo') $('esito').innerHTML = ''; });
document.addEventListener('click', e => {
  if (performance.now() < lockUntil) { e.preventDefault(); e.stopPropagation(); } else lastClick = performance.now();
}, true);
main.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  const {esito, sent, drop: del, copy} = b.dataset;
  if (esito) {
    put(current, {prezzo: price, esito, trasferito: false, quando: Date.now()});
    lockUntil = performance.now() + 400;
    $('prezzo').value = '';
    $('esito').innerHTML = esito === 'rinuncio'
      ? `<p class="note"><strong>Ben fatto.</strong> Ora trasferisci ${eur(price)} dalla tua banca a un conto separato, così il risparmio è reale.</p><button class="btn" data-sent="${current}">Ho trasferito ${eur(price)}</button><a class="btn quiet" href="#registro">Lo faccio dopo</a>`
      : `<p class="note">${esito === 'necessario' ? 'Va bene così: è una spesa necessaria.' : 'Va bene, la scelta è tua.'} Puoi tornare a quello che stavi facendo.</p>`;
    $('esito').scrollIntoView({block: 'center'});
  }
  if (sent && items[sent]) {
    put(sent, {...items[sent], trasferito: true});
    say('Trasferimento segnato.');
    if (route() === 'registro') render(false); else location.hash = 'registro';
  }
  if (del) { drop(del); say('Decisione eliminata.'); render(false); }
  if (copy) {
    try { await navigator.clipboard.writeText($(copy).textContent); b.textContent = 'Copiato'; }
    catch { getSelection().selectAllChildren($(copy)); b.textContent = 'Testo selezionato: tocca Copia nel menu'; }
  }
});
addEventListener('hashchange', () => render());

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({fields: [...main.querySelectorAll('input,select')].map(i => [i.id, i.value])}));
function start(saved) {
  render(false);
  for (const [id, v] of saved?.fields ?? []) if ($(id)) $(id).value = v;
  connect();
}
if (hot?.ready) hot.ready(start); else start(hot?.data);
