import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../state.js';

const T = '2027-01-01';
const fake = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k)}; };
const dep = (id, amount) => ({id, type: 'deposit', amount});
const goal = {name: 'Giappone', amount: 300000, date: '2028-12-29', saved: 0, monthly: 80000};

test('same id counts once', () => {
  const s = createStore(fake(), T);
  assert.equal(s.addEntry(dep('a', 2500)), true);
  assert.equal(s.addEntry(dep('a', 2500)), false);
  assert.equal(s.get().saved, 2500);
  assert.equal(s.addEntry(dep('b', 0)), false);
});
test('withdrawal keeps the streak', () => {
  const s = createStore(fake(), T);
  s.addEntry(dep('a', 2500)); s.addEntry({id: 'b', type: 'withdrawal', amount: 1000});
  assert.equal(s.get().saved, 1500); assert.equal(s.get().streak, 1);
});
test('cannot withdraw more than saved', () => {
  const s = createStore(fake(), T);
  s.addEntry(dep('a', 2500));
  assert.equal(s.addEntry({id: 'b', type: 'withdrawal', amount: 2501}), false);
  assert.equal(s.get().saved, 2500);
});
test('missed week pauses', () => {
  const s = createStore(fake(), T);
  s.addEntry(dep('a', 2500)); s.nextWeek(); s.nextWeek();
  const g = s.get();
  assert.equal(g.streak, 1); assert.equal(g.currentWeek, 3); assert.equal(g.thisWeek, 0);
  assert.deepEqual(g.weeks, ['saved', 'missed']);
});
test('skipped week is recorded', () => {
  const s = createStore(fake(), T);
  s.skipWeek(); assert.equal(s.get().skipped, true);
  s.nextWeek(); assert.deepEqual(s.get().weeks, ['skipped']); assert.equal(s.get().skipped, false);
});
test('target stays fixed during the week', () => {
  const s = createStore(fake(), T);
  s.setGoal(goal); assert.equal(s.get().target, 5200);
  s.addEntry(dep('a', 5200)); assert.equal(s.get().target, 5200);
  s.nextWeek(); assert.equal(s.get().weeksLeft, 103); assert.equal(s.get().target, 5200);
});
test('survives reload', () => {
  const m = fake(), s = createStore(m, T);
  s.setGoal(goal); s.addEntry(dep('a', 2500)); s.nextWeek(); s.skipWeek();
  assert.deepEqual(createStore(m, T).get(), s.get());
});
test('blocked storage', () => {
  const no = () => { throw new Error('blocked'); };
  const s = createStore({getItem: no, setItem: no, removeItem: no}, T);
  assert.equal(s.addEntry(dep('a', 2500)), true); assert.equal(s.get().saved, 2500);
  s.reset(); assert.equal(s.get().saved, 0);
});
test('corrupt storage', () => {
  for (const bad of ['{', 'null', '5', '{"goal":5,"entries":"x"}'])
    assert.equal(createStore({...fake(), getItem: () => bad}, T).get().goal, null);
});
test('an edit that makes savings negative is refused', () => {
  const s = createStore(fake(), T);
  s.setGoal({...goal, saved: 50000}); s.addEntry({id: 'a', type: 'withdrawal', amount: 40000});
  assert.equal(s.setGoal({...goal, saved: 0}), false);
  assert.equal(s.get().goal.saved, 50000);
  s.addEntry(dep('b', 10000)); assert.equal(s.get().saved, 20000);
});
test('goal reached follows the current savings', () => {
  const s = createStore(fake(), T);
  s.setGoal({...goal, amount: 10000, monthly: 0});
  s.addEntry(dep('a', 10000));
  assert.equal(s.get().reached, true); assert.equal(s.get().target, 0);
  s.nextWeek(); s.addEntry({id: 'b', type: 'withdrawal', amount: 5000});
  assert.equal(s.get().reached, false); assert.ok(s.get().target > 0);
});
test('a deposit cancels the skip', () => {
  const s = createStore(fake(), T);
  s.skipWeek(); s.addEntry(dep('a', 2500)); assert.equal(s.get().skipped, false);
});
