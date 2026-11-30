## Context

At HEAD 55532e5 (earlier changes of the batch may have moved lines; find each spot by its symbol):

- `uploadData/FarmsUploadStep.tsx:332-342` "Quitar todos": a bare `<button>` styled with
  `HOW_TO_LINK` (`uploadStepStyles.ts:11-25`, blue 14 px link text).
- `uploadData/FileNotice.tsx:137-144` "Quitar archivo": `<Button size="small" color="inherit">`.
- `reusable/Modals/RestartAnalysisModal.tsx:38-49`: the actions, "Empezar de nuevo" with
  `variant: "contained"` and no colour, painted blue by the theme's contained-primary rule
  (`config/theme.ts:136-141`). `ActionModal.tsx:12-15`, `:31-34` pass any `ButtonProps` through.
- `uploadData/MethodButton.tsx:31-66`: a method not chosen uses `FLOW_COLORS.idle*`
  (`flowStyles.ts:34-43`, "muted like a disabled control"); the chosen one a blue border and
  `blue25`. The `idle*` tokens have no other consumer (`git grep idleBackground`).
- `landing/LandingSteps.tsx:88-174`: card 1 and card 3 have no children; card 2 renders the three
  category chips (`:113-161`). `landing/StepCard.tsx:42-53` the link already has
  `marginTop: "auto"`; the grid stretches the cards (`LandingSteps.tsx:81`).
- `locales/es/home.json:25` `stepsSubtitle` "Empieza por el paso 1. …"; `:28-42` the steps' texts.

## Goals / Non-Goals

**Goals:** one way to show "remove"; a destructive answer that doesn't look like the default;
method cards that look clickable; balanced start-page cards and the agreed wording.

**Non-Goals:** icon buttons; the validation modals' "Quitar"; the stepper.

## Decisions

### 1. `RemoveButton`

```tsx
export const RemoveButton: React.FC<ButtonProps> = ({ children, sx, ...props }) => (
  <Button variant="text" size="small" startIcon={<DeleteOutlineRoundedIcon />}
    {...props}
    sx={[{ color: FLOW_COLORS.bad, fontWeight: 600, minHeight: 32,
      "&:hover": { backgroundColor: FLOW_COLORS.badBackground } }, ...(Array.isArray(sx) ? sx : [sx])]}>
    {children}
  </Button>
);
```

`FLOW_COLORS.bad` (`#b83227`) has 5.96:1 on white and 5.2:1 on `badBackground`. "Quitar todos"
and "Quitar archivo" use it, keeping their accessible names (`FileNotice`'s `aria-label` with the
file name). Rejected: a neutral grey (removing everything from the list is destructive; the
audit asks for one style, and red is the flow's error family).

### 2. Destructive confirmation in the error colour

`RestartAnalysisModal`'s confirm action gets `color: "error"` (MUI's `containedError`, not the
theme's blue variant); "Cancelar" stays outlined. Rejected: an outlined destructive button (it
would look secondary next to "Cancelar").

### 3. Method cards that look active

A method not chosen: `FLOW_COLORS.white` background, `FLOW_COLORS.fieldLine` border, the icon tile
in `blue50`/`blue`, the title in `ink` and the description in `muted` (the chosen card's colours).
The chosen card keeps its blue border, `blue25` and ring, and shows a 18 px
`CheckCircleRoundedIcon` in `FLOW_COLORS.blue` at the icon tile's top-right corner (`aria-hidden`;
`aria-pressed` already tells the state). Hover on a card not chosen sets `borderColor:
FLOW_COLORS.blueLine`. The `idle*` tokens and their comment leave `flowStyles.ts`.

### 4. Chips on every start-page card

`LandingSteps` adds a small `FormatChips` list (`ul`, neutral chips: white background,
`colors.line` border, `colors.inkSecondary` text) as card 1's children ("Excel", "GeoJSON · KML",
"Shapefile", "Dibujo en mapa") and card 3's ("PDF", "GeoJSON"). Card 2 keeps its coloured
category chips. The links already sit at the bottom (`marginTop: "auto"`); with chips on every
card they line up. The chips are labels: no links, no `button`. Texts in `home:landing:formats.*`.

### 5. The start page's wording

`home.json` (es): `stepsSubtitle` "Te recomendamos partir por el paso 1. Si ya tienes tus
polígonos validados, puedes ir directo al 2."; `steps.validation.description` "Súbelos o
dibújalos. Revisamos errores y traslapes."; `steps.report.description` "Para presentar en tu
proceso de debida diligencia (EUDR)." English: "We recommend starting with step 1. If your
polygons are already validated, you can go straight to step 2."; "Upload or draw them. We check
errors and overlaps."; "Ready for your due diligence process (EUDR)."

## Data shape

N/A.

## API contract

N/A: web only.

## Cross-stack wiring

N/A.

## Signal tracing

N/A: no signal.

## Failure modes

- A narrow card: the chips wrap (`flexWrap: "wrap"`), as card 2's do today.

## Risks / Trade-offs

- [Reverses #158's muted methods] → the audit found the muted cards read as disabled; the chosen
  one stays distinct by its blue border, tint, ring and check.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/reusable/RemoveButton.tsx` (new) | none known | — |
| `uploadData/FarmsUploadStep.tsx` | ux2-03 rewrites its footer; the remove-all action sits in the list section's header | `FarmsUploadStep.tsx:440-447`; `d0a975b` |
| `uploadData/FarmsUploadStep.test.tsx` | finds "Quitar todos" and "Quitar archivo: lotes.kmz" by role and name; keep the names | `FarmsUploadStep.test.tsx:156`, `:184`, `:244` |
| `uploadData/FileNotice.tsx` | its `aria-label` names the file | `FileNotice.tsx:141` |
| `reusable/Modals/RestartAnalysisModal.tsx` | used by the header's country menu and the start page's pills through `useCountryChange` | `CountryMenu.tsx:72-76`; `0744cb0` |
| `reusable/Modals/RestartAnalysisModal.test.tsx` (new) | none known | — |
| `uploadData/MethodButton.tsx` | reverses `6e982f5d` ("mute unpicked upload methods"); the `farm-upload` spec text changes with it | `6e982f5d`; `farm-upload` "Each way to upload has its own card" |
| `uploadData/MethodButton.test.tsx` (new) | none known | — |
| `flow/flowStyles.ts` | ux2-01 edits other tokens in this object; remove only the `idle*` keys | ux2-01 |
| `landing/LandingSteps.tsx` | the steps re-render only when `onOpenStage` changes (`memo`); keep the chips static | `LandingSteps.tsx:40`; `LandingPageContent.test.tsx:49-61` |
| `landing/LandingPageContent.test.tsx` | `getByText("GeoJSON")` would match cards 1 and 3; query within each card | `LandingPageContent.test.tsx:63-70` |
| `locales/{es,en}/home.json` | parity | `src/locales/locales.test.ts` |
