## Context

- The Spanish documentation is capped at 1,400 words with every "Más detalle" block closed
  (`apps/web/src/utils/documentation.test.ts:134-143`; `countVisibleWords` skips
  `:::details` blocks and code, `:183-196`). It sits close to the cap: EUDR-14 had to cut a
  sentence to fit (review 6140927136 of #220). Text inside a `:::details` block is free.
- The scope and limits section is six lines (`apps/web/src/content/documentation/es/limits.md:1-6`);
  the page renders each country's layer considerations after it.
- Stale lines, all inside or near "Más detalle" blocks:
  - `es/validation.md:63` / `en/validation.md:63`: an invalid geometry "queda sin resultado (N/D)"
    in the analysis. Since EUDR-8 the web always leaves it out
    (`apps/web/src/utils/analysisExclusions.ts:47-53`) and the report lists it with its reason.
  - `es/calculation.md:47` / `en/calculation.md:47`: "su polígono es inválido o está vacío" is
    listed among the reasons for N/D (visible text).
  - Links named "[Validación](#validation)" / "[Validation](#validation)":
    `es/upload.md:20`, `es/calculation.md:92`, and their `en` pairs; elsewhere the page says
    "[Validación de polígonos](#validation)" (`es/area.md:20`, `es/calculation.md:47`).
  - "TRACES" appears unexplained at `es/validation.md:41` / `en/validation.md:41` (visible).
- Specs: `openspec/specs/category-report/spec.md:88` omits the coverage period that
  `SCOPE_ATTRIBUTES` prints (`apps/web/src/utils/report/sections.tsx:1042-1052`) and that
  `report.test.tsx:890` already asserts; `openspec/specs/manual-farm-entry/spec.md:4`
  (Purpose) and `:134` (scenario title) still speak of drawing holes, which EUDR-14
  removed (`apps/web/src/utils/drawing.ts:7-8`: "the tool never draws holes, which only a
  listed farm can bring"). The other hole mentions of that spec (`:108`, `:120-123`,
  `:141-151`) describe editing a listed farm that has holes and stay.
- `CHANGELOG.md` has an `[Unreleased]` section with no EUDR entry (`git log 0723bce3..HEAD -- CHANGELOG.md` is empty).

## Goals / Non-Goals

**Goals:** the documentation says what the report proves and what it does not; no page or
spec contradicts what the EUDR units shipped; the changelog describes the feature.

**Non-Goals:** `docs/` (the documenter stage writes it once, over the closed batch:
`docs/onboarding.md` §2.3 "(see below)", `docs/deforestation_calculation.md`, and the
`docs/` counterpart of the EUDR evidence section); restoring the trash-bin sentence that
EUDR-14 cut from `upload.md` (the button is visible in the UI and the cap is tight);
changing any UI text or translation key; bumping the version.

## Decisions

1. **The EUDR block goes in "Alcances y límites"**, one visible summary bullet (about 20
   words) plus a `:::details[Más detalle: qué prueba el reporte para la EUDR]` block with two
   lists, "Entrega" and "No entrega". The section is about the report's limits, the summary
   is visible to every reader, and the detail costs no words against the cap. Rejected: a new
   documentation section (a new entry in `DOCUMENTATION_SECTIONS`, its nav and its anchor,
   for content that is one block).
2. **Articles cited only after checking them** against the consolidated text
   (`https://eur-lex.europa.eu/eli/reg/2023/1115/2026-09-18`, the link #192 uses). The
   candidates, from #192 and the code: art. 2(4) (forest), 2(28) (plot of land, 4 ha
   points; also `apps/api/app/config/constants.py:10-12`), 2(26) and 4(3) (negligible risk
   and the operator's conclusion), 3 (legality), 9(1)(d) (geolocation and production date),
   9(1)(g) (conclusive and verifiable information), 10 (risk assessment). An article whose
   text does not say what the sentence claims is dropped, not reworded to fit.
3. **The word budget is paid inside the same section when possible.** The new summary
   bullet replaces or shortens an existing one if the cap is reached; the calculation line
   on invalid polygons is rewritten to the same length; the TRACES apposition is added only
   if the test stays green, else it moves into the EUDR block (which names TRACES).
4. **The Purpose of `manual-farm-entry` is edited by hand**, in the same commit, and the PR
   says so: OpenSpec deltas only carry requirements, so no delta can change it, and every
   archived change has left Purposes untouched. Rejected: leaving it (it contradicts the
   requirements below it).
5. **One changelog entry per unit, grouped under Added / Changed / Fixed**, written from
   the archived proposals (`openspec/changes/archive/2026-11-*` and `2026-12-*` of the EUDR
   units) and the merged PRs #206, #210–#212, #215–#221, #223, #224. Changes of numbers
   (4 ha points) and of contract (`polygon_with_holes`, `countryAlerts`, the layer period
   fields) are marked, and the share's manual steps of #192 are referenced.

## Hazards (per file touched)

- `apps/web/src/content/documentation/es/*.md`: the 1,400-word cap
  (`documentation.test.ts:134`), and "lists a polygon with holes as invalid…" which forbids
  "con o sin" in `upload.md` (`documentation.test.ts:154-165`).
- `apps/web/src/content/documentation/{es,en}/*.md`: Markdown is rendered with directives
  and no raw HTML; only `http(s)` links are links (spec `methodology-documentation`,
  "Only web links"). The EUR-Lex link is `https`.
- `apps/web/src/utils/documentation.test.ts`: none known beyond the cap; tests read the
  files through `readDocumentation`.
- `openspec/specs/manual-farm-entry/spec.md` (Purpose, by hand): `openspec archive` rewrites
  the requirement blocks of the delta; edit the Purpose after the archive so the archive
  does not conflict with it.
- `CHANGELOG.md`: CLAUDE.md "Repo-wide" says a release adds the entry; this one stays under
  `[Unreleased]` and touches no version file.

## Signal tracing

N/A: no new signal.

## Data shape / API contract / cross-stack wiring

N/A: documentation, specs and changelog only.

## Risks / Trade-offs

- [The cap forces cutting existing visible text] → cut inside the same section and say which
  sentence moved into a details block in the PR.
- [An article number is wrong in audit-facing documentation] → decision 2: each one is
  checked against the regulation's text before it is written.
