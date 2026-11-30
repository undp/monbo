Groups 1 and 2 are disjoint in files. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report.

Tests are written first. A **fix tripwire** must be observed red against the pre-change tree. A
**regression guard** is green before the change and goes red under its mutant after it.

## 1. Texts

Files: apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 1.1 Add `uploadDataPage.subset.validateLeftOut_one` and `_other` to both locales:
      - es: "Validarlo ahora" / "Validarlos ahora";
      - en: "Validate it now" / "Validate them now".

## 2. The link

Files: apps/web/src/components/page/territorialAnalysis/SubsetBanner.tsx, apps/web/src/components/page/territorialAnalysis/SubsetBanner.test.tsx

- [x] 2.1 Fix tripwire (red pre-change: no link), new `SubsetBanner.test.tsx` in `es`.
      - Render with a `validation` of subset `"valid"` and `notValidIds` `["F05", "F06", "F10"]`.
      - The banner reads "F05, F06, F10 quedan fuera porque no pasaron la validación."
      - Pressing "Validarlos ahora" calls `router.push("/polygons-validation?status=inconsistent")`.

      Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/SubsetBanner.tsx --find 'localizedPath("/polygons-validation?status=inconsistent", i18n.language)' --replace 'localizedPath("/polygons-validation", i18n.language)' --test apps/web/src/components/page/territorialAnalysis/SubsetBanner.test.tsx`.
- [x] 2.2 Fix tripwire (same file): in `en`, the link "Validate them now" pushes
      `/en/polygons-validation?status=inconsistent`. Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/SubsetBanner.tsx --find 'i18n.language))' --replace '"es"))' --test apps/web/src/components/page/territorialAnalysis/SubsetBanner.test.tsx`.
- [x] 2.3 Regression guard (same file), green pre-change: with subset `"all"`, no left-out sentence,
      no "Validarlos ahora", and "Ver polígonos" still calls `onSeePolygons`. Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/SubsetBanner.tsx --find 'validation?.subset === "valid" && validation.notValidIds.length > 0' --replace 'validation !== null && validation.notValidIds.length > 0' --test apps/web/src/components/page/territorialAnalysis/SubsetBanner.test.tsx`.
- [x] 2.4 Implement design.md Decision 1.

## 3. Checks

Files: (none expected)

- [ ] 3.1 From `apps/web`, these pass, the locales' parity and used-keys tests included:
      - `pnpm exec tsc --noEmit`
      - `pnpm run lint`
      - `pnpm test`

      Then `openspec validate ux2-14b-validate-left-out-link --strict` passes.
