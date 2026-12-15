Groups 1 to 3 are mutually disjoint in files. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use
the equivalent single-site edit and record it in your report. Tests are written first; a fix
tripwire is observed red against the tree before its fix. New text sizes use only `FONT_SIZE`
values (`config/typeScale.ts`).

Spec note: `specs/farm-upload/spec.md` and `specs/landing-page/spec.md` of this change copy whole
requirements as they stand at HEAD 55532e5. If an earlier change of the batch (ux2-03) has
archived an edit to "Each way to upload has its own card" by the time this one is archived, re-copy
that requirement from `openspec/specs/farm-upload/spec.md` and apply only this change's two edits
(the sentence on methods not selected, and the scenario "The selected method stands out") before
running `openspec archive`, so the earlier edit is not reverted.

## 1. One remove style and a red destructive answer

Files: apps/web/src/components/reusable/RemoveButton.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/page/uploadData/FileNotice.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/components/reusable/Modals/RestartAnalysisModal.tsx, apps/web/src/components/reusable/Modals/RestartAnalysisModal.test.tsx

- [x] 1.1 `FarmsUploadStep.test.tsx`: fix tripwire (red pre-change: blue link and inherited
      black): in the case with a KMZ notice (`:237-246`), "Quitar todos" and "Quitar archivo:
      lotes.kmz" both have computed `color` `rgb(184, 50, 39)` and contain an `svg` icon; their
      names and handlers are unchanged. Mutants:
      `--file apps/web/src/components/reusable/RemoveButton.tsx --find 'color: FLOW_COLORS.bad,' --replace 'color: FLOW_COLORS.blue,' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`;
      `--file apps/web/src/components/page/uploadData/FileNotice.tsx --find '<RemoveButton' --replace '<Button color="inherit"' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
      (if the closing tag makes the second mutant invalid JSX, replace the whole element instead and
      record it).
- [x] 1.2 `RestartAnalysisModal.test.tsx` (new): with `pendingCountry="CR"`, fix tripwire (red
      pre-change: the theme's blue): the button "Empezar de nuevo" has the class
      `MuiButton-containedError` and not `MuiButton-containedPrimary`; "Cancelar" is outlined.
      Mutant:
      `--file apps/web/src/components/reusable/Modals/RestartAnalysisModal.tsx --find 'color: "error",' --replace '' --test apps/web/src/components/reusable/Modals/RestartAnalysisModal.test.tsx`.
- [x] 1.3 Decisions 1 and 2: `RemoveButton.tsx` (new), its use in `FarmsUploadStep.tsx` and
      `FileNotice.tsx`, and the confirm action's colour.

## 2. Method cards that look active

Files: apps/web/src/components/page/uploadData/MethodButton.tsx, apps/web/src/components/page/uploadData/MethodButton.test.tsx, apps/web/src/components/page/flow/flowStyles.ts

- [x] 2.1 `MethodButton.test.tsx` (new): two buttons, one `selected`.
      a) fix tripwire (red pre-change: `#f5f7f9`): the one not selected has computed
         `background-color` `rgb(255, 255, 255)` and `border-color` `rgb(182, 198, 214)`.
         Mutant:
         `--file apps/web/src/components/page/uploadData/MethodButton.tsx --find 'backgroundColor: selected ? FLOW_COLORS.blue25 : FLOW_COLORS.white,' --replace 'backgroundColor: selected ? FLOW_COLORS.blue25 : "#f5f7f9",' --test apps/web/src/components/page/uploadData/MethodButton.test.tsx`.
      b) fix tripwire (red pre-change: no check): only the selected one contains the check icon
         (`[data-testid="CheckCircleRoundedIcon"]`) and has `aria-pressed="true"`. Mutant:
         `--file apps/web/src/components/page/uploadData/MethodButton.tsx --find '{selected && <CheckCircleRoundedIcon' --replace '{false && <CheckCircleRoundedIcon' --test apps/web/src/components/page/uploadData/MethodButton.test.tsx`.
- [x] 2.2 Decision 3 in `MethodButton.tsx`; remove the `idle*` tokens and their comment from
      `flowStyles.ts` (`git grep -n "idle" apps/web/src/components/page/flow/flowStyles.ts`
      returns nothing).

## 3. The start page's cards and wording

Files: apps/web/src/components/page/landing/LandingSteps.tsx, apps/web/src/components/page/landing/LandingPageContent.test.tsx, apps/web/src/locales/es/home.json, apps/web/src/locales/en/home.json

- [x] 3.1 `home.json` (es, en): Decision 5's texts and `landing.formats` with `excel` "Excel",
      `geoJsonKml` "GeoJSON · KML", `shapefile` "Shapefile", `drawing` "Dibujo en mapa" / "Map
      drawing", `pdf` "PDF", `geoJson` "GeoJSON".
- [x] 3.2 `LandingPageContent.test.tsx`:
      a) fix tripwire (red pre-change: no chips on cards 1 and 3): `within(getByTestId("step-1"))`
         finds "Excel", "GeoJSON · KML", "Shapefile" and "Dibujo en mapa", and `step-3` finds "PDF"
         and "GeoJSON". Mutant:
         `--file apps/web/src/components/page/landing/LandingSteps.tsx --find '<FormatChips keys={REPORT_FORMATS} />' --replace '' --test apps/web/src/components/page/landing/LandingPageContent.test.tsx`.
      b) fix tripwire (red pre-change: "Empieza por el paso 1"): the steps' subtitle reads "Te
         recomendamos partir por el paso 1. Si ya tienes tus polígonos validados, puedes ir directo
         al 2.". Mutant:
         `--file apps/web/src/locales/es/home.json --find '"stepsSubtitle": "Te recomendamos partir por el paso 1.' --replace '"stepsSubtitle": "Empieza por el paso 1.' --test apps/web/src/components/page/landing/LandingPageContent.test.tsx`.
      c) regression guard: "keeps the category chips when the country changes" (`:63-70`) stays
         green.
- [x] 3.3 `LandingSteps.tsx`: Decision 4, with `const UPLOAD_FORMATS = ["excel", "geoJsonKml",
      "shapefile", "drawing"] as const;`, `const REPORT_FORMATS = ["pdf", "geoJson"] as const;` and
      a local `FormatChips` component.

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 4.1 With `pnpm dev` at 1366×768: the start page's three cards with chips and their links
      at the same height; the upload step's methods all look clickable; the remove actions look
      alike; changing the country after an analysis shows a red "Empezar de nuevo". It records the
      result in the PR. The coder ticks this once the hand-off is in its report.

## 5. Check

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 5.2 `openspec validate ux2-21-remove-styles-and-home --strict` passes.
