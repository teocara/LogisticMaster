import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEuro, formatEuro, weeksUntil, bufferTarget, weeklyTarget, allocate, streak, purchaseWeeks, illustrate, isLongTerm, grow} from '../rules.js';

test('amounts', () => {
  assert.equal(parseEuro('1.500,50'), 150050);
  assert.equal(parseEuro('1500.50'), 150050);
  assert.equal(parseEuro('1.500'), 150000);
  assert.equal(parseEuro(' 25 € '), 2500);
  assert.equal(parseEuro('25 euro'), 2500);
  assert.equal(parseEuro('EUR 25'), 2500);
  assert.equal(parseEuro('0'), 0);
  for (const bad of ['', 'abc', '-5', '1,2,3', '0.500', '1,500']) assert.equal(parseEuro(bad), null);
  assert.equal(formatEuro(150050), '1.500,50\u00a0€');
  assert.equal(formatEuro(5200), '52\u00a0€');
});
test('dates', () => {
  assert.equal(weeksUntil('2027-01-01', '2027-01-15'), 2);
  assert.equal(weeksUntil('2027-01-01', '2027-01-16'), 3);
  assert.equal(weeksUntil('2027-01-01', '2027-01-01'), 0);
  assert.equal(weeksUntil('2027-01-01', '2026-01-01'), 0);
  assert.equal(weeksUntil('2027-01-01', ''), 0);
  assert.equal(weeksUntil('2027-03-27', '2027-04-03'), 1); // clock change
  assert.equal(isLongTerm('2027-01-01', '2031-12-31'), false);
  assert.equal(isLongTerm('2027-01-01', '2032-01-01'), true);
});
test('weekly target', () => {
  assert.equal(bufferTarget(80000), 240000);
  assert.equal(weeklyTarget({goal: 300000, buffer: 240000, saved: 0, weeks: 104}), 5200);
  assert.equal(weeklyTarget({goal: 100000, buffer: 0, saved: 150000, weeks: 10}), 0);
  assert.equal(weeklyTarget({goal: 100000, buffer: 0, saved: 0, weeks: 0}), null);
});
test('buffer fills first', () => {
  assert.deepEqual(allocate(64000, 240000), {buffer: 64000, goal: 0});
  assert.deepEqual(allocate(250000, 240000), {buffer: 240000, goal: 10000});
});
test('streak pauses, never resets', () => {
  assert.equal(streak(['saved', 'missed', 'saved', 'skipped']), 2);
});
test('purchase cost', () => {
  assert.equal(purchaseWeeks(2000, 5200), 'meno di una settimana');
  assert.equal(purchaseWeeks(6000, 5200), 'circa 1 settimana');
  assert.equal(purchaseWeeks(10400, 5200), 'circa 2 settimane');
  assert.equal(purchaseWeeks(6000, 0), null);
  assert.equal(purchaseWeeks(6000, null), null);
});
test('illustration', () => {
  assert.equal(illustrate(10000, 10, 0), 1200000);
  assert.ok(illustrate(10000, 10, -2) < 1200000);
  assert.ok(illustrate(10000, 10, 6) > illustrate(10000, 10, 3));
});
test('single amount growth', () => {
  assert.equal(grow(6000, 10, 3), 8063);
  assert.equal(grow(6000, 10, 0), 6000);
});
