# Granary

A service that helps people build a saving habit and understand how to invest
what they save. Granary guides: it never holds money, moves money or
recommends specific products.

**Status:** Stage 0. A clickable prototype in Italian, with made-up data only.

- [Design and plan](docs/superpowers/specs/2026-12-25-granary-design.md)
- [Stage 0 build plan](docs/superpowers/plans/2026-12-25-stage-0-prototype.md)
- [Interview script and results sheet](docs/research/stage-0-script.md) (Italian)

## Run the prototype

```bash
cd prototype && python3 -m http.server 8000
```

Then open <http://localhost:8000>, or <http://localhost:8000/avvisi.html> for the
pre-purchase reminder being tried on iPhone, or
<http://localhost:8000/simula.html> for the investing simulation. Run locally, data stays in your
browser.

To run the tests (Node.js, plus a global Playwright install):

```bash
cd prototype && npm test
```

This repository previously contained LogisticMaster, a logistics optimisation
platform. Its last version is commit `04a866b`.
