// Indice MSCI World, rendimento annuo netto in dollari (dividendi reinvestiti).
// 2012-2025: scheda MSCI "MSCI World Index (USD)". 1996-2011: due raccolte concordi
// (adrianoriggi.it/mercati, alphacubator.com/analysis/WORLD.X). Costi e tasse esclusi.
export const FIRST = 1996;
export const RETURNS = [
  13.48, 15.76, 24.34, 24.93, -13.18, -16.82, -19.89, 33.11, 14.72, 9.49,
  20.07, 9.04, -40.71, 29.99, 11.76, -5.54, 15.83, 26.68, 4.94, -0.87,
  7.51, 22.40, -8.71, 27.67, 15.90, 21.82, -18.14, 23.79, 18.67, 21.09,
];
// Fine degli anni in cui la simulazione chiede che cosa fare.
export const STOPS = [2002, 2008];

// Valore a inizio 1996 e poi alla fine di ogni anno.
// flips: {2002: true} vuol dire che a fine 2002 si esce, o si rientra se si era fuori.
// monthly: versamento a inizio mese, con la crescita dell'anno divisa in 12 parti uguali.
// Chi è uscito continua a mettere da parte gli stessi soldi, ma sul conto.
export function simulate(sum, flips, monthly = 0) {
  let value = sum, invested = true;
  return [sum, ...RETURNS.map((r, i) => {
    const step = invested ? (1 + r / 100) ** (1 / 12) : 1;
    for (let k = 0; k < 12; k++) value = (value + monthly) * step;
    if (flips[FIRST + i]) invested = !invested;
    return Math.round(value);
  })];
}
export const paid = (sum, monthly, years) => sum + monthly * 12 * years;

// Calo del mercato, in percentuale, dal massimo di fine anno precedente.
export function drop(year) {
  const market = simulate(1e8, {}).slice(0, year - FIRST + 2);
  let from = market.length - 1;
  while (from > 0 && market[from - 1] > market[from]) from--;
  return Math.round((1 - market.at(-1) / market[from]) * 100);
}

// Quanto comprano questi soldi, ai prezzi di partenza, se i prezzi salgono ogni anno.
export const buys = (cents, years, inflationPct) => Math.round(cents / (1 + inflationPct / 100) ** years);
