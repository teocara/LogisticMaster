import {formatEuro} from './rules.js';
import {silo} from './screens.js';
import {MONTHS, STORIES, buys, dropAt, prices, simulate} from './market.js';

const main = document.getElementById('main'), $ = id => document.getElementById(id);
const eur = c => formatEuro(Math.round(c / 100) * 100);
const years = m => { const y = Math.floor(m / 12); return y === 0 ? 'Primo anno' : y === 1 ? 'Dopo 1 anno' : `Dopo ${y} anni`; };
const LABELS = {keep: 'Continuare a investire', stop: 'Fermarsi e tenere tutto', sell: 'Vendere tutto'};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const forced = new URLSearchParams(location.search).get('storia');

const idle = {sum: 1000000, years: 10, prices: 2};
const tens = c => formatEuro(Math.round(c / 1000) * 1000);
let g, phase = 'conto', played = [], frame = 0, lockUntil = 0;
const story = () => STORIES[g.id];
const run = (id = g.id, crash = g.crash, later = g.later) => simulate(prices(id), g.monthly, {crashAt: STORIES[id].crash, crash, later});

function pick() {
  if (Object.hasOwn(STORIES, forced ?? '')) return forced;
  const all = Object.keys(STORIES);
  let left = all.filter(id => !played.includes(id));
  if (!left.length) { left = all.filter(id => id !== played.at(-1)); played = []; }
  return left[Math.floor(Math.random() * left.length)];
}

function chart(data, month) {
  const W = main.clientWidth, H = Math.min(330, Math.max(230, W * .6)), base = H - 26, top = 34;
  const seen = data.slice(0, month + 1);
  const max = Math.max(g.monthly * 12, ...seen.map(p => Math.max(p.value, p.paid)));
  const x = m => m / MONTHS * W, y = v => base - v / max * (base - top);
  const path = k => seen.map((p, m) => `${m ? 'L' : 'M'}${x(m).toFixed(1)} ${y(p[k]).toFixed(1)}`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${years(month)}: versati ${eur(seen.at(-1).paid)}, valore ${eur(seen.at(-1).value)}">
    <path class="crop" d="${path('value')}L${x(month)} ${base}L0 ${base}z"/><rect class="field-near" y="${base}" width="${W}" height="26"/>
    <path class="paid" d="${path('paid')}"/><path class="edge" d="${path('value')}"/>
    <text x="16" y="22">Linea tratteggiata: quanto hai versato</text></svg>`;
}
const figures = p => `<div class="now"><p>Hai versato<b>${eur(p.paid)}</b></p><p>Ora vale<b>${eur(p.value)}</b></p></div>`;

function show(name, html, focus = true) {
  phase = name;
  main.dataset.fase = name;
  main.innerHTML = html;
  lockUntil = performance.now() + 400; // il secondo tocco non deve decidere al posto tuo
  if (focus) { scrollTo(0, 0); const h = main.querySelector('h1'); h.tabIndex = -1; h.focus({preventScroll: true}); }
}

const chips = (name, legend, list, now) => `<fieldset><div class="amounts" role="radiogroup" aria-labelledby="l-${name}"><legend id="l-${name}">${legend}</legend>
  ${list.map(([id, v, t]) => `<label><input type="radio" name="${name}" id="${id}" value="${v}" ${v === now ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>`;

function idleResult() {
  const {sum, years: y, prices: p} = idle, left = buys(sum, y, p), share = left / sum * 100;
  $('silos').innerHTML = `<svg class="chart" viewBox="0 0 360 250" role="img" aria-label="Sul conto restano ${eur(sum)}, ma comprano quanto ${tens(left)} di oggi">
    <path class="hill" d="M-900 178H0q90-40 190-12t170-14h900v98H-900z"/><path class="field-far" d="M-900 206H0q120-22 360 0h900v44H-900z"/>
    ${silo(62, 96, 146, 100, 'a')}${silo(204, 96, 146, share, 'b')}<rect class="field-near" x="-900" y="220" width="2160" height="30"/>
    <text class="on" x="110" y="240">Sul conto</text><text class="on" x="252" y="240">Cosa compri</text></svg>`;
  $('potere').innerHTML = `<p>Tra ${y === 1 ? '1 anno' : `${y} anni`} sul conto leggi ancora ${eur(sum)}, ma comprano quanto</p><p class="big">${tens(left)}</p>
    <p>${p ? `di oggi. Il numero non cambia, le cose che puoi comprarci sì: circa il ${Math.round(100 - share)}% in meno.` : 'di oggi. Se i prezzi restano fermi, non perdi nulla.'}</p>`;
  $('anni-v').textContent = y === 1 ? '1 anno' : `${y} anni`;
}

const views = {
  conto(focus = true) {
    show('conto', `<section class="sky"><div class="body top"><h1>Cosa succede ai soldi fermi sul conto?</h1></div><div id="silos"></div></section>
      <section class="body"><div class="week" id="potere"></div>
      <form id="fermi">
        <div class="field"><label for="anni">Per quanto tempo: <span id="anni-v"></span></label><input type="range" id="anni" min="1" max="20" value="${idle.years}"></div>
        ${chips('somma', 'Quanti soldi', [1000, 5000, 10000, 20000].map(e => [`s${e}`, e * 100, eur(e * 100)]), idle.sum)}
        ${chips('prezzi', 'Quanto salgono i prezzi ogni anno', [0, 1, 2, 4].map(p => [`p${p}`, p, `${p}%`]), idle.prices)}
      </form>
      <p class="hint">Sono ipotesi. In Italia i prezzi sono saliti in media del 5,7% nel 2023 e dell'1,5% nel 2025 (Istat).</p>
      <h2>Allora è sbagliato tenerli lì?</h2>
      <p>No. I soldi per le emergenze e quelli che ti servono presto devono restare disponibili. E se il conto paga interessi, recuperi una parte della perdita, o tutta.</p>
      <p>La domanda riguarda solo i soldi che non ti servono per molti anni: lì ogni scelta ha un rischio. Fermi perdono valore piano, investiti possono crescere oppure calare molto.</p>
      <button class="btn" data-do="prova">E se li investissi? Prova</button></section>`, focus);
    idleResult();
  },

  start(focus = true) {
    g = {monthly: g?.monthly ?? 5000, crash: 'keep', later: 'stay', month: 0, id: 'ripresa'};
    show('start', `<section class="sky"><div class="body top"><h1>Prova a investire senza soldi</h1></div>${chart(run(), STORIES.ripresa.crash)}</section>
      <section class="body"><p>Vivi dieci anni in pochi minuti. A un certo punto arriverà un crollo e deciderai tu che cosa fare.</p>
      <p>Può andare bene o male. A volte finirai in perdita, come può succedere davvero.</p>
      <form id="via"><fieldset><div class="amounts" role="radiogroup" aria-labelledby="q"><legend id="q">Quanti soldi finti metti ogni mese?</legend>
      ${[2500, 5000, 10000, 20000].map(c => `<label><input type="radio" name="cifra" id="c${c / 100}" value="${c}" ${c === g.monthly ? 'checked' : ''}>${eur(c)}</label>`).join('')}</div></fieldset>
      <button class="btn">Inizia i dieci anni</button></form><button class="btn quiet" data-do="conto">Rivedi i soldi fermi sul conto</button></section>`, focus);
  },

  run() {
    const data = run();
    const stop = g.month < story().crash ? story().crash : g.month === story().crash && g.crash !== 'keep' ? story().crash + 12 : MONTHS;
    show('run', `<section class="sky"><div class="body top"><h1 id="quando"></h1></div><div id="grafico"></div></section>
      <section class="body"><div id="cifre"></div><button class="btn quiet" data-do="salta">Vai avanti veloce</button></section>`);
    const draw = m => { $('quando').textContent = years(m); $('grafico').innerHTML = chart(data, m); $('cifre').innerHTML = figures(data[m]); };
    const from = g.month, t0 = performance.now();
    const arrive = () => {
      cancelAnimationFrame(frame);
      g.month = stop;
      views[stop === MONTHS ? 'end' : stop === story().crash ? 'crash' : 'later']();
    };
    g.skip = arrive;
    if (calm) { draw(stop); return; }
    let last = -1;
    const tick = now => {
      const m = Math.min(stop, from + Math.floor((now - t0) / 170));
      if (m !== last) draw(last = m);
      if (m >= stop) return arrive();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  },

  crash() {
    const data = run(), p = data[g.month];
    show('crash', `<section class="sky storm"><div class="body top"><h1>Il mercato è crollato del ${dropAt(prices(g.id), g.month)}%</h1></div>${chart(data, g.month)}</section>
      <section class="body">${figures(p)}<p><strong>${p.value < p.paid ? `Oggi hai ${eur(p.paid - p.value)} in meno di quanto hai versato.` : `Hai ancora ${eur(p.value - p.paid)} in più di quanto hai versato, ma molto meno di prima.`}</strong> Nessuno sa se il peggio è passato.</p>
      <h2>Che cosa fai?</h2><div class="actions">
      <button class="btn quiet" data-crash="keep">Continuo a investire ogni mese</button>
      <button class="btn quiet" data-crash="stop">Tengo tutto, ma smetto di aggiungere</button>
      <button class="btn quiet" data-crash="sell">Vendo tutto</button></div>
      <p class="hint">Se ti fermi o vendi, i ${eur(g.monthly)} al mese restano sul conto.</p></section>`);
  },

  later() {
    const data = run(), price = prices(g.id), now = price[g.month], then = price[story().crash];
    const change = Math.round(Math.abs(now / then - 1) * 100);
    show('later', `<section class="sky"><div class="body top"><h1>È passato un anno</h1></div>${chart(data, g.month)}</section>
      <section class="body">${figures(data[g.month])}<p>Dal giorno della tua scelta il mercato è ${now > then ? 'salito' : 'sceso'} del ${change}%. Potrebbe ancora salire o scendere.</p>
      <h2>Che cosa fai?</h2><div class="actions"><button class="btn quiet" data-later="resume">${g.crash === 'sell' ? 'Rientro con tutto' : 'Ricomincio a investire ogni mese'}</button>
      <button class="btn quiet" data-later="stay">Resto così</button></div></section>`);
  },

  end() {
    if (!played.includes(g.id)) played.push(g.id);
    const data = run(), p = data.at(-1), diff = p.value - p.paid;
    const line = (label, v, max, mine) => `<div class="pot ${mine ? 'mine' : ''}"><div class="row"><span>${label}</span><span class="${v < p.paid ? 'loss' : ''}">${eur(v)}</span></div><div class="bar" aria-hidden="true"><i style="width:${v / max * 100}%"></i></div></div>`;
    const choices = ['keep', 'stop', 'sell'].map(c => [LABELS[c], run(g.id, c, 'stay').at(-1).value, c === g.crash && g.later === 'stay']);
    if (g.later === 'resume') choices.push([g.crash === 'sell' ? 'Vendere e poi rientrare' : 'Fermarsi e poi ricominciare', p.value, true]);
    choices.push(['Lasciare tutto sul conto', p.paid, false]);
    const stories = Object.keys(STORIES).map(id => [STORIES[id].name, run(id).at(-1).value, id === g.id]);
    const top = l => Math.max(p.paid, ...l.map(r => r[1]));
    const best = choices.reduce((a, b) => (b[1] > a[1] ? b : a));
    show('end', `<section class="sky ${diff < 0 ? 'storm' : ''}"><div class="body top"><h1>${Math.abs(diff) < 100 ? 'Sei in pari' : diff > 0 ? `Hai ${eur(diff)} in più` : `Hai perso ${eur(-diff)}`}</h1><p>Dopo dieci anni</p></div>${chart(data, MONTHS)}</section>
      <section class="body">${figures(p)}
      <h2>Le altre scelte, nella stessa storia</h2><div class="lines" id="scelte">${choices.map(([n, v, me]) => line(n + (me ? ' (la tua scelta)' : ''), v, top(choices), me)).join('')}</div>
      <p>Qui sarebbe finita meglio: <strong>${best[0].toLowerCase()}</strong>. Durante il crollo, però, nessuno poteva saperlo.</p>
      <h2>E con i prezzi saliti?</h2>
      <p id="oggi">Se i prezzi salgono del 2% all'anno, i tuoi ${eur(p.value)} comprano quanto ${eur(buys(p.value, 10, 2))} di oggi. I ${eur(p.paid)} lasciati sul conto senza interessi, quanto ${eur(buys(p.paid, 10, 2))}.</p>
      <h2>Le tue scelte, in altre storie</h2><div class="lines" id="storie">${stories.map(([n, v, me]) => line(n + (me ? ' (questa)' : ''), v, top(stories), me)).join('')}</div>
      <p>In rosso, i casi in cui avresti meno di ${eur(p.paid)}, cioè quanto hai messo. Le storie sono inventate: non dicono quanto è probabile ciascuna. Costi e tasse sono esclusi.</p>
      <h2>Si può perdere tutto?</h2>
      <p>Con una sola azienda, sì: può fallire. Un fondo diversificato ne contiene molte insieme, quindi perdere tutto è molto meno probabile. Un calo del 40% o più, invece, può capitare, e recuperare può richiedere anni.</p>
      <button class="btn" data-do="ancora">Prova un'altra storia</button>
      <h2>E adesso, come ti senti?</h2><div class="actions">
      <button class="btn quiet" data-esci="capire">Vorrei capirne di più</button><button class="btn quiet" data-esci="nonancora">Non ancora</button><button class="btn quiet" data-esci="no">Non fa per me</button></div></section>`);
  },
};

const exits = {
  capire: ['Prima dei soldi veri', `<p>Se una di queste risposte è no, comincia da lì. Non c'è fretta.</p>
    <ul class="checks">${['Non ho debiti costosi, come carte a rate', 'Ho una riserva per le emergenze, per esempio tre mesi di spese', 'Questi soldi non mi servono per almeno cinque anni', 'Un calo del 40% non mi toglierebbe il necessario', 'So quanto pago ogni anno di costi', 'Ho controllato sui siti di Consob e Banca d\'Italia che chi mi offre il servizio sia autorizzato'].map((t, i) => `<li><label><input type="checkbox" id="k${i}"> ${t}</label></li>`).join('')}</ul>
    <p class="note">Diffida di chi promette guadagni sicuri o ti mette fretta, anche se te lo presenta un amico.</p>`],
  nonancora: ['Va bene così', '<p>Aspettare è una scelta sensata, soprattutto se non hai ancora una riserva per le emergenze o se i soldi ti servono presto.</p><p>Se vuoi fare un solo passo, metti da parte una piccola cifra ogni mese su un conto di risparmio. Potrai decidere più avanti.</p>'],
  no: ['Va benissimo', '<p>Investire non è obbligatorio, e sapere che non fa per te è utile. Nessuno dovrebbe convincerti del contrario.</p><p>Puoi comunque proteggerti con una riserva per le emergenze e confrontando quanto rendono i conti di risparmio.</p>'],
};

document.addEventListener('click', e => {
  if (performance.now() < lockUntil) { e.preventDefault(); e.stopPropagation(); }
}, true);
main.addEventListener('input', e => {
  if (phase !== 'conto') return;
  const v = Number(e.target.value);
  if (e.target.id === 'anni') idle.years = v; else idle[e.target.name === 'somma' ? 'sum' : 'prices'] = v;
  idleResult();
});
main.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id !== 'via') return;
  g = {monthly: Number(new FormData(e.target).get('cifra')), id: pick(), crash: 'keep', later: 'stay', month: 0};
  views.run();
});
main.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset;
  if (!d) return;
  if (d.crash) { g.crash = d.crash; views.run(); }
  if (d.later) { g.later = d.later; g.month++; views.run(); }
  if (d.do === 'salta') g.skip();
  if (d.do === 'conto') views.conto();
  if (d.do === 'ancora' || d.do === 'prova') views.start();
  if (d.do === 'risultato') views.end();
  if (d.esci) {
    const [title, body] = exits[d.esci];
    show('exit', `<section class="body"><h1>${title}</h1>${body}<p class="hint">Questa pagina spiega, non consiglia prodotti e non conosce la tua situazione.</p>
      <button class="btn" data-do="ancora">Prova un'altra storia</button><button class="btn quiet" data-do="risultato">Torna al risultato</button></section>`);
  }
});
addEventListener('resize', () => {
  const svg = main.querySelector('.chart');
  if (svg && !['run', 'exit', 'conto'].includes(phase)) svg.outerHTML = chart(run(), phase === 'start' ? STORIES.ripresa.crash : g.month);
});
views.conto(false);
lockUntil = 0;
