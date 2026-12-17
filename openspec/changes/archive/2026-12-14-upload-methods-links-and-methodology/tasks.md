Groups 1, 2 and 3 write disjoint files; group 4 writes only test files, disjoint from all three. All paths under `apps/web/`. Run commands from `apps/web`.

## 1. Upload methods as a radio group (A2)

Files: apps/web/src/components/page/uploadData/MethodButton.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 `common.json:276`: es `"methodsSubtitle": "Elige cómo cargarlos. Después puedes sumar otro método."`, en `"methodsSubtitle": "Choose how to upload them. You can add another method afterwards."`.
- [x] 1.2 `MethodButton.tsx:29-31`: `role="radio"`, `aria-checked={selected}` and `tabIndex={selected ? 0 : -1}` (each exactly, on its own line); drop `aria-pressed`. Update the doc comment.
- [x] 1.3 `FarmsUploadStep.tsx:310-313`: `role="radiogroup"` (same `aria-label`), a `groupRef` and the `onKeyDown` of design Decision 1 (with the line `const next = (index + step + METHODS.length) % METHODS.length;` exactly).

## 2. Link arrows (H5)

Files: apps/web/src/components/page/landing/StepCard.tsx, apps/web/src/components/page/landing/LandingHero.tsx

- [x] 2.1 `StepCard.tsx:178`: `{link.label} <span aria-hidden>→</span>` for `kind === "page"`; keep `↗` at `:192` for `newTab`.
- [x] 2.2 `LandingHero.tsx:188`: `{t("home:landing:howItWorks")} <span aria-hidden>→</span>`.

## 3. Layer titles in the methodology (M3)

Files: apps/web/src/components/page/documentation/LayerLimitsSection.tsx

- [x] 3.1 Add the module constant `SR_ONLY` (design Decision 3), `position: "relative"` on the summary's flex `Box` (`:65`), and `<Box component="span" sx={SR_ONLY}>, </Box>` (exactly) between the name's `Typography` and the chip.

## 4. Tests

Files: apps/web/src/components/page/uploadData/MethodButton.test.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/components/page/landing/LandingPageContent.test.tsx, apps/web/src/components/page/documentation/MethodologyDocument.test.tsx

- [x] 4.1 `MethodButton.test.tsx`: query by role `radio`. **Fix tripwire** ("checks only the picked method"): the picked one has `aria-checked="true"` and the check icon, the other `aria-checked="false"` and none; neither has `aria-pressed`. Red before 1.2.
  Mutant: `falsify.mjs --file apps/web/src/components/page/uploadData/MethodButton.tsx --find 'aria-checked={selected}' --replace 'aria-pressed={selected}' --test apps/web/src/components/page/uploadData/MethodButton.test.tsx`
- [x] 4.2 **Fix tripwire** (`MethodButton.test.tsx`, "puts only the picked method in the tab order"): `tabIndex` is `0` on the picked one and `-1` on the other. Red before 1.2.
  Mutant: `--file apps/web/src/components/page/uploadData/MethodButton.tsx --find 'tabIndex={selected ? 0 : -1}' --replace 'tabIndex={0}'`
- [x] 4.3 `FarmsUploadStep.test.tsx:131`: `const method = (name: RegExp) => screen.getByRole("radio", { name });`; `:349, 355` read `aria-checked`.
- [x] 4.4 **Fix tripwire** (`FarmsUploadStep.test.tsx`, "moves between methods with the arrow keys"): the group is `getByRole("radiogroup", { name: "¿Cómo tienes tus polígonos o puntos?" })`; `keyDown` ArrowRight on "Plantilla Excel" checks and focuses "Archivo geográfico" and shows its steps; ArrowLeft on "Plantilla Excel" checks and focuses "Dibujar en el mapa"; the listed sources are unchanged. Red before 1.3.
  Mutant: `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'const next = (index + step + METHODS.length) % METHODS.length;' --replace 'const next = index;'`
- [x] 4.5 **Fix tripwire** (`FarmsUploadStep.test.tsx`): the line "Elige cómo cargarlos. Después puedes sumar otro método." is shown and "Puedes usar varios" is not. Red before 1.1.
  Mutant: `--file apps/web/src/locales/es/common.json --find '"methodsSubtitle": "Elige cómo cargarlos. Después puedes sumar otro método."' --replace '"methodsSubtitle": "Elige un método. Puedes usar varios."'`
- [x] 4.6 **Fix tripwire** (`LandingPageContent.test.tsx`, "links to the methodology" `:232-240`): "How it works" ends in "→" and has no "↗". Red before 2.2.
  Mutant: `--file apps/web/src/components/page/landing/LandingHero.tsx --find '{t("home:landing:howItWorks")} <span aria-hidden>→</span>' --replace '{t("home:landing:howItWorks")} <span aria-hidden>↗</span>'`
- [x] 4.7 **Fix tripwire** (same test): "See layers by country" ends in "→" and has no "↗". Red before 2.1.
  Mutant: `--file apps/web/src/components/page/landing/StepCard.tsx --find '{link.label} <span aria-hidden>→</span>' --replace '{link.label} <span aria-hidden>↗</span>'`
- [x] 4.8 **Regression guard** (`LandingPageContent.test.tsx`, the sample-report `it.each` `:219-230`): its text contains "↗". Green before and after.
  Mutant: `--file apps/web/src/components/page/landing/StepCard.tsx --find '{link.label} <span aria-hidden>↗</span>' --replace '{link.label} <span aria-hidden>→</span>'` (post-change, `↗` is unique in the file)
- [x] 4.9 **Fix tripwire** (`MethodologyDocument.test.tsx`, "reads a layer's title apart from its category"): in the limits section, a button whose accessible name matches `/^Global Forest Watch\s*,\s*Deforestación$/`, and no visible text "," next to the title (the separator's element has the clip style). Red before 3.1.
  Mutant: `--file apps/web/src/components/page/documentation/LayerLimitsSection.tsx --find '<Box component="span" sx={SR_ONLY}>, </Box>' --replace ''`
- [x] 4.10 Run `pnpm exec vitest run src/components/page/uploadData src/components/page/landing src/components/page/documentation src/locales`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## Must not

- Drop the listed sources when switching methods.
- Remove the "opens in a new tab" text of the sample report's link.
- Touch `docs/`.
