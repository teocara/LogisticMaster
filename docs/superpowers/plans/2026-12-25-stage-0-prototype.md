# Granary Stage 0 Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build clickable Italian screens that 8-10 target users can try, to learn whether they can set a goal unaided and understand that Granary does not hold money.

**Architecture:** A static, mobile-first page with no server and no accounts. Pure rule functions feed a small state store, and one render function per screen draws from that state. It is a prototype: Stage 1 builds the real service and may reuse the wording and styles, not this storage.

**Tech Stack:** HTML, CSS, JavaScript ES modules, `node --test`, preinstalled Playwright. No packages to install.

**Spec:** `docs/superpowers/specs/2026-12-25-granary-design.md`

Later stages each get their own plan, written after the previous stage's check. What Stage 0 teaches may change them.

## Global Constraints

- Italian only, informal "tu"; amounts in euros, shown in `it-IT` format.
- Money is stored as whole cents.
- Never name or recommend a fund, share, bank or broker.
- Every screen showing savings includes "Registrato da te".
- Incentives reward saving only: no prizes, leaderboards or countdowns.
- No analytics and no network requests. Data stays in the tester's browser.
- WCAG 2.2 AA; usable at 360 px wide.

## Review Focus

- `1.500,50` typed as an amount means EUR 1,500.50, never EUR 1.50 (Task 1).
- A goal date of today or earlier gets a clear message, not a broken target (Task 1).
- Savings that already cover goal and buffer give a target of 0, not a negative (Task 1).
- Blocked or corrupt browser storage still leaves a working app (Task 2).
- A double tap on save records one deposit (Task 3).

## Files

| File | Responsibility |
|---|---|
| `prototype/rules.js` | Amounts, targets, buffer, streak, purchase cost |
| `prototype/state.js` | State, entries, browser storage |
| `prototype/copy.js` | All Italian text |
| `prototype/screens.js` | One render function per screen |
| `prototype/app.js` | Navigation and events |
| `prototype/index.html`, `prototype/styles.css` | Page shell and styles |
| `prototype/tests/*.test.js` | Rule, state and browser tests |
| `prototype/package.json` | `"type": "module"`, script `test`: `node --test tests/*.test.js` |
| `docs/research/stage-0-script.md` | Interview script and results sheet |

Run every command below from `prototype/`.

---

### Task 1: Rules

**Files:** Create `rules.js`, `package.json`; Test `tests/rules.test.js`

**Interfaces — Produces:** (dates are `YYYY-MM-DD` strings)
- `parseEuro(text: string): number | null` returns cents; null if invalid or negative
- `formatEuro(cents: number): string`
- `weeksUntil(today: string, date: string): number` is days / 7 rounded up; 0 if not in the future
- `bufferTarget(monthlyCents: number): number`
- `weeklyTarget({goal, buffer, saved, weeks}): number | null` in cents
- `allocate(savedCents, bufferCents): {buffer: number, goal: number}`
- `streak(weeks: Array<'saved'|'skipped'|'missed'>): number`
- `purchaseWeeks(priceCents, weeklyCents): string | null`

- [ ] **Step 1: Write the failing tests**

```js
test('amounts', () => {
  assert.equal(parseEuro('1.500,50'), 150050);
  assert.equal(parseEuro('1500.50'), 150050);
  assert.equal(parseEuro('1.500'), 150000);
  assert.equal(parseEuro(' 25 € '), 2500);
  for (const bad of ['', 'abc', '-5', '1,2,3']) assert.equal(parseEuro(bad), null);
});
test('dates', () => {
  assert.equal(weeksUntil('2027-01-01', '2027-01-15'), 2);
  assert.equal(weeksUntil('2027-01-01', '2027-01-16'), 3);
  assert.equal(weeksUntil('2027-01-01', '2027-01-01'), 0);
  assert.equal(weeksUntil('2027-03-27', '2027-04-03'), 1); // clock change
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
});
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL, `rules.js` not found.
- [ ] **Step 3: Implement the functions above in `rules.js`.** In `parseEuro`, a single dot followed by exactly three digits is a thousands separator. Compute dates in UTC. Round weekly targets up to a whole euro.
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** as `Add prototype saving rules`.

### Task 2: State

**Files:** Create `state.js`; Test `tests/state.test.js`

**Interfaces**
- Consumes: `allocate`, `streak` from Task 1.
- Produces: `createStore(storage, today: string)` returning:
  - `get()`: `{goal, entries, weeks, currentWeek, saved, thisWeek, buffer, goalSaved, streak}`; amounts in cents
  - `setGoal({name, amount, date, saved, monthly})`
  - `addEntry({id, type: 'deposit'|'withdrawal', amount}): boolean`, false if the id exists, the amount is not above zero, or a withdrawal exceeds savings
  - `skipWeek()`, `nextWeek()`, `reset()`

`nextWeek()` exists so testers can see week two. It closes the current week as saved, skipped or missed.

- [ ] **Step 1: Write the failing tests**, using a `Map`-backed fake with `getItem`, `setItem` and `removeItem`:
  - `same id counts once`: add id `a`, 2500 twice; second returns false, `saved === 2500`
  - `withdrawal keeps the streak`: deposit 2500, withdraw 1000; `saved === 1500`, `streak === 1`
  - `cannot withdraw more than saved`: returns false and leaves `saved` unchanged
  - `missed week pauses`: deposit, `nextWeek()`, `nextWeek()`; `streak === 1`, `currentWeek === 3`, `thisWeek === 0`
  - `survives reload`: a second store on the same storage returns an equal `get()`
  - `blocked storage`: storage whose methods all throw; `addEntry` returns true and `saved === 2500`
  - `corrupt storage`: `getItem` returns `'{'`; `get().goal === null`
- [ ] **Step 2: Run `npm test`.** Expected: new tests FAIL.
- [ ] **Step 3: Implement `createStore`.** Save everything as JSON under the key `granary-prototipo`; keep an in-memory copy as the source of truth.
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** as `Add prototype state`.

### Task 3: Goal and weekly screens

**Files:** Create `copy.js`, `screens.js`, `app.js`, `index.html`, `styles.css`; Test `tests/journey.test.js`

**Interfaces**
- Consumes: Tasks 1 and 2.
- Produces: `screens: Record<string, (state) => string>` with keys `inizio`, `obiettivo`, `settimana`, `versamento`; routes are `#/<key>`. Every inserted user value goes through `escapeHtml(text): string`, exported from `screens.js`. `?oggi=YYYY-MM-DD` fixes today's date for tests.

Fixed copy:
- Start: "Granary non tiene e non sposta i tuoi soldi. Restano sul tuo conto."
- Under totals: "Registrato da te. Non è il saldo del tuo conto."
- Deposit: "Prima trasferisci i soldi dalla tua banca, poi registrali qui."
- Bad date: "Scegli una data futura."
- Target too high: "È troppo? Sposta la data o riduci l'obiettivo."
- Prototype banner: "Prototipo: usa dati inventati."

- [ ] **Step 1: Write failing browser tests** at 360 x 740. Load Playwright with `createRequire(import.meta.url)('playwright')` and serve the folder with a small `node:http` server inside the test.
  - `set a goal`: open with `?oggi=2027-01-01`; enter "Giappone", 3.000, 2028-12-29, saved 0, monthly 800; see a weekly target of 52 euros
  - `past date`: 2026-12-31 shows "Scegli una data futura." and keeps the other fields filled
  - `double tap saves once`: double-click save on 25; this week shows 25 euros, not 50
  - `skip keeps the streak`: save, go to week 2, skip; streak still shows 1
  - `name is text`: goal name `<img src=x onerror=alert(1)>` appears literally and creates no `img`
  - `fits`: on every route, `document.documentElement.scrollWidth <= 360`
- [ ] **Step 2: Run `npm test`.** Expected: browser tests FAIL.
- [ ] **Step 3: Build the four screens** to match sketch 2 in the spec. Generate the deposit id when its form opens. Use labelled fields, `inputmode="decimal"`, visible focus, 44 px touch targets, and move focus to the heading on navigation. Include controls for "Settimana successiva" and "Ricomincia".
- [ ] **Step 4: Run `npm test`.** Expected: all pass. Look at a screenshot of each screen in light and dark mode.
- [ ] **Step 5: Commit** as `Add goal and weekly saving screens`.

### Task 4: Purchase, investing and friends screens

**Files:** Modify `copy.js`, `screens.js`, `app.js`, `styles.css`; Test `tests/journey.test.js`

**Interfaces**
- Consumes: Task 3's `screens`; `purchaseWeeks`.
- Produces: screens `acquisto`, `investire`, `amici`; route `#/versamento?importo=<cents>` pre-fills the deposit.

- [ ] **Step 1: Write failing browser tests**
  - `skip and save`: goal from Task 3, price 60 shows "circa 1 settimana"; "Rinuncia e risparmia" opens the deposit with 60 filled in, and `saved` is still 0 until it is recorded
  - `buy anyway`: "Compra comunque" returns to the week with saved amount and streak unchanged
  - `investing warns before the buffer is full`: shows "Prima completa la tua riserva per le emergenze."
  - `short goal`: buffer full and date under five years away shows the guide on keeping money in savings
  - `three outcomes`: a goal over five years away shows "Scenario negativo", "Scenario intermedio" and "Scenario positivo" together, with "Puoi perdere denaro."
  - `friends see no amounts`: the `amici` page's challenge list contains no `€`
- [ ] **Step 2: Run `npm test`.** Expected: new tests FAIL.
- [ ] **Step 3: Build the three screens.** "Ricordamelo domani" shows "Nel servizio reale riceverai un promemoria domani." The illustration uses EUR 100 a month for 10 years at made-up yearly rates of -2%, 3% and 6%, labelled "Ipotesi inventate, non previsioni". `amici` uses invented names marked "Esempio". Tax content reads "Sezione in revisione legale"; do not state tax rates.
- [ ] **Step 4: Run `npm test`.** Expected: all pass. Check screenshots as in Task 3.
- [ ] **Step 5: Commit** as `Add purchase, investing and friends screens`.

### Task 5: Test kit

**Files:** Create `docs/research/stage-0-script.md`; Modify `README.md`

- [ ] **Step 1: Write the Italian interview script**, 20 minutes:
  - Consent; ask for no real financial data and record no names.
  - Tasks without help: set a goal; record a saving; decide about a EUR 60 purchase.
  - Questions: "Dove sono adesso i tuoi soldi?", "Cosa succede se salti una settimana?", "Quando useresti il promemoria prima di un acquisto?", "Cosa può andare male se investi?"
- [ ] **Step 2: Add the results sheet**: a row per tester with goal set unaided (yes/no), time, knows Granary holds no money (yes/no), would use the nudge, main confusion. **Pass:** at least 80% yes on both yes/no measures. Otherwise fix the screens and test again before Stage 1.
- [ ] **Step 3: Add to `README.md`** how to run it: `cd prototype && python3 -m http.server 8000`, then `http://localhost:8000`.
- [ ] **Step 4: Run `npm test`.** Expected: all pass. Commit as `Add prototype test kit` and push.
- [ ] **Step 5: Publish the prototype files as a private artifact**, checking that it loads with no blocked files. The owner decides who gets the link.
