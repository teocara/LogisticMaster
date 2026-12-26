import test from 'node:test';
import assert from 'node:assert/strict';
import {MONTHS, STORIES, prices, simulate, dropAt, buys} from '../market.js';
const end = (id, crash, later) => simulate(prices(id), 5000, {crashAt: STORIES[id].crash, crash, later}).at(-1);

test('flat prices give back exactly what was paid', () => {
  const flat = Array(MONTHS + 1).fill(100);
  for (const crash of ['keep', 'stop', 'sell']) {
    const r = simulate(flat, 5000, {crashAt: 50, crash, later: 'resume'});
    assert.equal(r.length, MONTHS + 1);
    assert.deepEqual(r[0], {paid: 0, value: 0});
    assert.deepEqual(r.at(-1), {paid: 600000, value: 600000});
  }
});
test('after selling the value no longer moves with the market', () => {
  const r = simulate(prices('ripresa'), 5000, {crashAt: 62, crash: 'sell', later: 'stay'});
  assert.equal(r[100].value - r[99].value, 5000);
});
test('purchasing power', () => {
  assert.equal(buys(1000000, 10, 2), 820348);
  assert.equal(buys(1000000, 0, 4), 1000000);
  assert.equal(buys(1000000, 10, 0), 1000000);
});
test('the past does not depend on the choice', () => {
  for (const id in STORIES) {
    const at = c => simulate(prices(id), 5000, {crashAt: STORIES[id].crash, crash: c})[STORIES[id].crash];
    assert.deepEqual(at('keep'), at('sell'));
  }
});
test('coming back after selling follows the market again', () => {
  assert.notEqual(end('ripresa', 'sell', 'resume').value, end('ripresa', 'sell', 'stay').value);
  assert.notEqual(end('ripresa', 'stop', 'resume').value, end('ripresa', 'stop', 'stay').value);
});
test('stories are not rigged', () => {
  const ids = Object.keys(STORIES), keep = ids.map(id => end(id, 'keep').value);
  assert.equal(keep.filter(v => v > 600000).length, 2, String(keep));
  assert.equal(keep.filter(v => v < 570000).length, 2, String(keep));
  assert.ok(end('discesa', 'sell', 'stay').value > end('discesa', 'keep').value);
  assert.ok(end('ripresa', 'keep').value > end('ripresa', 'sell', 'stay').value);
  for (const id of ids) assert.ok(dropAt(prices(id), STORIES[id].crash) >= 18, id);
});
