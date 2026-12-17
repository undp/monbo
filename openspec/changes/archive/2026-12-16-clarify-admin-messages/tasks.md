FT = fix tripwire (observe it red before the fix). RG = regression guard (falsify it on the final
tree). Mutants run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`.
Groups 1 to 3 share `locales/*/admin.json`; group 4 is disjoint from them. The texts are in D4, D6 and D8
of `design.md`. Don't write under `docs/`: the documenter does it at the end.

## 1. Fixed fields

Files: apps/web/src/components/page/admin/FieldRow.tsx, apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 1.1 FT in `AdminFieldsPageContent.test.tsx`, rewriting the test at line 97: producer, crop type and production read "Always enabled · Required · In report", the ID reads "Always enabled · Optional · In report", none has a switch, and each keeps its pencil off with the core reason as description and can move down. RG: `Region` keeps its three switches.
- [x] 1.2 FT in the same file: with a fields file that has errors, the ID's row still reads its state and has no switch.
- [x] 1.3 Implement D1. 1.1 and 1.2 green. Mutant in `FieldRow.tsx`: `const fixed = field.kind === "core";` → `const fixed = false;` → red.

## 2. Category locks

Files: apps/web/src/components/page/admin/AdminLayersLink.tsx, apps/web/src/components/page/admin/CategoryCard.tsx, apps/web/src/components/page/admin/CategoryForm.tsx, apps/web/src/components/page/admin/categoryRules.ts, apps/web/src/components/page/admin/categoryRules.test.ts, apps/web/src/components/page/admin/AdminCategoriesPageContent.test.tsx, apps/web/src/components/page/admin/CategoryForm.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 2.1 FT in `AdminCategoriesPageContent.test.tsx`: a card with two published layers and a hidden one reads "2 published layers: A, B · 1 hidden layer: C", and each name appears once in the card. Update lines 117 and 131-146 to the new texts.
- [x] 2.2 FT in the same file: a card with both locks has one "Go to layers" link, to `/en/admin/layers`; a category without layers has none. Update the delete test at line 236: the hidden layer is named once and the text is the new `locks:delete`.
- [x] 2.3 FT in the same file: when the layers can't be loaded, the card reads "1 published layer" without names.
- [x] 2.4 FT in `CategoryForm.test.tsx`: the polarity's lock names the layer, says that a farm with findings could come out without them, and has a "Go to layers" link; a category without published layers has no link. RG: `R&D's layer` reads as typed (line 241).
- [x] 2.5 FT in `CategoryForm.test.tsx`: after typing in a text, and separately after choosing an icon and a color, "Go to layers" opens "Leave without saving?" and doesn't navigate; "Keep editing" closes it and keeps the typed text; "Leave without saving" pushes `/en/admin/layers`. Without edits, the link opens no modal.
- [x] 2.6 Implement D2 to D5 and D8, and update `describeLock`'s comment and the expected text in `categoryRules.test.ts:97-101`. 2.1 to 2.5 green.
- [x] 2.7 Mutants, each → red: in `CategoryCard.tsx`, `const published = layers.filter((layer) => layer.enabled);` → `const published = layers;`; in `AdminLayersLink.tsx`, `"/admin/layers"` → `"/admin/categories"`; in `CategoryForm.tsx`, `confirmLeave={formState.isDirty}` → `confirmLeave={false}`.

## 3. Usage definitions

Files: apps/web/src/components/page/admin/AdminUsagePageContent.tsx, apps/web/src/components/page/admin/AdminUsagePageContent.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 3.1 FT in `AdminUsagePageContent.test.tsx`: inside the "Weekly trend" section, the terms are "Sessions", "Analyses" and "Reports downloaded", each with its definition, and the analyses' one says that one session can run several. The same with a report without events.
- [x] 3.2 Implement D6. 3.1 green. Mutant in `AdminUsagePageContent.tsx`: `weekly:definitions:${metric}` → `weekly:${metric}` → red.

## 4. Opacity label on the map

Files: apps/web/src/components/page/territorialAnalysis/MapView.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx

- [x] 4.1 FT in `MapView.test.tsx`, extending the test at line 362: the legend reads "Opacidad de la capa: 50%" on opening and "Opacidad de la capa: 80%" after moving the slider, whose `aria-valuetext` is "80%". RG: the slider's accessible name is exactly "Opacidad de la capa", and the focus ring test (line 263) stays green.
- [x] 4.2 Implement D7. 4.1 green. Mutant in `MapView.tsx`: `Math.round(opacity * 100)` → `Math.round(0.5 * 100)` → red.

## 5. Whole-app checks

Files: none

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass, `locales.test.ts` and `typeScale.test.ts` included. `git diff --stat` lists nothing under `apps/api/` or `docs/`.
