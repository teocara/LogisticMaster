// Regole di Granary. Importi in centesimi, date come AAAA-MM-GG.

export function parseEuro(text) {
  const t = String(text).replace(/euro?|€|\s/gi, '');
  const m = t.match(/^(\d{1,9})(?:[.,](\d{1,2}))?$/)
    ?? t.match(/^([1-9]\d{0,2}(?:\.\d{3}){1,2})(?:,(\d{1,2}))?$/);
  if (!m) return null;
  return Number(m[1].replaceAll('.', '')) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

export function formatEuro(cents) {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency', currency: 'EUR', useGrouping: 'always',
    minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2,
  }).format(cents / 100);
}

const DAY = 86400000;

export function addDays(date, days) {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

export function weeksUntil(today, date) {
  const days = (Date.parse(date) - Date.parse(today)) / DAY;
  return days > 0 ? Math.ceil(days / 7) : 0;
}

export function isLongTerm(today, date) {
  return date >= `${Number(today.slice(0, 4)) + 5}${today.slice(4)}`;
}

export const bufferTarget = monthlyCents => monthlyCents * 3;

export function weeklyTarget({goal, buffer, saved, weeks}) {
  if (weeks <= 0) return null;
  return Math.ceil(Math.max(0, goal + buffer - saved) / (weeks * 100)) * 100;
}

export function allocate(savedCents, bufferCents) {
  const buffer = Math.min(savedCents, bufferCents);
  return {buffer, goal: savedCents - buffer};
}

export const streak = weeks => weeks.filter(w => w === 'saved').length;

export function purchaseWeeks(priceCents, weeklyCents) {
  if (!weeklyCents) return null;
  const weeks = priceCents / weeklyCents;
  if (weeks < 1) return 'meno di una settimana';
  const n = Math.round(weeks);
  return n === 1 ? 'circa 1 settimana' : `circa ${n} settimane`;
}

// Valore finale di un versamento mensile a un tasso annuo ipotetico.
export function illustrate(monthlyCents, years, annualPct) {
  const rate = (1 + annualPct / 100) ** (1 / 12);
  let total = 0;
  for (let i = 0; i < years * 12; i++) total = total * rate + monthlyCents;
  return Math.round(total);
}

// Valore finale di un importo unico a un tasso annuo ipotetico.
export const grow = (cents, years, annualPct) => Math.round(cents * (1 + annualPct / 100) ** years);
