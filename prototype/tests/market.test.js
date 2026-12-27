import test from 'node:test';
import assert from 'node:assert/strict';
import {RETURNS, FIRST, STOPS, simulate, drop, buys, paid} from '../market.js';
const last = (...a) => simulate(10000000, ...a).at(-1);

test('thirty years of data, 1996 to 2025', () => {
  assert.equal(RETURNS.length, 30); assert.equal(FIRST, 1996);
  assert.equal(RETURNS[2008 - FIRST], -40.71); assert.equal(RETURNS[2025 - FIRST], 21.09);
});
test('growth matches the published long-run figure', () => {
  // MSCI: 7,53% annuo netto in dollari da fine 2000 ad agosto 2026, con +13,10% nel 2026.
  const since2001 = RETURNS.slice(5).reduce((p, r) => p * (1 + r / 100), 1.131);
  assert.ok(Math.abs((since2001 ** (1 / 25.67) - 1) * 100 - 7.53) < 0.05);
});
test('staying invested multiplies by about ten', () => {
  const all = simulate(10000000, {});
  assert.equal(all.length, 31); assert.equal(all[0], 10000000);
  assert.equal(Math.round(all.at(-1) / 1000000), 101);
});
test('selling freezes the value, coming back follows the market', () => {
  const out = simulate(10000000, {2002: true});
  assert.equal(out.at(-1), out[2002 - FIRST + 1]);
  assert.ok(last({2002: true, 2008: true}) > last({2002: true}));
  assert.ok(last({}) > last({2002: true, 2008: true}));
});
test('drops and the lost decade', () => {
  assert.deepEqual(STOPS.map(drop), [42, 41]);
  const lost = RETURNS.slice(2000 - FIRST, 2010 - FIRST).reduce((p, r) => p * (1 + r / 100), 1);
  assert.equal(Math.round((lost - 1) * 100), -2);
});
test('purchasing power', () => {
  assert.equal(buys(10000000, 30, 2), 5520709);
  assert.equal(buys(10000000, 0, 2), 10000000);
});
test('monthly payments', () => {
  assert.equal(paid(10000000, 20000, 30), 17200000);
  // Valore finale di ogni versamento, calcolato uno per uno.
  let sum = 0;
  RETURNS.forEach((r, y) => { for (let k = 0; k < 12; k++) sum += 20000 * (1 + r / 100) ** ((12 - k) / 12) * RETURNS.slice(y + 1).reduce((p, x) => p * (1 + x / 100), 1); });
  const only = simulate(0, {}, 20000);
  assert.ok(Math.abs(only.at(-1) - sum) < 2); console.log('200/mese:', only.at(-1) / 100);
  assert.ok(Math.abs(simulate(10000000, {}, 20000).at(-1) - only.at(-1) - simulate(10000000, {}).at(-1)) < 2);
  const out = simulate(0, {2002: true}, 20000);
  assert.equal(out.at(-1) - out[7], 20000 * 12 * 23);
});
