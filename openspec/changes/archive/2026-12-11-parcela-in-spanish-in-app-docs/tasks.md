Group 1 writes only `src/content/documentation/es/`; group 2 writes only the test. They are disjoint.

## 1. Spanish documentation

Files: apps/web/src/content/documentation/es/area.md, apps/web/src/content/documentation/es/calculation.md, apps/web/src/content/documentation/es/categories.md, apps/web/src/content/documentation/es/limits.md, apps/web/src/content/documentation/es/upload.md, apps/web/src/content/documentation/es/validation.md

- [x] 1.1 Replace `finca` → `parcela`, `fincas` → `parcelas`, `Finca` → `Parcela`, `Fincas` → `Parcelas` (whole words) in the six files. Never change a link target (`(#…)`), a directive name or a `{{placeholder}}`. Done: `grep -rniw "fincas\?" apps/web/src/content/documentation/es` prints nothing.
- [x] 1.2 Read every changed line once and confirm it is grammatical. Check that quoted interface strings (in «» or quotes) match the current `src/locales/es/` values.

## 2. Test

Files: apps/web/src/utils/documentation.test.ts

- [x] 2.1 **Fix tripwire**: a new `it` that reads each Spanish section (every `DOCUMENTATION_SECTIONS` entry, through `readDocumentation` or from disk like the file's other tests) and expects none to match `/\bfincas?\b/i`, naming the section that fails. Red before 1.1.
  Mutant: `falsify.mjs --file apps/web/src/content/documentation/es/upload.md --find 'cargar las parcelas' --replace 'cargar las fincas'`
- [x] 2.2 **Regression guard**: the existing tests of `documentation.test.ts` still pass (anchors, blocks and placeholders intact).
  Mutant: none beyond the existing tests' own; run them.
- [x] 2.3 Run `pnpm exec vitest run src/utils/documentation.test.ts src/utils/remarkDocumentationBlocks.test.ts` from `apps/web`. Done: green.

## Must not

- Touch `src/content/documentation/en/` or `docs/`.
- Change `limits.md:17` ("El ID del análisis"): `report-cover-analysis-id` owns that line.
