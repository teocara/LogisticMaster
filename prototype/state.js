import {addDays, allocate, bufferTarget, streak, weeklyTarget, weeksUntil} from './rules.js';

const KEY = 'granary-prototipo';
const empty = () => ({goal: null, entries: [], weeks: [], skipped: false});

function load(storage) {
  try {
    const d = JSON.parse(storage.getItem(KEY));
    const goalOk = d.goal === null || ['amount', 'saved', 'monthly'].every(k => Number.isInteger(d.goal[k]));
    if (goalOk && Array.isArray(d.entries) && Array.isArray(d.weeks)) return {...empty(), ...d};
  } catch { /* assente, bloccato o illeggibile: si riparte da zero */ }
  return empty();
}

// Lo stato vive in memoria; il browser ne conserva una copia, se lo permette.
export function createStore(storage, today) {
  let data = load(storage);

  const save = () => { try { storage.setItem(KEY, JSON.stringify(data)); } catch { /* solo memoria */ } };
  const sum = entries => entries.reduce((t, e) => t + (e.type === 'deposit' ? e.amount : -e.amount), 0);

  function get() {
    const {goal, entries, weeks, skipped} = structuredClone(data);
    const currentWeek = weeks.length + 1;
    const initial = goal?.saved ?? 0;
    const saved = initial + sum(entries);
    const thisWeek = entries.filter(e => e.week === currentWeek && e.type === 'deposit').reduce((t, e) => t + e.amount, 0);
    const buffer = goal ? bufferTarget(goal.monthly) : 0;
    const parts = allocate(saved, buffer);
    const now = addDays(today, weeks.length * 7);
    const weeksLeft = goal ? weeksUntil(now, goal.date) : 0;
    // La quota si calcola su quanto c'era a inizio settimana, cosi' non cambia a ogni versamento.
    const atStart = initial + sum(entries.filter(e => e.week < currentWeek));
    const reached = !!goal && saved >= goal.amount + buffer;
    const targetFrom = from => weeklyTarget({goal: goal.amount, buffer, saved: from, weeks: weeksLeft});
    // Se a inizio settimana bastava gia' ma poi si e' ripreso qualcosa, serve una quota nuova.
    const target = !goal ? null : reached ? 0 : targetFrom(atStart) === 0 ? targetFrom(saved) : targetFrom(atStart);
    return {
      goal, entries, weeks, skipped, currentWeek, saved, thisWeek, weeksLeft, today: now,
      buffer: {target: buffer, saved: parts.buffer}, goalSaved: parts.goal,
      target, reached,
      streak: streak(thisWeek > 0 ? [...weeks, 'saved'] : weeks),
    };
  }

  return {
    get,
    setGoal({name, amount, date, saved, monthly}) {
      if (saved + sum(data.entries) < 0) return false;
      data.goal = {name, amount, date, saved, monthly};
      save();
      return true;
    },
    addEntry({id, type, amount}) {
      if (!(amount > 0) || data.entries.some(e => e.id === id)) return false;
      if (type === 'withdrawal' && amount > get().saved) return false;
      data.entries.push({id, type, amount, week: data.weeks.length + 1});
      if (type === 'deposit') data.skipped = false;
      save();
      return true;
    },
    skipWeek() { data.skipped = true; save(); },
    nextWeek() {
      data.weeks.push(get().thisWeek > 0 ? 'saved' : data.skipped ? 'skipped' : 'missed');
      data.skipped = false;
      save();
    },
    reset() { data = empty(); try { storage.removeItem(KEY); } catch { /* solo memoria */ } },
  };
}
