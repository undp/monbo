Groups 1 to 3 are mutually disjoint in files. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use
the equivalent single-site edit and record it in your report. Tests are written first; a fix
tripwire is observed red against the tree before its fix. New text sizes use only `FONT_SIZE`
values (`config/typeScale.ts`).

## 1. The country in the header only

Files: apps/web/src/components/reusable/CountryMenu.tsx, apps/web/src/components/reusable/CountryMenu.test.tsx, apps/web/src/components/page/flow/FlowHeader.tsx, apps/web/src/components/page/flow/FlowHeader.test.tsx, apps/web/src/locales/es/flow.json, apps/web/src/locales/en/flow.json

- [x] 1.1 `CountryMenu.test.tsx`:
      a) fix tripwire (red pre-change: hidden): on `/` and `/en` with CO selected, the button
         "País del análisis" exists and contains "Colombia" (replaces "is hidden on the start
         page"). Mutant:
         `--file apps/web/src/components/reusable/CountryMenu.tsx --find 'if (!selectedCountry) return null;' --replace 'if (!selectedCountry || startPage) return null;' --test apps/web/src/components/reusable/CountryMenu.test.tsx`
         (the mutant needs `const startPage = useIsStartPage();` back; if the coder removed it,
         use `if (!selectedCountry || usePathname() === "/") return null;` as the replace and
         record it).
      b) fix tripwire (red pre-change: `rgb(58, 53, 65)`): rendered inside a parent with
         `color: rgb(255, 255, 255)`, the button's computed `color` is `rgb(255, 255, 255)`.
         Mutant:
         `--file apps/web/src/components/reusable/CountryMenu.tsx --find 'color: "inherit",' --replace 'color: "#3A3541",' --test apps/web/src/components/reusable/CountryMenu.test.tsx`.
      c) regression guard: "is hidden without a country" stays green. Mutant:
         `--file apps/web/src/components/reusable/CountryMenu.tsx --find 'if (!selectedCountry) return null;' --replace '' --test apps/web/src/components/reusable/CountryMenu.test.tsx`.
- [x] 1.2 `FlowHeader.test.tsx`: fix tripwire (red pre-change: the link exists): the first case
      becomes "shows the free-use note and no country row": no link "Cambiar país", no text
      "Análisis en", and the note "Gratis · …" with no `opacity` below 1. Mutant: restore the
      link with
      `--file apps/web/src/components/page/flow/FlowHeader.tsx --find '{SHOW_TESTING_ENVIRONMENT_WARNING && <DevEnvWarning />}' --replace '<a href="/">Cambiar país</a>{SHOW_TESTING_ENVIRONMENT_WARNING && <DevEnvWarning />}' --test apps/web/src/components/page/flow/FlowHeader.test.tsx`.
- [x] 1.3 `CountryMenu.tsx`: Decision 1. `FlowHeader.tsx`: Decision 2. `flow.json` (es, en):
      remove `header.analysisIn` and `header.changeCountry`.

## 2. One language menu

Files: apps/web/src/components/reusable/LanguageMenu.tsx, apps/web/src/components/reusable/LanguageMenu.test.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 Add `common:language:nameEs` "Español" and `nameEn` "English" to both locales (the same
      values in both).
- [x] 2.2 `LanguageMenu.test.tsx` (new), with `setPathname("/polygons-validation")` and
      `setSearchParams({ status: "valid" })`:
      a) fix tripwire (red pre-change: a popover with a select): one click on "Idioma" shows a
         `menu` with the `menuitem`s "Español" (`lang="es"`, selected) and "English" (`lang="en"`);
         clicking "English" calls `router.push("/en/polygons-validation?status=valid")`. Mutant:
         `--file apps/web/src/components/reusable/LanguageMenu.tsx --find 'onClick={() => pick(locale)}' --replace 'onClick={() => undefined}' --test apps/web/src/components/reusable/LanguageMenu.test.tsx`.
      b) fix tripwire: clicking "Español" (current) doesn't call `router.push` and closes the menu.
         Mutant:
         `--file apps/web/src/components/reusable/LanguageMenu.tsx --find 'if (locale === currentLocale) return handleClose();' --replace '' --test apps/web/src/components/reusable/LanguageMenu.test.tsx`.
      c) regression guard: the button shows the visible code "ES". Mutant:
         `--file apps/web/src/components/reusable/LanguageMenu.tsx --find '{currentLocale.toUpperCase()}' --replace '' --test apps/web/src/components/reusable/LanguageMenu.test.tsx`.
- [x] 2.3 `LanguageMenu.tsx`: Decision 3, with a `pick(locale)` that starts with
      `if (locale === currentLocale) return handleClose();` and then calls
      `handleChangeLanguage(locale)`.

## 3. The warning in the hero's column

Files: apps/web/src/components/page/landing/LandingHero.tsx

- [x] 3.1 Decision 4. Not covered by a mutant-backed test: `SHOW_TESTING_ENVIRONMENT_WARNING` is a
      build-time constant read at import (`config/env.ts`) and jsdom has no layout. Check by
      reading that the warning is rendered inside the content column and no longer under an
      absolutely positioned box, and confirm it in task 4.1.

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 4.1 With `pnpm dev` and `NEXT_PUBLIC_SHOW_TESTING_ENVIRONMENT_WARNING` on, at 1366×768 and
      390×844: the start page's header shows the country in white once chosen; the warning sits
      in the hero's column; the stage pages' band has no country row; the language menu switches
      in one click; no horizontal scroll at 390 px. It records the result in the PR. The coder
      ticks this once the hand-off is in its report.

## 5. Check

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 5.2 `openspec validate ux2-19-header-and-menus --strict` passes.
