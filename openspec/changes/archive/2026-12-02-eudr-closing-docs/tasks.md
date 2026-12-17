Groups 1–3 write disjoint files. Group 4 runs after 1 (it tests 1's text).

## 1. Documentation: the EUDR evidence block

Files: apps/web/src/content/documentation/es/limits.md, apps/web/src/content/documentation/en/limits.md

- [x] 1.1 Check each candidate article of `design.md` decision 2 against the consolidated text at `https://eur-lex.europa.eu/eli/reg/2023/1115/2026-09-18` (fetch it; do not cite from memory). Keep a note, for the PR, of each article and the sentence it supports; drop any that does not say it.
- [x] 1.2 `es/limits.md`: one summary bullet saying the report is technical evidence for the operator's EUDR due diligence and does not conclude the risk; then a `:::details[Más detalle: qué prueba el reporte para la EUDR]` block with "Entrega" and "No entrega" lists, each item with its article (spec delta, "The scope and limits section says what the report proves for the EUDR"), and a link to the regulation. Neutral Spanish with `tú`.
- [x] 1.3 `en/limits.md`: the same content in English.

## 2. Documentation: stale lines

Files: apps/web/src/content/documentation/es/validation.md, apps/web/src/content/documentation/en/validation.md, apps/web/src/content/documentation/es/calculation.md, apps/web/src/content/documentation/en/calculation.md, apps/web/src/content/documentation/es/upload.md, apps/web/src/content/documentation/en/upload.md

- [x] 2.1 `validation.md:63` (es/en): an invalid geometry is left out of the territorial analysis and the report lists it with its reason (no "N/D" / "N/A").
- [x] 2.2 `calculation.md:47` (es/en): replace the "inválido o vacío" reason with a line saying such a polygon is not analysed at all (link "[Validación de polígonos](#validation)"), at the same length or shorter.
- [x] 2.3 Link text: `upload.md:20` and `calculation.md:92` (es/en) say "[Validación de polígonos](#validation)" / "[Polygon validation](#validation)".
- [x] 2.4 `validation.md:41` (es/en): explain TRACES in a short apposition ("el sistema de la UE donde se presenta la declaración") only if task 4.4 stays green; otherwise leave the line and make sure the EUDR block names TRACES.

## 3. Specs and changelog

Files: openspec/specs/manual-farm-entry/spec.md, CHANGELOG.md

- [x] 3.1 After this change is archived (the delta renames the scenario), edit by hand the Purpose line of `openspec/specs/manual-farm-entry/spec.md:4`: "drawing its polygon (one or several parts, without holes) or placing its point…". Done when `grep -n "with holes and several parts" openspec/specs/manual-farm-entry/spec.md` finds nothing and `openspec validate --specs --strict` passes.
- [x] 3.2 `CHANGELOG.md`, `[Unreleased]`: the EUDR report feature as `design.md` decision 5 says, one bullet per unit (EUDR-1 to EUDR-14), plus a short lead line naming #192. Read each archived proposal and PR body before writing its bullet; no version file changes.

## 4. Tests

Files: apps/web/src/utils/documentation.test.ts

- [x] 4.1 Fix tripwire: "says what the report proves for the EUDR" — for es and en, `limits` contains "2023/1115", the summary (outside details) contains the operator wording ("operador" / "operator"), and a `details` directive exists in `limits`. Red before group 1.
- [x] 4.2 Fix tripwire: "doesn't call an invalid polygon no data" — `validation` (es/en) does not match `/inválida[^.]*N\/D/` / `/invalid[^.]*N\/A/`, and `calculation` does not list "inválido o está vacío" / "invalid or empty" among the N/D reasons. Red before group 2.
- [x] 4.3 Regression guard: every link to `#validation` in every section and locale is named "Validación de polígonos" / "Polygon validation". Red before 2.3; after it, mutant: revert one link text in `es/upload.md` → red.
- [x] 4.4 From `apps/web`: `pnpm exec vitest run src/utils/documentation.test.ts src/locales/locales.test.ts`, `pnpm exec tsc --noEmit`, `pnpm run lint` pass; the 1,400-word test is green.
