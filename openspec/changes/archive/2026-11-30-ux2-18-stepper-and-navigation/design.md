## Context

At HEAD 55532e5 (earlier changes of the batch may have moved lines; find each spot by its symbol):

- `utils/flowStages.ts:86-95` `flowProgress`: `first = at > 1 || validationDone ? 1 : 0.35` and
  `second = at > 2 || analysisDone ? 1 : at === 2 ? 0.35 : 0`. `:47-59` `stageState`: stage 3 is
  `available` only with `analysisDone`; `:130-131` `stageAction` navigates for any stage but the
  current one. `:39-45` `stageFromPathname` strips a two-letter locale prefix.
- `components/page/flow/FlowStepper.tsx:134-136`: the stepper's `ol` has
  `backgroundColor: "rgba(255, 255, 255, 0.08)"` and a blur over the photo; `:153` the locked
  stage's name has `opacity: state === "locked" ? 0.55 : 1`; `:160` every state line has
  `opacity: 0.7`.
- `components/page/flow/FlowLayout.tsx:22-33`: a server component that renders `FlowHeader` and
  the page; every stage layout uses it (`app/[locale]/polygons-validation/layout.tsx:9`).
- `components/reusable/Header/MainNavigation.tsx:40-46` `useAnalysisPath`: analysis results →
  `/territorial-analysis`; validation results → `/polygons-validation`; else the stage 1 upload.
- `context/DataContext.tsx:222-233` the kept keys; `:256-267` `useKeptState`; `:376-386`
  `resetAnalysis`. `test/renderWithData.tsx:12-54` `makeDataContext` lists every field.
- No `window.scrollTo` exists in `apps/web/src`; flow pages change with `router.push`
  (`FlowStepper.tsx:108`).
- `locales/es/flow.json:19` `"skipped": "Sin realizar · opcional"`; `locales/en/flow.json:19`
  `"Not done · optional"`.

## Goals / Non-Goals

**Goals:** the stepper only shows progress that happened; its text is readable without relying
on the photo behind it; the header's "Análisis" takes the user back to where they were; a stage
page starts at its top.

**Non-Goals:** header variants and menus (ux2-19); the start page's copy (ux2-21).

## Decisions

### 1. Bars fill with finished stages only

```ts
const first = at > 1 || validationDone ? 1 : 0;
const second = at > 2 || analysisDone ? 1 : 0;
```

"Passed" still fills: on stage 2 after a direct entry the first bar is full, as the user is past
stage 1 (its dot shows the dashed "skipped" outline). The doc comment drops "partly on the stage
itself". Rejected: filling the first bar only with `validationDone` (a direct entry would show an
empty bar between a skipped stage and the current one, which reads as "go back").

### 2. "Disponible" stays tied to navigation

No code change: stage 3 is `available` only with `analysisDone` (`flowStages.ts:58`), and
`stageAction` navigates for every stage but the current one. A test pins the property for every
combination of current stage and flags.

### 3. A solid veil behind the stepper

`FlowStepper`'s `ol` gets `backgroundColor: STEPPER_VEIL,` with `const STEPPER_VEIL = FLOW_COLORS.ink;`
(opaque `#0b2545`) and loses the blur. The locked stage's name uses
`color: state === "locked" ? FLOW_COLORS.fieldLineHover : FLOW_COLORS.white,` (5.9:1 on the veil)
instead of opacity, and the state line uses `color: FLOW_COLORS.line` (12.8:1) instead of
`opacity: 0.7`. Rejected: keeping the translucent veil and raising the alpha (its contrast depends
on the photo under it, which no test can measure).

### 4. The last flow page, in the flow state

- `DataContext` gains `lastFlowPath: string | null` and `setLastFlowPath`, kept like the other flow
  fields (`KeptKey` gets `"lastFlowPath"`, so a language change keeps it) and set to `null` by
  `resetAnalysis`. `makeDataContext` gets `lastFlowPath: null, setLastFlowPath: vi.fn()`.
- New client component `components/page/flow/FlowRouteEffects.tsx`, rendered by `FlowLayout` next
  to `FlowHeader`. On every pathname change it runs `window.scrollTo({ top: 0, left: 0 });` and
  `setLastFlowPath(withoutLocale(pathname));`.
- `flowStages.ts` adds:

```ts
/** A pathname without its locale prefix: `/en/report-generation` → `/report-generation`. */
export const withoutLocale = (pathname: string) =>
  pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";

export interface ResumeFlags { hasValidation: boolean; hasAnalysis: boolean; farmsLoaded: boolean }
const fallbackPath = ({ hasValidation, hasAnalysis }: ResumeFlags) =>
  hasAnalysis ? "/territorial-analysis" : hasValidation ? "/polygons-validation" : "/polygons-validation/upload-data";

/** Where "Análisis" goes: the last flow page visited, while it still has what it shows. */
export const resumePath = (lastPath: string | null, flags: ResumeFlags): string => {
  if (!lastPath) return fallbackPath(flags);
  const needs: Record<string, boolean> = {
    "/polygons-validation": flags.hasValidation,
    "/territorial-analysis": flags.hasAnalysis,
    "/territorial-analysis/layers": flags.farmsLoaded,
    "/report-generation": flags.hasAnalysis,
  };
  const ok = needs[lastPath] ?? stageFromPathname(lastPath) !== null;
  return ok ? lastPath : fallbackPath(flags);
};
```

- `useAnalysisPath` returns `resumePath(lastFlowPath, { hasValidation, hasAnalysis, farmsLoaded })`
  from `DataContext` (`hasAnalysis = !!territorialAnalysisResults`, as today).

The path is not farm data: it is one of the app's own routes. It lives in memory with the flow,
like the rest of `DataContext`, and never reaches the server or the usage events.

Rejected: `sessionStorage` (the flow itself is in memory; a reload drops the farms by design, so a
remembered path would point at an empty page); deriving the last page from the browser history
(not readable).

### 5. Scroll to the top on each flow page

Part of Decision 4's effect. A change of search params only (the validation tab,
`hooks/useValidationTab.ts:28` with `{ scroll: false }`) keeps the same pathname and doesn't
scroll. Rejected: `scroll: true` on each `router.push` (several call sites, and the stepper's
links would still miss the header offset).

### 6. The skipped label

`flow.json`: `"skipped": "Sin realizar · recomendado"` (es), `"Not done · recommended"` (en).

## Data shape

`DataContextValue` gains:

```ts
/** The last flow page opened, without its locale ("/report-generation"); null before any. */
lastFlowPath: string | null;
setLastFlowPath: Dispatch<SetStateAction<string | null>>;
```

## API contract

N/A: web only.

## Cross-stack wiring

N/A.

## Signal tracing

N/A: `lastFlowPath` is UI navigation state read by one component of the same app, not a signal
between pipeline stages.

## Failure modes

- A remembered page that lost its data (results invalidated, farms reset): `resumePath` falls back
  to today's rule.
- `resetAnalysis` (country change): the path is dropped with the flow.
- A browser without smooth scroll: `scrollTo` with `{ top, left }` jumps, which is what is wanted.

## Risks / Trade-offs

- [Scrolling to the top on a language change] → the page remounts on a language change anyway
  (`DataContext.tsx:217-221` comment); the user lands at its top.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/flowStages.ts` | the stepper and its tests share these pure functions; `stageHref` must not change | `7d73b07`, `d0a975b`; `flowStages.test.ts:92-102` |
| `utils/flowStages.test.ts` | its `flowProgress` table pins 0.35 and changes with Decision 1 | `flowStages.test.ts:93-98` |
| `components/page/flow/FlowStepper.tsx` | the dots' own colours (done, current, locked) must keep 3:1 on the new opaque veil | `FlowStepper.tsx:40-60` |
| `components/page/flow/FlowHeader.test.tsx` | pins "Sin realizar · opcional"; ux2-19 also edits this file | `FlowHeader.test.tsx:70-76` |
| `components/page/flow/FlowRouteEffects.tsx` (new) | must be a client component; `FlowLayout` is async server code | `FlowLayout.tsx:22` |
| `components/page/flow/FlowRouteEffects.test.tsx` (new) | `next/navigation` is the shared stub; `window.scrollTo` is not implemented by jsdom and must be spied | `src/test/navigation.ts` |
| `components/page/flow/FlowLayout.tsx` | the flow header's namespaces are loaded here; the new component needs none | `FlowLayout.tsx:8-14` |
| `context/DataContext.tsx` | a new field must join `KeptKey` or a language change drops it, and `resetAnalysis` must clear it | `DataContext.tsx:217-233`, `:376-386`; `1bf0355` |
| `test/renderWithData.tsx` | `makeDataContext` must stay a complete value or type-check fails | `renderWithData.tsx:12-54` |
| `components/reusable/Header/MainNavigation.tsx` | "Análisis" is active on every flow page; only its href changes | `MainNavigation.tsx:40-46`; `9024203` |
| `components/reusable/Header/MainNavigation.test.tsx` | its resume cases run without `lastFlowPath` and must stay green | `MainNavigation.test.tsx:56-75` |
| `locales/{es,en}/flow.json` | parity test | `src/locales/locales.test.ts` |
