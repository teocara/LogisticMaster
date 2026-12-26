# Granary: design and plan

Status: approved on 2026-12-25, for Italy only. "Granary" is a working name; trademark and
domain checks have not been done.

## Change of direction (2026-12-26)

After trying the Stage 0 screens, the owner found them not useful enough. The
core should be a reminder that arrives by itself before spending, tied to
buying a home or investing for the family, with a 10-year figure.

A two-week trial comes first, on the owner's iPhone: Apple Shortcuts sends the
reminders and `prototype/avvisi.html` handles the decision and the log. Build a
native iPhone app only if at least 3 purchases were skipped and the reminders
were not switched off. This document will be revised after the trial.

The owner's higher priority is helping friends who are afraid of losing money.
`prototype/simula.html` shows what 30 years of idle savings buy, then replays
the MSCI World index from 1996 to 2025 on EUR 5,000-200,000 with two real
crashes to live through. It uses published returns, never raised ones, and
always shows counterexamples (the decade after 1999, Japan after 1989). It
stores nothing and recommends no product. The data is in US dollars; a euro
series should replace it if one can be verified.

## Why

Many people want to save and invest but never start, or stop after a few
weeks. Granary makes saving a small weekly habit, then explains what investing
the money involves, so the person can act with their own bank or broker.

## Decided so far

By the owner:

- The service encourages saving and leads on to investing.
- Version 1 only guides. Holding and investing customers' money is postponed.
- Users get a nudge when they are close to buying something.
- Italy only, in Italian and euros.
- The old application is cleared out and the repository renamed.

Proposed, open to correction:

- **Audience:** adults with regular income who have never invested.
- **Name:** Granary.

## Goals

1. A new user has a goal and a weekly target within three minutes.
2. Users are still saving after three months.
3. Users have an emergency buffer before they consider investing.
4. Users can explain the main risks and costs before they invest.

## Non-goals for version 1

- Holding or moving money, connecting to bank accounts, placing orders.
- Recommending a named fund, share, bank or broker.
- Native mobile apps, other countries or languages, paid plans.

## What would make this a failure

- People save money they need for bills, or borrow to keep a streak.
- People take more risk because the app made it feel like a game.
- Users believe Granary holds or guarantees their money.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **Guide only (chosen)** | Quick to test, no custody of money. Users make transfers themselves and progress is self-reported. |
| Licensed partner holds the money | Automatic saving, but needs a contract, identity checks and compliance work first. |
| Own investment licence | Most control, highest cost and longest wait. |

For the build: a Python (FastAPI) web app with SQLite and plain HTML, CSS and
JavaScript, as in the previous project. One small deployable service is enough
for a pilot. A native app would add store review and two codebases before we
know whether the habit sticks.

## What the user experiences

### 1. Set a goal

The user enters what they are saving for, the amount, the date, what they have
already saved, and their essential monthly costs. Granary proposes a weekly
target. If the user says it is too much, it offers a later date or a smaller
goal, never a loan.

### 2. Save each week

```
+--------------------------------------+
| Week 7                 6 weeks saved |
|                                      |
| This week       EUR 15 of EUR 25     |
| [############--------]               |
|                                      |
| Emergency buffer                     |
| EUR 640 of EUR 2,400                 |
| [#####---------------]               |
|                                      |
| [ I saved money ]  [ Skip this week ]|
+--------------------------------------+
```

The user transfers money at their own bank, then records it. The screen says
"recorded by you", so it cannot be mistaken for a bank balance. A weekly email
reminder is optional and has a one-click unsubscribe.

### 3. Build the buffer first

The default buffer is three months of essential costs, editable, with one
month as the first milestone. Deposits count towards the buffer until it is
full, then towards the goal. The user can change the split. Users who report
expensive debt are told that paying it down usually comes first, with a link
to an official or non-profit source.

### 4. Learn about investing

This opens when the buffer is full. Anyone can read it earlier, with a note
explaining why the buffer matters.

- Goal less than five years away: explains why money needed soon is usually
  kept in savings, not in shares.
- Goal five or more years away: explains broad, diversified, low-cost funds,
  how fees add up, tax basics and how to check that a provider is authorised.
- Every growth illustration shows poor, middle and good outcomes together,
  with its assumptions, and says that losses are possible.

A short checklist covers risk, cost and access to the money. The user then
acts elsewhere and can record what they invested. Granary does not rank or
link to products and takes no commission.

### 5. Save with friends

A user can invite up to nine people to a challenge by link. Members see first
names and weekly streaks only, never amounts, goals or balances. Anyone can
leave at any time.

### 6. Pause before you buy

```
+--------------------------------------+
| About to spend EUR 60?               |
| That is about 2 weeks of saving      |
| for "Trip to Japan".                 |
|                                      |
| [ Skip it and save ]  [ Buy anyway ] |
| [ Remind me tomorrow ]               |
+--------------------------------------+
```

There are two ways in:

- **Online:** an optional browser extension for computers recognises checkout
  pages and shows the nudge.
- **Anywhere:** an "I'm about to buy" button in the web app, where the user
  types the price. This also covers shops and phones.

"Skip it and save" opens the deposit form with the price filled in. Nothing
counts as saved until the user transfers the money and records it. "Buy
anyway" closes the nudge without comment or effect on the streak.

Limits: the extension will miss some checkouts and will not work in most phone
browsers. Automatic detection in physical shops would need a phone app with
location access, so it is outside version 1.

## Rules that matter

- **Weekly target:** (goal amount + unfilled buffer - goal savings) divided by
  the weeks left, rounded up to a whole euro.
- **Weeks** run Monday to Sunday in the user's time zone.
- **Streak:** any recorded deposit above zero counts the week. The amount does
  not matter.
- **Missed or skipped week:** the streak pauses. It neither grows nor resets.
- **Withdrawals** are recorded without penalty and do not affect the streak.
- **Purchase nudge:** weeks shown are the price divided by the weekly target.
  At most three nudges a day and one per shop per day. The user sets a minimum
  price (default EUR 20) and can mute a shop or turn nudges off. Groceries,
  pharmacies, medical and utility payments are excluded where recognised.
- **Backdating:** a deposit can be entered for the previous week, no earlier.
- **Mistakes** are corrected with a new entry, so history stays traceable.
- **Money** is stored as whole cents, never as decimals.
- **Incentives** reward saving only. There are no prizes for investing,
  trading, returns or larger amounts, no leaderboards and no countdowns.

## How it is built

| Part | Responsibility |
|---|---|
| `granary/core/` | Targets, streaks, buffer and illustrations. Pure functions with no database or web code. |
| `granary/store/` | Database schema, migrations and queries. |
| `granary/api/` | Accounts, goals, entries, challenges and data export. |
| `granary/content/it/` | Guides, tax notes and official links, each with a review date. |
| `granary/reminders/` | Weekly email job. |
| `web/` | Mobile-first screens. |
| `extension/` | Checkout detection and the purchase nudge. |

Main records: user, goal, entry (deposit, withdrawal, investment, correction),
week status, challenge, challenge member, lesson progress.

**Errors:** an entry carries a unique key so a double tap cannot record it
twice. If a save fails, the form keeps the input and says it was not recorded.
Reminder failures are retried and never block the app.

**Privacy and security:** adults only; email and password sign-in with hashed
passwords, email verification and reset; collect no bank details; encrypted
connections; export and deletion of all user data; no advertising trackers.

**Extension privacy:** pages are checked on the user's own computer. The sites
visited, basket contents and card details are never sent to Granary or stored.
It asks for browser access at install, with a plain explanation of why. Only a
price is passed on, and only when the user chooses "Skip it and save".

**Testing:** unit tests for every rule above, including week boundaries, year
end and clock changes; API tests that users cannot read each other's data;
browser tests for the main journey; accessibility checks to WCAG 2.2 AA.

## Regulation

General education is treated differently from personal investment advice, but
the line depends on wording and context. Version 1 therefore names no product
and never says "you should buy". Before the public launch, a lawyer in
Italy should review the investing content, the time-horizon rule, the
privacy notice and the terms.

## Plan

Each stage ends with something usable. Move on when its check passes.

| Stage | Delivers | Check |
|---|---|---|
| 0. Validate | Clickable screens shown to 8-10 target users | Most can set a goal unaided and can say that Granary does not hold money |
| 1. Habit | Accounts, goals, weekly entries, streaks, buffer | A user can go from sign-up to a second week |
| 2. Return | Reminders, corrections, data export and deletion | Reminders arrive in the right week and deletion is complete |
| 3. Pause | "I'm about to buy" button first, then the browser extension | Nudges appear on most of a fixed list of 20 popular shops, never on excluded ones, and send no browsing data |
| 4. Learn | Investing guides, illustrations, checklist | Legal review passed; users can explain the risks |
| 5. Together | Friend challenges | Tests show that amounts are never exposed |
| 6. Pilot | 50-100 invited users for 12 weeks | Targets below |

**Pilot targets** (starting guesses, not benchmarks): 60% of users record a
second week, 35% save in at least 8 of 12 weeks, and fewer than 5% say saving
left them short for essentials.

**After the pilot:** if the habit holds, reconsider automatic saving through a
licensed partner. If it does not, fix the habit before adding money movement.

## Open questions for the owner

1. Is this meant to become a business? Version 1 has no revenue, and
   commission from product providers would conflict with neutral guidance.

## Left to the builder

Visual style, exact wording, hosting and email provider, within the rules
above.
