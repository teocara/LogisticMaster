// Quattro storie di mercato inventate. Non sono previsioni ne' dati storici.
export const MONTHS = 120;
export const STORIES = {
  ripresa: {name: 'Crollo e ripresa', crash: 62, points: [[0, 100], [54, 131], [62, 79], [90, 118], [120, 158]]},
  tardi: {name: 'Crollo verso la fine', crash: 106, points: [[0, 100], [40, 125], [98, 165], [106, 99], [120, 112]]},
  discesa: {name: 'Discesa lunga', crash: 44, points: [[0, 100], [36, 112], [44, 80], [84, 50], [120, 58]]},
  scossa: {name: 'Scossa passeggera', crash: 58, points: [[0, 100], [52, 135], [58, 107], [120, 175]]},
};

export function prices(id) {
  const {points} = STORIES[id];
  return Array.from({length: MONTHS + 1}, (_, m) => {
    const i = Math.max(1, points.findIndex(([x]) => x >= m));
    const [[a, from], [b, to]] = [points[i - 1], points[i]];
    const t = (m - a) / (b - a);
    // Le piccole oscillazioni si annullano nei punti fissati.
    const wiggle = 0.05 * Math.sin(Math.PI * t) * Math.sin(m * 1.9);
    return from * (to / from) ** t * (1 + wiggle);
  });
}

export const dropAt = (price, month) => Math.round((1 - price[month] / Math.max(...price.slice(0, month + 1))) * 100);

// crash: keep | stop | sell. later (un anno dopo): resume | stay.
// Chi si ferma o vende continua a mettere la stessa cifra da parte, senza investirla.
export function simulate(price, monthly, {crashAt, crash = 'keep', later = 'stay'}) {
  let units = 0, cash = 0, investing = true;
  const out = [{paid: 0, value: 0}];
  for (let m = 1; m <= MONTHS; m++) {
    if (investing) units += monthly / price[m - 1]; else cash += monthly;
    out.push({paid: monthly * m, value: Math.round(units * price[m] + cash)});
    if (m === crashAt && crash !== 'keep') {
      investing = false;
      if (crash === 'sell') { cash = units * price[m]; units = 0; }
    }
    if (m === crashAt + 12 && crash !== 'keep' && later === 'resume') {
      investing = true;
      if (crash === 'sell') { units = cash / price[m]; cash = 0; }
    }
  }
  return out;
}

// Quanto comprano questi soldi, ai prezzi di oggi, se i prezzi salgono ogni anno.
export const buys = (cents, years, inflationPct) => Math.round(cents / (1 + inflationPct / 100) ** years);
