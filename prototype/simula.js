import {formatEuro} from './rules.js';
import {silo} from './screens.js';
import {FIRST, RETURNS, STOPS, buys, drop, paid, simulate} from './market.js';

const main = document.getElementById('main'), $ = id => document.getElementById(id);
const eur = c => formatEuro(Math.round(c / 1000) * 1000);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const YEARS = RETURNS.length, INFLATION = 2;

let sum = 10000000, monthly = 0, answers = [], flips = {}, at = 0, phase = '', frame = 0, lockUntil = 0, skip = null;
const values = () => simulate(sum, flips, monthly);
const put = n => paid(sum, monthly, n);
const invested = () => STOPS.filter(y => flips[y] && y - FIRST + 1 < at).length % 2 === 0;

function chart(data, n) {
  const W = main.clientWidth, H = Math.min(330, Math.max(230, W * .6)), base = H - 28, top = 16;
  const seen = data.slice(0, n + 1), max = Math.max(put(n) * 1.3, ...seen);
  const x = i => i / YEARS * W, y = v => base - v / max * (base - top);
  const line = seen.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Fine ${FIRST + n - 1}: ${eur(seen.at(-1))}">
    <path class="crop" d="${line}L${x(n)} ${base}L0 ${base}z"/><path class="paid" d="M0 ${y(sum)}L${x(n)} ${y(put(n))}"/><path class="edge" d="${line}"/>
    <rect class="field-near" y="${base}" width="${W}" height="28"/><text class="on" x="28" y="${H - 9}">1996</text><text class="on" x="${W - 28}" y="${H - 9}">2025</text></svg>`;
}
const bar = (label, v, max, mine = false, text = eur(v)) => `<div class="pot ${mine ? 'mine' : ''}"><div class="row"><span>${label}</span><span>${text}</span></div><div class="bar" aria-hidden="true"><i style="width:${v / max * 100}%"></i></div></div>`;

// Sette passi, una cosa alla volta. Il quarto comprende gli anni che scorrono e i due crolli.
const STEP = {cifra: 1, conto: 2, mondo: 3, run: 4, scelta: 4, fine: 5, rischi: 6, domanda: 7, esito: 7};
const BACK = {conto: 'cifra', mondo: 'conto', run: 'mondo', scelta: 'mondo', rischi: 'fine', domanda: 'prima', esito: 'prima'};
const steps = name => STEP[name] ? `<div class="steps">${BACK[name] ? `<button data-do="${BACK[name]}">Indietro</button>` : ''}<span>Passo ${STEP[name]} di 7</span></div>` : '';

function show(name, html, focus = true) {
  phase = name;
  main.dataset.fase = name;
  main.innerHTML = steps(name) + html;
  lockUntil = focus ? performance.now() + 400 : 0; // il secondo tocco non deve decidere al posto tuo
  if (focus) { scrollTo(0, 0); const h = main.querySelector('h1'); h.tabIndex = -1; h.focus({preventScroll: true}); }
}

const views = {
  cifra(focus = true) {
    show('cifra', `<section class="body"><h1>Immagina di avere da parte</h1><div class="field"><label for="somma">Oggi <span class="big" id="scelti">${eur(sum)}</span></label><input type="range" id="somma" min="0" max="200000" step="5000" value="${sum / 100}"></div>
      <div class="field"><label for="mese">E ogni mese aggiungi <span class="big" id="mensili">${eur(monthly)}</span></label><input type="range" id="mese" min="0" max="2000" step="50" value="${monthly / 100}"></div>
      <button class="btn" data-do="conto" ${sum + monthly ? '' : 'disabled'}>Avanti</button></section>`, focus);
  },

  conto() {
    const total = put(YEARS), left = buys(total, YEARS, INFLATION);
    show('conto', `<section class="sky"><div class="body top"><h1>Se li lasci sul conto</h1></div>
      <svg class="chart" viewBox="0 0 360 250" role="img" aria-label="Sul conto ${eur(total)}, ma comprano quanto ${eur(left)}">
      <path class="hill" d="M-900 178H0q90-40 190-12t170-14h900v98H-900z"/><path class="field-far" d="M-900 206H0q120-22 360 0h900v44H-900z"/>
      ${silo(62, 96, 146, 100, 'a')}${silo(204, 96, 146, left / total * 100, 'b')}<rect class="field-near" x="-900" y="220" width="2160" height="30"/>
      <text class="on" x="110" y="240">Sul conto</text><text class="on" x="252" y="240">Cosa compri</text></svg></section>
      <section class="body"><p>Tra 30 anni hai ${eur(total)}, ma i prezzi sono saliti. Comprano quanto</p><p class="big" id="potere">${eur(left)} di oggi</p>
      <button class="btn" data-do="mondo">Avanti</button>
      <p class="hint">Ipotesi: prezzi su del 2% l'anno, conto senza interessi.</p></section>`);
  },

  mondo() {
    show('mondo', `<section class="sky"><div class="body"><h1>Se li investi nel mondo</h1><p class="total">Compri un pezzetto di circa 1.250 aziende, tra le più grandi di 23 Paesi</p></div></section>
      <section class="body"><div class="lines">${[['NVIDIA', 6], ['Apple', 5], ['Microsoft', 4], ['Tutte le altre', 85]].map(([n, p]) => bar(n, p, 85, false, `${p}%`)).join('')}</div>
      <p>Si chiama ETF World. Se un'azienda fallisce, restano le altre.</p>
      <button class="btn" data-do="parti">Prova dal 1996 al 2025</button>
      <p class="hint">Indice MSCI World, pesi arrotondati del 2026. Circa il 73% è negli Stati Uniti. I nomi cambiano nel tempo.</p></section>`);
  },

  run() {
    const data = values(), nextStop = STOPS.map(y => y - FIRST + 1).find(n => n > at) ?? YEARS, from = at;
    show('run', `<section class="sky"><div class="body top"><h1 id="anno"></h1><p class="big" id="valore"></p></div><div id="grafico"></div></section>
      <section class="body"><button class="btn quiet" data-do="salta">Avanti veloce</button></section>`);
    const draw = n => { $('anno').textContent = FIRST + n - 1; $('valore').textContent = eur(data[n]); $('grafico').innerHTML = chart(data, n); };
    skip = () => { cancelAnimationFrame(frame); at = nextStop; views[at === YEARS ? 'fine' : 'scelta'](); };
    if (calm) { draw(nextStop); return; }
    const t0 = performance.now();
    let last = -1;
    const tick = now => {
      const n = Math.min(nextStop, from + 1 + Math.max(0, Math.floor((now - t0) / 450)));
      if (n !== last) draw(last = n);
      if (now - t0 > (nextStop - from) * 450 + 500) return skip();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  },

  scelta() {
    const data = values(), year = FIRST + at - 1, inside = invested();
    show('scelta', `<section class="sky storm"><div class="body top"><h1>${year}: mercato giù del ${drop(year)}%</h1></div>${chart(data, at)}</section>
      <section class="body"><div class="now">${inside ? `${monthly ? `<p>Hai versato<b>${eur(put(at))}</b></p>` : `<p>Avevi<b>${eur(Math.max(...data.slice(0, at + 1)))}</b></p>`}<p>Ora hai<b>${eur(data[at])}</b></p>` : `<p>Sei fuori dal mercato<b>${eur(data[at])}</b></p>`}</div>
      <p>Nessuno sa se scenderà ancora. <strong>Cosa fai?</strong></p>
      <div class="actions"><button class="btn quiet" data-flip="no">${inside ? 'Tengo tutto' : 'Resto fuori'}</button><button class="btn quiet" data-flip="si">${inside ? 'Vendo tutto' : 'Rientro'}</button></div></section>`);
  },

  fine() {
    const mine = values().at(-1), held = simulate(sum, {}, monthly).at(-1), total = put(YEARS), moved = STOPS.some(y => flips[y]);
    show('fine', `<section class="sky"><div class="body top"><h1>Hai ${eur(mine)}</h1><p class="total">Hai versato ${eur(total)} in 30 anni</p></div>${chart(values(), YEARS)}</section>
      <section class="body"><div class="lines" id="confronto">${bar('Sempre investiti', held, held, !moved)}${moved ? bar('Le tue scelte', mine, held, true) : ''}${bar('Fermi sul conto', total, held)}</div>
      <p>Con i prezzi saliti del 2% l'anno, comprano quanto <strong>${eur(buys(mine, YEARS, INFLATION))}</strong> del 1996.</p>
      <button class="btn" data-do="rischi">Avanti: può andare male?</button>
      <p class="hint">Indice MSCI World in dollari, dividendi reinvestiti. Cambio, costi e tasse avrebbero modificato il risultato.</p></section>`);
  },

  rischi() {
    show('rischi', `<section class="body"><h1>Sì, può andare male</h1>
      <ul class="facts"><li>Chi ha investito a fine 1999, dieci anni dopo era ancora sotto del 2%.</li><li>In Giappone la borsa ha impiegato 34 anni per tornare al record del 1989.</li><li>Il passato non garantisce il futuro.</li></ul>
      <h2>E adesso?</h2>
      <button class="btn" data-do="quiz">È il momento giusto per me?</button><button class="btn quiet" data-esci="no">Non fa per me</button><button class="btn quiet" data-do="cifra">Ricomincio</button></section>`);
  },
};

// good: la risposta che non richiede altro. Ogni altra risposta, "Non so" compreso, porta a un'azione.
const QUESTIONS = [
  {ask: 'Hai debiti costosi?', help: 'Per esempio carte a rate o prestiti personali.', good: 'no', todo: ['Riduci i debiti costosi', 'Scrivi quanto devi e a che tasso. Parti da quello più alto.']},
  {ask: 'Hai da parte tre mesi di spese?', help: 'Per un imprevisto, senza dover vendere nulla.', good: 'si', todo: ['Crea una riserva', 'Calcola tre mesi di spese e mettili da parte sul conto, un po\' ogni mese.']},
  {ask: 'Questi soldi ti servono entro dieci anni?', help: 'Per esempio casa, auto o studi.', good: 'no', todo: ['Separa i soldi che ti servono presto', 'Quelli non vanno in borsa: potresti averne bisogno durante un crollo.']},
  {ask: '10.000 € diventano 6.000 €. Vendi?', help: 'Pensa a cosa hai provato nel crollo.', good: 'no', todo: ['Trova la perdita che sopporti', 'Rifai la prova con una cifra più bassa, finché il crollo non ti fa vendere.']},
  {ask: 'Sai spiegare che cos\'è un ETF?', help: 'Con parole tue, a un amico.', good: 'si', todo: ['Impara le basi', 'Leggi la parte sugli investimenti nel sito della Consob, poi prova a spiegarla a qualcuno.']},
];
const READY = [
  ['Scegli una cifra', 'Solo soldi che puoi lasciare fermi dieci anni.'],
  ['Confronta i costi', 'Leggi il documento informativo (KID) di almeno tre ETF World.'],
  ['Controlla chi te lo offre', 'Cerca banca o intermediario sul sito della Consob.'],
  ['Hai dubbi? Chiedi', 'Un consulente finanziario autonomo si paga a parcella e deve essere iscritto all\'albo OCF.'],
];

views.domanda = () => {
  const n = answers.length, q = QUESTIONS[n];
  show('domanda', `<section class="body"><p class="hint">Domanda ${n + 1} di ${QUESTIONS.length}</p><h1>${q.ask}</h1><p>${q.help}</p>
    <div class="actions"><button class="btn quiet" data-risposta="si">Sì</button><button class="btn quiet" data-risposta="no">No</button><button class="btn quiet" data-risposta="boh">Non so</button></div></section>`);
};
views.esito = () => {
  const missing = QUESTIONS.filter((q, i) => answers[i] !== q.good).map(q => q.todo), ready = !missing.length;
  const [first, ...rest] = ready ? READY : missing;
  show('esito', `<section class="sky"><div class="body"><h1>${ready ? 'Le basi ci sono' : 'Non ancora'}</h1><p class="total">${ready ? 'Puoi iniziare a informarti sul serio, senza fretta.' : missing.length === 1 ? 'Prima c\'è una cosa da sistemare.' : `Prima ci sono ${missing.length} cose da sistemare.`}</p></div></section>
    <section class="body"><div class="week"><p>Comincia da qui</p><h2>${first[0]}</h2><p>${first[1]}</p></div>
    ${rest.length ? `<h2>Poi</h2><ol class="facts" start="2">${rest.map(([t, d]) => `<li><strong>${t}.</strong> ${d}</li>`).join('')}</ol>` : ''}
    <p class="note">Diffida di chi ti promette guadagni o ti mette fretta.</p>
    <p><a href="https://www.consob.it" target="_blank" rel="noopener">Sito della Consob</a></p>
    <button class="btn quiet" data-do="cifra">Rifai la prova</button>
    <p class="hint">Cinque domande non sono una consulenza: non conoscono la tua situazione. Le risposte non vengono salvate.</p></section>`);
};
const exits = {
  no: ['Va benissimo', '<p>Investire non è obbligatorio. Tieni una riserva per le emergenze e confronta quanto rendono i conti di risparmio.</p>'],
};

document.addEventListener('click', e => {
  if (performance.now() < lockUntil) { e.preventDefault(); e.stopPropagation(); }
}, true);
main.addEventListener('input', e => {
  if (e.target.id === 'somma') sum = Number(e.target.value) * 100;
  else if (e.target.id === 'mese') monthly = Number(e.target.value) * 100;
  else return;
  $('scelti').textContent = eur(sum);
  $('mensili').textContent = eur(monthly);
  main.querySelector('.btn').disabled = !(sum + monthly);
});
main.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset;
  if (!d) return;
  if (d.flip) { if (d.flip === 'si') flips[FIRST + at - 1] = true; views.run(); }
  if (d.risposta) { answers.push(d.risposta); views[answers.length === QUESTIONS.length ? 'esito' : 'domanda'](); }
  if (d.do === 'quiz') { answers = []; views.domanda(); }
  if (d.do === 'prima') { if (answers.length) { answers.pop(); views.domanda(); } else views.rischi(); }
  if (d.do === 'salta') skip();
  if (d.do === 'parti') { flips = {}; at = 0; views.run(); }
  if (['cifra', 'conto', 'mondo', 'fine', 'rischi'].includes(d.do)) { cancelAnimationFrame(frame); views[d.do](); }
  if (d.esci) {
    const [title, body] = exits[d.esci];
    show('uscita', `<section class="body"><h1>${title}</h1>${body}<button class="btn quiet" data-do="rischi">Indietro</button></section>`);
  }
});
addEventListener('resize', () => {
  const svg = main.querySelector('.chart');
  if (svg && ['scelta', 'fine'].includes(phase)) svg.outerHTML = chart(values(), at);
});
views.cifra(false);
