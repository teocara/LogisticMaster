import {copy} from './copy.js';
import {formatEuro as eur, illustrate, isLongTerm} from './rules.js';

export const escapeHtml = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const pct = (part, whole) => (whole > 0 ? Math.min(100, Math.floor(part / whole * 100)) : 100);
const weeksText = n => `${n} ${n === 1 ? 'settimana' : 'settimane'} di risparmio`;
const plain = cents => (cents ? (cents / 100).toFixed(cents % 100 ? 2 : 0).replace('.', ',') : '');

const field = (id, label, {value = '', hint = '', type = 'text', attrs = ''} = {}) => `
  <div class="field"><label for="${id}">${label}</label>
    ${hint ? `<p class="hint" id="${id}-h">${hint}</p>` : ''}
    <input id="${id}" type="${type}" value="${escapeHtml(value)}" autocomplete="off" ${attrs} aria-describedby="${hint ? id + '-h ' : ''}${id}-e">
    <p class="error" id="${id}-e"></p></div>`;
const money = (id, label, opts = {}) => field(id, label, {...opts, attrs: 'inputmode="decimal"'});

function silo(x, w, h, fill, id) {
  const top = 218 - h, level = h * fill / 100;
  return `<g transform="translate(${x} 0)">
    <path class="cast" d="M${w} 218l46 14H10L0 218z"/>
    <clipPath id="${id}"><rect y="${top}" width="${w}" height="${h}" rx="4"/></clipPath>
    <g clip-path="url(#${id})">
      <rect class="tank" y="${top}" width="${w}" height="${h}"/>
      ${fill ? `<path class="grain" d="M0 ${218 - level + 5}q${w / 2} -13 ${w} 0V218H0z"/>` : ''}
      <rect class="shade" x="${w * .68}" y="${top}" width="${w * .32}" height="${h}"/>
      ${[1, 2, 3].map(i => `<path class="ring" d="M0 ${top + h * i / 4}h${w}"/>`).join('')}
    </g>
    <path class="roof" d="M-6 ${top + 4}L${w / 2} ${top - 28}L${w + 6} ${top + 4}z"/>
    <path class="roof2" d="M${w / 2} ${top - 28}L${w + 6} ${top + 4}H${w * .62}z"/>
  </g>`;
}
const poppy = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="stem" d="M0 0q3 14-1 30"/><path class="petal" d="M-11-2C-14-13-3-15 0-9 3-15 14-13 11-2 9 7-9 7-11-2z"/><circle class="seed" cy="-3" r="3"/></g>`;
const scene = (a, b, label) => `<svg class="scene" viewBox="0 0 360 250" role="img" aria-label="${label}">
  <path class="hill" d="M-900 178H0q90-40 190-12t170-14h900v98H-900z"/>
  <path class="field-far" d="M-900 206H0q120-22 360 0h900v44H-900z"/>
  ${silo(74, 84, 104, a, 's1')}${silo(196, 100, 150, b, 's2')}
  <path class="field-near" d="M-900 228H0q170-14 360 4h900v18H-900z"/>
  ${poppy(30, 214, 1.1)}${poppy(54, 224, .8)}${poppy(322, 212, 1)}${poppy(342, 222, .75)}
</svg>`;

const bar = (label, part, whole) => `<div class="pot"><div class="row"><h2>${label}</h2><p>${eur(part)} di ${eur(whole)}</p></div>
  <div class="bar" aria-hidden="true"><i style="width:${pct(part, whole)}%"></i></div></div>`;

export const screens = {
  inizio: s => `
    <section class="sky">${scene(35, 60, 'Due silos di grano: uno per le emergenze, uno per il tuo obiettivo')}</section>
    <section class="body">
      <h1 tabindex="-1">Un po' alla volta, ogni settimana</h1>
      <p>Scegli per cosa risparmiare e Granary ti dice quanto mettere da parte. Prima riempi una riserva per le emergenze, poi il tuo obiettivo.</p>
      <p class="note">${copy.custody}</p>
      <a class="btn" href="#${s.goal ? 'settimana' : 'obiettivo'}">${s.goal ? 'Vai alla tua settimana' : 'Crea il tuo obiettivo'}</a>
    </section>`,

  obiettivo: s => {
    const g = s.goal;
    return `<section class="body"><h1 tabindex="-1">${g ? 'Modifica il tuo obiettivo' : 'Il tuo obiettivo'}</h1>
    <form id="form-obiettivo" novalidate>
      ${field('name', 'Per cosa risparmi?', {value: g?.name, hint: 'Per esempio: un viaggio', attrs: 'maxlength="60"'})}
      ${money('amount', 'Quanto ti serve, in euro?', {value: plain(g?.amount)})}
      ${field('date', 'Entro quando?', {value: g?.date, type: 'date'})}
      ${money('saved', 'Quanto avevi già da parte prima di iniziare?', {value: g ? plain(g.saved) || '0' : '', hint: 'Se parti da zero, scrivi 0'})}
      ${money('monthly', 'Quanto spendi al mese per l\'essenziale?', {value: g ? plain(g.monthly) || '0' : '', hint: 'Casa, cibo, bollette, trasporti. Serve a calcolare una riserva di tre mesi.'})}
      <button class="btn" id="salva">Calcola la mia quota</button>
    </form></section>`;
  },

  settimana: s => {
    const done = s.target === 0;
    return `
    <section class="sky">
      <div class="body top"><h1 tabindex="-1">Settimana ${s.currentWeek}</h1><p id="serie">${weeksText(s.streak)}</p></div>
      ${scene(pct(s.buffer.saved, s.buffer.target), pct(s.goalSaved, s.goal.amount), `Riserva piena al ${pct(s.buffer.saved, s.buffer.target)}%, obiettivo al ${pct(s.goalSaved, s.goal.amount)}%`)}
    </section>
    <section class="body">
      <div class="week"><h2>Questa settimana</h2>
        ${s.target === null ? `<p>${copy.datePassed}</p><a class="link" href="#obiettivo">Cambia la data</a>`
          : done ? '<p class="big">Hai raggiunto il tuo obiettivo</p>'
          : `<p class="big">${eur(s.thisWeek)} <span>di ${eur(s.target)}</span></p>`}
      </div>
      <a class="btn" href="#versamento">Ho messo da parte dei soldi</a>
      ${s.skipped ? '<p class="note">Settimana saltata. Le settimane che hai già fatto restano.</p>'
        : s.thisWeek ? '' : '<button class="btn quiet" id="salta">Salta questa settimana</button>'}
      ${bar('Riserva per le emergenze', s.buffer.saved, s.buffer.target)}
      ${bar(escapeHtml(s.goal.name), s.goalSaved, s.goal.amount)}
      <p class="hint">${copy.recorded}</p>
      ${s.target ? `<a class="link" href="#obiettivo">${copy.tooMuch}</a>` : ''}
      <details><summary>Strumenti per la prova</summary>
        <button class="btn quiet" id="prossima">Settimana successiva</button>
        <button class="btn quiet" id="ricomincia">Ricomincia</button></details>
    </section>`;
  },

  versamento: (s, ui = {}) => `<section class="body"><h1 tabindex="-1">Registra un movimento</h1>
    <p class="note">${copy.transferFirst}</p>
    <form id="form-versamento" novalidate>
      <fieldset><legend>Che cosa hai fatto?</legend>
        <label><input type="radio" name="tipo" id="deposito" checked> Ho messo da parte</label>
        <label><input type="radio" name="tipo" id="prelievo"> Ho ripreso dei soldi</label></fieldset>
      ${money('importo', 'Quanto, in euro?', {value: plain(ui.prefill)})}
      <button class="btn" id="salva">Registra</button>
      <a class="btn quiet" href="#settimana">Annulla</a>
    </form></section>`,

  acquisto: s => `<section class="poppy"><div class="body"><h1 tabindex="-1">Stai per comprare?</h1>
      <p>Scrivi il prezzo e guarda quanto pesa sul tuo obiettivo.</p></div></section>
    <section class="body"><form id="form-acquisto" novalidate>
      ${money('prezzo', 'Quanto costa, in euro?')}
      <button class="btn" id="pesa">Quanto pesa?</button></form>
      <div id="esito" aria-live="polite"></div></section>`,

  investire: s => {
    const long = isLongTerm(s.today, s.goal.date);
    const outcomes = [['Scenario negativo', -2], ['Scenario intermedio', 3], ['Scenario positivo', 6]].map(([n, p]) => [n, illustrate(10000, 10, p)]);
    const max = outcomes[2][1];
    return `<section class="body"><h1 tabindex="-1">Prima di investire</h1>
    ${s.buffer.saved < s.buffer.target ? `<div class="note"><strong>${copy.bufferFirst}</strong> Se arriva una spesa improvvisa, non sarai costretto a vendere nel momento sbagliato. Intanto puoi leggere la guida.</div>` : ''}
    ${long ? `<h2>Hai almeno cinque anni</h2>
      <p>Con tanto tempo davanti si può valutare di investire. Un fondo diversificato raccoglie molti titoli insieme: se uno va male, pesa meno sul totale. Non elimina il rischio.</p>
      <h2>I costi contano ogni anno</h2>
      <p>Commissioni e spese si pagano anche quando il valore scende. Su 10.000 €, l'1% all'anno è circa 100 € il primo anno.</p>
      <h2>Che cosa può succedere</h2>
      <p>100 € al mese per 10 anni: versi in tutto ${eur(1200000)}.</p>
      ${outcomes.map(([n, v]) => `<div class="pot"><div class="row"><h3>${n}</h3><p>${eur(Math.round(v / 10000) * 10000)}</p></div><div class="bar" aria-hidden="true"><i style="width:${v / max * 100}%"></i></div></div>`).join('')}
      <p><strong>Puoi perdere denaro.</strong> Il risultato può essere peggiore dello scenario negativo.</p>
      <p class="hint">Ipotesi inventate, non previsioni: -2%, 3% e 6% all'anno, prima di costi e tasse.</p>`
    : `<h2>Il tuo obiettivo è tra meno di cinque anni</h2>
      <p>I soldi che ti servono presto di solito restano su strumenti di risparmio, non in azioni. Se il mercato scende poco prima della data, potresti non avere il tempo di recuperare.</p>
      <p>Confronta quanto rende il conto, quanto costa e in quanto tempo puoi riavere i soldi.</p>`}
      <h2>Tasse</h2><p class="note">${copy.legal}</p>
      <h2>Tre domande prima di decidere</h2>
      <ul class="checks">${['So quanto potrei perdere', 'So quanto pago ogni anno', 'So quando posso riavere i soldi'].map((t, i) => `<li><label><input type="checkbox" id="check${i}"> ${t}</label></li>`).join('')}</ul>
      <p class="hint">Granary spiega, non consiglia prodotti. Prima di affidare soldi a qualcuno, controlla che sia autorizzato sui siti di Consob e Banca d'Italia.</p></section>`;
  },

  amici: () => `<section class="body"><h1 tabindex="-1">Risparmiare con gli amici</h1>
    <p>Vedete solo le settimane di risparmio. Importi e obiettivi restano privati.</p>
    <h2>Sfida d'inverno</h2><p class="hint">Esempio con nomi inventati</p>
    <ul id="sfida">${[['Marta', 6], ['Paolo', 5], ['Sara', 5]].map(([n, w]) => `<li><strong>${n}</strong><span class="ears" aria-hidden="true">${'<i></i>'.repeat(w)}</span><span>${weeksText(w)}</span></li>`).join('')}</ul>
    <p class="hint">Nel servizio reale potrai invitare fino a nove persone con un link e uscire quando vuoi.</p></section>`,
};
