## Context

All paths are under `apps/web/src/` unless said otherwise. MUI is 7.3.11.

**Tokens today**

- `config/theme.ts:78-87`: `primary.main` `#03689E`, `text.primary` `#3A3541`, `text.secondary`
  `#667085`. The button overrides (`:119-159`) already use `palette.landing.blue`.
- `palette.landing` (`config/theme.ts:89-117`) and `FLOW_COLORS`
  (`components/page/flow/flowStyles.ts:5-44`) repeat 15 values under different names
  (`inkSecondary`/`ink2`, `blueTint`/`blue50`, `leafLight`/`leaf`, `leaf`/`leafDark`, …).
- `theme.ts` is a client module (`"use client"`, `:1`); `flowStyles.ts` is a plain one.
- `FIELD` (`components/reusable/inputs/fieldStyles.ts:4-17`) is applied by hand in
  `ManualFarmFields.tsx` (`:88`, `:123`, `:136`, `:219`, `:245`, `:281`), `CoordinatesInput.tsx:71`
  and `AdminLoginPageContent.tsx:135`. The other fields have MUI's look: `SearchBar.tsx:80`,
  `SearchParamSelector`, `ColumnFilterMenu.tsx:128`, `ResultCommentModal.tsx:121`, and the admin's
  `LayerForm.tsx:103`, `CategoryForm.tsx:98`, `FieldFormDialog.tsx:157`,
  `AdminUsagePageContent.tsx:174-192`, `RasterUploadSection.tsx:656`.
- Literals left: `#03689E` in `components/reusable/DropZone.tsx:148`; `#3A3541` in
  `components/icons/PointIcon.tsx:20` and `PolygonIcon.tsx:22`. `utils/report/styles.ts:94` has
  `#3A3541` too and stays: the report doesn't change.

**Focus today**

| Where | What |
|---|---|
| `territorialAnalysis/MapView.tsx:176-179`, `SubsetBanner.tsx:188-191`, `MapsDetailsModal.tsx:114-118`, `uploadData/MethodButton.tsx:59`, `uploadData/DrawArea.tsx:36-39` | 2 px blue, offset 2 |
| `territorialAnalysis/FarmsList.tsx:248-251` | 2 px blue, offset -2 (full-width rows) |
| `landing/StepCard.tsx:75-78`, `landing/CountryPill.tsx:45` | 3 px blue, offset 2 |
| `admin/AdminSidebar.tsx:34` | 2 px blue, offset 2 |
| `flow/FlowStepper.tsx:209-212` | 2 px translucent white |
| `reusable/Header/MainNavigation.tsx:132-135` | 2 px `currentColor` |
| `reportGeneration/DownloadFormatModal.tsx:55-56` | `outline: none` and a `blue50` shadow (1.1:1) |
| `admin/CategoryForm.tsx:215-217` | not focus: the chosen swatch |
| everything else on `ButtonBase` (`CountryMenu`, `LanguageMenu`, buttons, checkboxes, tabs, menu items, sort labels, accordions) | nothing: `outline: 0` |
| native links and the upload's `DropZone` root | the browser's default |

## Goals / Non-Goals

**Goals:** one ring, one set of shared values, one theme that gives both by inheritance, and a test
that stops the next local copy.

**Non-Goals:** those of proposal.md. No screen is restyled by hand.

**Size.** This change touches about 30 source files, over the 15-file guideline, in 17 tasks. Most
edits delete one rule per file. Splitting it would leave two focus styles, or two field looks, on
`dev` between the parts, and every part would edit `theme.ts`.

## Decisions

### D1. `config/colors.ts` holds the shared values

A plain module (no `"use client"`), so server and client code can read it:

```ts
/**
 * Monbo's shared colors, defined once. Blue operates: buttons, links, fields, checks and chosen
 * options. Green reports: progress, completed stages, good states and the brand (the chosen
 * country included). Errors are red; results have their own colors (RESULT_COLORS, in theme.ts).
 */
export const MONBO_COLORS = {
  white: "#ffffff",
  blue: "#0d64a0",
  blueDark: "#0a4f7e",
  blueTint: "#e8f1fa",
  ink: "#0b2545",
  inkSecondary: "#3d5873",
  muted: "#546a80",
  line: "#e2ecf5",
  fieldLine: "#b6c6d6",
  fieldLineHover: "#8aa3bb",
  pageBackground: "#f6faf8",
  forest: "#0e3b30",
  leaf: "#2f8f5e",
  leafLight: "#5cc08a",
  onLeafLight: "#06301f",
  mint: "#eef7f1",
  bad: "#b83227",
} as const;
```

`palette.landing` and `FLOW_COLORS` keep every key and value and take the shared ones from here:

| `MONBO_COLORS` | `palette.landing` | `FLOW_COLORS` |
|---|---|---|
| `blue`, `blueDark`, `ink`, `muted`, `line`, `fieldLine`, `mint` | same names | same names |
| `blueTint` | `blueTint` | `blue50` |
| `inkSecondary` | `inkSecondary` | `ink2` |
| `fieldLineHover` | `silhouette` | `fieldLineHover` |
| `pageBackground` | `background` | `pageBackground` |
| `forest` | `forest` | `forestInk` |
| `leaf` / `leafLight` / `onLeafLight` | same names | `leafDark` / `leaf` / `leafInk` |
| `white`, `bad` | — | same names |

Colors only one of them has (`navy`, `eyebrow`, `blue25`, `ok`, `warn`, the category tints…) stay
where they are. The comments with the contrast figures stay with `FLOW_COLORS`.

Rejected: one palette for both and renaming every reader (over 60 files, no visible gain). Importing
`FLOW_COLORS` from `theme.ts` (the theme would depend on a screen's folder).

### D2. The theme's palette

```ts
primary: { main: MONBO_COLORS.blue, dark: MONBO_COLORS.blueDark },
text: { primary: MONBO_COLORS.ink, secondary: MONBO_COLORS.muted },
```

`text.secondary` moves too: `#667085` is 4.36:1 on `blue50`, below the AA that `interface-style`
("Secondary and status texts meet AA contrast") asks for; `muted` is 4.90:1. Nothing loses contrast:

| On white | Before | After |
|---|---|---|
| primary | 6.04:1 | 6.27:1 |
| text.primary | 11.89:1 | 15.39:1 |
| text.secondary | 4.97:1 | 5.60:1 |

`background.default`, `error` and the other MUI state colors stay. The existing MuiButton variants
stay as they are. The three literals become `FLOW_COLORS.blue` in `DropZone.tsx` (the file already
imports it) and `MONBO_COLORS.ink` in the two icons.

### D3. The fields, in the theme

`fieldStyles.ts` is deleted, with its uses (in `ManualFarmFields.tsx:87-88` the whole `sx` prop goes:
`{...extra}` already carries `extra.sx`). In `theme.ts`, with
``const NOTCH = `.${outlinedInputClasses.notchedOutline}`;``:

```ts
MuiOutlinedInput: {
  styleOverrides: {
    root: {
      borderRadius: 10,
      backgroundColor: MONBO_COLORS.white,
      [`& ${NOTCH}`]: { borderColor: MONBO_COLORS.fieldLine },
      [`&:hover ${NOTCH}`]: { borderColor: MONBO_COLORS.fieldLineHover },
      [`&.${outlinedInputClasses.focused} ${NOTCH}`]: { borderColor: MONBO_COLORS.blue },
      // An error stays red, also while focused
      [`&.${outlinedInputClasses.error} ${NOTCH}`]: { borderColor: MONBO_COLORS.bad },
      [`&.${outlinedInputClasses.disabled} ${NOTCH}`]: { borderColor: MONBO_COLORS.fieldLine },
    },
  },
},
MuiFormLabel: { styleOverrides: { root: { "&.Mui-error": { color: MONBO_COLORS.bad } } } },
MuiFormHelperText: { styleOverrides: { root: { "&.Mui-error": { color: MONBO_COLORS.bad } } } },
```

- **The selectors need `.MuiOutlinedInput-notchedOutline`, not `fieldset`**, and this order. MUI's
  own rules are `&:hover .notchedOutline` and `&.Mui-focused .notchedOutline`
  (`OutlinedInput/OutlinedInput.js:54-94`): a `fieldset` selector loses to them, and a hover rule
  without the focus and disabled rules after it would win over both.
- `MuiFormLabel` also covers `InputLabel`, which is built on it. The label's blue focus comes from
  `primary`.
- `SearchBar`'s own `backgroundColor: "white"` (`SearchBar.tsx:81`) becomes redundant: remove it.

### D4. The disabled button

In the existing `MuiButton` override: in `root`, before `variants`:

```ts
"&:active, &.Mui-focusVisible": { boxShadow: "none" },
"&.Mui-disabled": { color: MONBO_COLORS.muted },
// A centered spinner replaces the label
"&.MuiButton-loading.MuiButton-loadingPositionCenter": { color: "transparent" },
```

and two entries in `variants`, for every color:

```ts
{ props: { variant: "contained" }, style: { "&.Mui-disabled": { backgroundColor: MONBO_COLORS.line } } },
{ props: { variant: "outlined" }, style: { "&.Mui-disabled": { borderColor: MONBO_COLORS.line } } },
```

plus `loadingIndicator: { color: MONBO_COLORS.muted }` beside `root`. `muted` on `line` is 4.68:1.

- **The loading rule is needed.** MUI hides the label with `&.MuiButton-loading { color: transparent }`,
  the same specificity as ours, so without it the label shows under the spinner.
  `DownloadFormatModal.tsx:217` is the one button with `loading`.
- The first line keeps the "no shadow" of `interface-style`: MUI gives a contained button a shadow
  when it is pressed or focused (`Button/Button.js`, `contained` variant).

### D5. `config/focusRing.ts`, and who draws it

```ts
import { MONBO_COLORS } from "./colors";

const FOCUS_RING_COLOR = "--monbo-focus-ring";
const OUTLINE = `3px solid var(${FOCUS_RING_COLOR}, ${MONBO_COLORS.blue})`;

/** The keyboard focus ring. The theme gives it to every control. */
export const FOCUS_RING = { outline: OUTLINE, outlineOffset: 2 } as const;
/** The same ring inside the control's edge, where its container would cut it. */
export const FOCUS_RING_INSET = { outline: OUTLINE, outlineOffset: -3 } as const;
/** On a dark surface: the rings inside it are white. */
export const FOCUS_RING_ON_DARK = { [FOCUS_RING_COLOR]: MONBO_COLORS.white } as const;
```

A CSS variable, so a control doesn't need to know where it sits: menus and dialogs opened from a
dark header are portaled to `<body>` and get the blue ring on their own.

**In the theme:**

- `MuiCssBaseline` (already rendered, `app/[locale]/layout.tsx:70`):
  `"a:focus-visible, button:focus-visible, summary:focus-visible": FOCUS_RING` and, as a separate
  rule, `':where([tabindex="0"]):focus-visible': FOCUS_RING`. `:where` keeps its specificity under
  MUI's `.MuiInputBase-input:focus { outline: 0 }`, so a `Select` (a `div` with `tabindex="0"`)
  keeps its border as its focus. Elements with `tabindex="-1"` (dialog containers) are left out on
  purpose: MUI focuses them when a dialog opens.
- `MuiButtonBase` and `MuiLink` `root`: `"&.Mui-focusVisible": FOCUS_RING`.
- `"&.Mui-focusVisible": FOCUS_RING_INSET` in `MuiMenuItem`, `MuiTab`, `MuiAccordionSummary`,
  `MuiToggleButton`, `MuiCheckbox` and `MuiRadio` (`root`) and in `MuiSwitch` (`switchBase`): menus,
  tab strips, accordions and the switch clip their content, joined toggles cover each other's edges,
  and the checkbox lists scroll (`ColumnFilterMenu.tsx:138`, `ReportFarmList.tsx:140`).

**In the components:**

| File | Edit |
|---|---|
| `MapView.tsx`, `SubsetBanner.tsx`, `DrawArea.tsx`, `MethodButton.tsx`, `CountryPill.tsx`, `AdminSidebar.tsx` | delete the focus rule |
| `MapsDetailsModal.tsx` | keep the `Mui-focusVisible` background (MUI darkens a focused chip), delete its outline |
| `FarmsList.tsx` | `"&.Mui-focusVisible": FOCUS_RING_INSET` |
| `DownloadFormatModal.tsx` | delete `outline: "none"` and the shadow: the card is a `tabindex="0"` element |
| `FlowStepper.tsx` | keep the background, delete the outline |
| `MainNavigation.tsx` | `"&:hover, &:focus-visible"` gets `opacity: 1` (a 0.75 link would dim its ring), delete the outline |
| `StepCard.tsx` | `"&:has(.step-open:focus-visible)": FOCUS_RING_INSET`, and `"&:focus-visible": { outline: "none" }` on `.step-open`: the card shows the ring for it, not twice |
| `Map.tsx` | `"&.Mui-focusVisible": FOCUS_RING_INSET` in `CONTROL_ICON`: outside it would sit on the satellite photo |
| `LayerCategoryPicker.tsx:281`, `CategoryForm.tsx:486` | `"&.Mui-focusVisible": FOCUS_RING` in the checkbox's and the radio's `sx`: their padding is 2 px, so an inset ring would cross the icon |
| `HeaderBar.tsx` (start page branch), `FlowHeader.tsx`, `LandingHero.tsx` (their root `sx`) | `...FOCUS_RING_ON_DARK` |

`StepCard` uses the inset ring because from `md` up the cards overlap the dark hero
(`LandingPageContent.tsx`, `margin: "-92px auto 0"`), where blue is 2.0:1 to 2.5:1; inside the white
card it is 6.27:1. White on the hero's darkest and lightest stops is 15.68:1 and 12.45:1.

`CategoryForm.tsx:215-217` is left alone: it marks the chosen swatch. While the swatch has the focus,
the ring takes the outline's place, and the check icon and `aria-pressed` still tell it is chosen.
The methodology page's dark hero has no controls.

### D6. Guards

- `src/test/sourceFiles.ts`: the file walk of `config/typeScale.test.ts:12-25` moved to a helper
  (`SRC`, `sourceFiles`), used by that test and the new ones. Same exclusions: `utils/report`,
  `test`, `*.test.ts(x)`.
- `config/focusRing.test.tsx` scans the source: a literal outline
  (`` /\boutline:\s*["'`](?!none|0)/ ``) in no file (`focusRing.ts` names its value), and a removed one
  (`` /\boutline:\s*(?:["'`](?:none|0)["'`]|0\b)/ ``) only in `components/page/landing/StepCard.tsx`.
- `config/theme.test.tsx` scans for `#03689e` and `#3a3541`, ignoring case: none.

### Testing keyboard focus in jsdom

jsdom 30 matches `:focus-visible` only after a Tab. A new helper, `src/test/keyboardFocus.ts`,
makes it reliable for MUI's controls (checked while planning, with MUI 7.3.11):

```ts
/** Focuses `element` as the Tab key does, so MUI marks it `Mui-focusVisible`. */
export const focusByKeyboard = (element: HTMLElement) =>
  act(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.keyDown(document.body, { key: "Tab" });
    element.focus();
    fireEvent.keyUp(element, { key: "Tab" });
  });
```

Native elements (`a`, `button`, `[tabindex="0"]`) are not reliable there: their rule is checked in
the injected `<style>` text. A checkbox's, a radio's and a switch's class goes on the input's parent.
jsdom computes no layout, so clipping is a matter for the before/after screenshots, which the
orchestrator takes.

### API, data, wiring, signals

N/A: no request, response, stored data, environment variable or i18n key changes, and the change
introduces no signal between stages.

## Hazards

| File | Known failure mode | Evidence |
|---|---|---|
| `config/theme.ts` | A `fieldset` selector or a wrong order makes an error field turn blue on focus or hover | `OutlinedInput/OutlinedInput.js:54-94`; `fieldStyles.ts:11-12` |
| `config/theme.ts` | The disabled color shows the label under the loading spinner | `Button/Button.js`, `loadingPosition: 'center'` |
| `config/theme.test.tsx:31-36` | Pins MUI's disabled gray: it must be rewritten, not kept | the file |
| `landing/StepCard.tsx` | `all: unset` removes the outline of the stretched button today; the global `button:focus-visible` rule would bring it back around the title | `StepCard.tsx:138` |
| `flow/FlowStepper.tsx` | Its glass look was restored after a regression: change only the outline | PR #208; `analysis-flow-stages`, "The stepper is a glass panel over the forest image" |
| `territorialAnalysis/MapsDetailsModal.tsx` | Without the background rule a focused chosen chip is white on gray | `MapsDetailsModal.tsx:113` |
| `ManualFarmFields.tsx` | `extra.sx` must survive the removal of the array `sx` | `ManualFarmFields.tsx:84-88` |
| `flow/flowStyles.ts` | Its contrast figures are tested: values must not change | `flowStyles.test.ts:20-32` |
| `LayerCategoryPicker.tsx` | Its tests read the injected hover rule of the cards | `LayerCategoryPicker.test.tsx:60-80` |
| The other files of D5, the icons and `DropZone.tsx` | None known | — |

## Documentation (for the documenter, not the coder)

- `docs/onboarding.md` §3.3: `config/colors.ts` and `config/focusRing.ts` in the tree, and a short
  section with the color roles and the focus ring.
- `CLAUDE.md`, "Web" conventions: one bullet (blue operates, green reports; shared colors in
  `config/colors.ts`; the theme gives the field look and the focus ring, so no component sets an
  `outline`; `config/focusRing.test.tsx` fails otherwise).

## Risks / Trade-offs

- [Admin and results fields change shape (10 px corners, white background)] → intended; covered by
  the before/after screenshots.
- [A control inside a clipping container we missed shows a cut ring] → the table above lists those
  found; `FOCUS_RING_INSET` is the one-line fix.
- [The disabled filled button is light, and could read as a secondary one] → it has no border and no
  blue, and the flow pages say next to it why it is off (`StepFooter`).
