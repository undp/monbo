This change applies after `simplify-territorial-results-summary` is archived. Its
`result-classification` delta modifies the requirement that change adds. Groups 1–3 write disjoint
file sets. Run web tests from `apps/web` with `pnpm exec vitest run <path>`.

## 1. The rule

Files: apps/web/src/utils/layerResults.ts, apps/web/src/utils/layerResults.test.ts, apps/web/src/utils/farmCategoryResults.ts, apps/web/src/utils/farmCategoryResults.test.ts

- [x] 1.1 **Fix tripwire: `ok` wins over `unknown`.** In `layerResults.test.ts`, rewrite the `classifyFarmInCategory` block (`:225-239`):
  - `["ok", "unknown"]` → `"ok"`;
  - `["unknown", "unknown"]` → `"unknown"`;
  - `[]` → `"unknown"`;
  - `["unknown", "flagged"]` → `"flagged"`;
  - `["ok", "ok"]` → `"ok"`.

  Run it before the fix and observe the `["ok", "unknown"]` case red.
- [x] 1.2 Replace the body of `classifyFarmInCategory` (`layerResults.ts:165-169`) with exactly the three lines in `design.md` § Decisions 1. Rewrite its doc comment (`:160-164`): a finding in any layer is a finding; otherwise an `ok` in any layer is `ok`; only a category with no layer `ok` or `flagged` is `unknown`.
- [x] 1.3 Mutant for 1.1: `falsify.mjs --file apps/web/src/utils/layerResults.ts --find 'if (classes.includes("ok")) return "ok";' --replace 'if (classes.length > 0 && !classes.includes("unknown")) return "ok";' --test apps/web/src/utils/layerResults.test.ts --expect red`.
- [x] 1.4 **Regression guard: every layer without data stays `unknown`.** This is the `["unknown", "unknown"]` and `[]` assertions of 1.1. Mutant: `falsify.mjs --file apps/web/src/utils/layerResults.ts --find 'if (classes.includes("ok")) return "ok";' --replace 'if (!classes.includes("flagged")) return "ok";' --test apps/web/src/utils/layerResults.test.ts --expect red`.
- [x] 1.5 **Fix tripwire: `farmCategoryResults` gives `ok` with one layer `ok` and one null.** In `farmCategoryResults.test.ts:37-41`, rename the test "is ok when nothing is flagged and another layer is ok". Expect `def.resultClass` `"ok"`, and keep the `layers[1]` `{ value: null, resultClass: "unknown" }` assertion. It is red before 1.2. Mutant: the same find and replace as 1.3, with `--test apps/web/src/utils/farmCategoryResults.test.ts`.
- [x] 1.6 Keep `farmCategoryResults.test.ts:44-49` (a single not-assessable layer → `unknown`) unchanged. It is a regression guard. Mutant: as in 1.4, with `--test apps/web/src/utils/farmCategoryResults.test.ts`.
- [x] 1.7 In `farmCategoryResults.ts:24` and `:30`, replace "worst class" with "class (see classifyFarmInCategory)". Rename the test at `farmCategoryResults.test.ts:28` to "takes each category's class: a finding in any layer".

## 2. The PDF report

Files: apps/web/src/utils/report.test.tsx, apps/web/src/utils/reportAcceptance.test.tsx

- [x] 2.1 **Fix tripwire (EUDR acceptance).** In `reportAcceptance.test.tsx:146-147`, set F05 and F06 to `"SIN PÉRDIDA DETECTADA"` in the GFW, TMF and IDEAM block. Add `it("F05 and F06 read IDEAM as no data", …)` that expects `/IDEAM[^]*Sin dato/i` in each card, like `:164-166`. Keep F07 and F09 `"SIN DATO"` and the GFW + TMF block (`:176-184`) unchanged. Mutant: as in 1.3, with `--test apps/web/src/utils/reportAcceptance.test.tsx`.
- [x] 2.2 **Fix tripwires in `report.test.tsx`.** Each of these is red before 1.2, with the mutant of 1.3 and `--test apps/web/src/utils/report.test.tsx`:
  - `:439`: expect "2 de 3 categorías sin observaciones" (F01: deforestation now ok, protected areas ok, frontier flagged).
  - `:452-457`: rename the test "shows a null result as No data, without hiding the other layer's ok". Keep the TMF `SIN DATO` row assertion. Expect `/Deforestación LIBRE DE DEFORESTACIÓN/` and replace the comment at `:455`.
  - `:607-618`: rename the test "lets a finer ok layer decide when a coarse one is not assessable". Expect `/Deforestación LIBRE DE DEFORESTACIÓN /` and `not.toMatch(/Deforestación NO EVALUABLE /)`. Keep the single "NO EVALUABLE A 30 M" row and the pixel-size sentence.
- [x] 2.3 **Regression guards, unchanged:**
  - `report.test.tsx:620-625`: every layer `unknown` → "SIN DATO", not "NO EVALUABLE";
  - `:459-463`: every result null → "0 de 3";
  - `:818-819`.

  Mutant for `:620-625`: as in 1.4, with `--test apps/web/src/utils/report.test.tsx`.
- [x] 2.4 Run the whole `report.test.tsx` and `reportAcceptance.test.tsx`. Any other red assertion that is not an `ok` + `unknown` mix without `flagged` is a `PLAN CONFLICT:`. Do not adapt it.

## 3. The report page's farm list

Files: apps/web/src/components/page/reportGeneration/ReportFarmList.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx

- [x] 3.1 **Fix tripwire.** In `ReportPageContent.test.tsx:182-185`, expect F02's icon name `/^Deforestación: Libre de deforestación\. GFW Libre de deforestación, TMF Sin dato/`. Rename the test at `:175` to "colours each polygon's category with its class, and lists each layer's finding". Mutant: as in 1.3, with `--test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`.
- [x] 3.2 Keep `:208-228` (one not-assessable layer → "Sin dato. GFW No evaluable a 30 m") unchanged as a regression guard. Mutant: as in 1.4, with that test file.
- [x] 3.3 In `ReportFarmList.tsx:37` and `:176`, replace "worst result" with "the category's class (see classifyFarmInCategory)". This is comment-only: no behaviour change in this file.

## 4. Specs and final checks

Files: openspec/changes/category-ok-over-no-data/**

- [x] 4.1 Run `openspec validate category-ok-over-no-data --strict` after `simplify-territorial-results-summary` is archived, so the modified `result-classification` requirement exists.
- [ ] 4.2 From `apps/web`, run `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test`. All must pass.
- [x] 4.3 Confirm the change doesn't touch `apps/api/tests/regression/expected_results.json` or `apps/web/src/test/fixtures/regressionResults.json`: `git diff --stat` must not list them. Never regenerate them for this change.
- [ ] 4.4 Do not edit `docs/`: `docs/onboarding.md:107` states the old rule, and the `documenter` updates it in this PR. The PR body must say that F05's and F06's acceptance meaning changes on purpose, by the product owner's decision of 2026-12-07.
