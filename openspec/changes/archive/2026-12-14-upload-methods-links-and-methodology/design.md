## Context

**A2.**
- `MethodButton.tsx:19-55`: a `ButtonBase` with `onClick` and `aria-pressed={selected}`; the
  selected one has a check icon (`:69-81`).
- `FarmsUploadStep.tsx:121`: `const [method, setMethod] = useState<Method>("excel")`;
  `:66`: `METHODS` (excel, geo, pair, manual) in order; `:310-334`: the picker, a `Box` with
  `role="group"` and `aria-label={t("common:farmsUpload:methodsTitle")}`, mapping `METHODS` to
  `MethodButton` with `selected={key === method}` and `onClick={() => setMethod(key)}`.
- `locales/{es,en}/common.json:275-276`: `methodsTitle`, `methodsSubtitle`.
- Tests: `MethodButton.test.tsx:7-37` (role `button`, `aria-pressed`);
  `FarmsUploadStep.test.tsx:131` (`const method = (name) => screen.getByRole("button", { name })`)
  and `:349, 355` (`aria-pressed`). No other test selects a method by role.

**H5.**
- `StepCard.tsx:176-179`: `kind === "page"` renders a `Link` with `{link.label} <span aria-hidden>↗</span>`;
  `:186-197`: `kind === "newTab"`, `target="_blank"`, `↗` and a visually hidden "opens in a new
  tab"; `:166-175, 180-183`: downloads use `↓`.
- `LandingHero.tsx:174-189`: the "Cómo funciona" `Link` to `/documentation` with `↗`.
- `LandingSteps.tsx:147-151`: card 2's link is `kind: "page"` to `/documentation#layers`.
- Test: `LandingPageContent.test.tsx:219-240` (the sample report opens in a new tab; the
  methodology links' `href`).

**M3.**
- `LayerLimitsSection.tsx:64-80`: `AccordionSummary` > flex `Box` > `Typography` (the name) and a
  `CategoryChip`. MUI 7's `Accordion` wraps the summary in an `h3` (heading slot), and the chip's
  text is plain text (`CategoryChip.tsx:14-51`, its icon is `aria-hidden`).
- No visually-hidden helper is exported for reuse (`StepCard.tsx:204-214` keeps a private one;
  `@mui/utils` is not a direct dependency of `apps/web/package.json:27-30`).
- Tests: `MethodologyDocument.test.tsx:395-445` find the toggle by `/Global Forest Watch/`.

## Goals / Non-Goals

**Goals:** the methods' semantics and keyboard match what they do; arrows mean what they promise;
each layer title is read with a pause before its category.

**Non-Goals:** visual redesign; links outside the start page.

## Decisions

### 1. Radio group with a roving tab stop

`MethodButton` renders `role="radio"`, `aria-checked={selected}` and `tabIndex={selected ? 0 : -1}`
(drops `aria-pressed`). Clicking or pressing Space selects it (ButtonBase's click). The picker
becomes `role="radiogroup"` (same `aria-label`) with a `ref` and an `onKeyDown`:

```ts
const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1
  : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
if (step === 0) return;
event.preventDefault();
const index = METHODS.findIndex(({ key }) => key === method);
const next = (index + step + METHODS.length) % METHODS.length;
setMethod(METHODS[next].key);
groupRef.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
```

(the `const next = …` line exactly). **Rejected:** keeping toggle buttons and only changing the text
(the user chose the full pattern); Home/End (not part of the radio group pattern).

### 2. Arrows

`StepCard`'s `kind === "page"` link and `LandingHero`'s link end in `<span aria-hidden>→</span>`;
`kind === "newTab"` keeps `↗`. **Rejected:** no icon (the arrow helps scan the card's action).

### 3. A hidden separator in the summary

`LayerLimitsSection.tsx` adds a module constant `SR_ONLY` (`position: "absolute"`, `width: 1`,
`height: 1`, `overflow: "hidden"`, `clip: "rect(0 0 0 0)"`, `whiteSpace: "nowrap"`), gives the
summary's flex `Box` `position: "relative"`, and puts `<Box component="span" sx={SR_ONLY}>, </Box>`
(exactly) between the name and the chip. Being absolute, it's not a flex item, so the gap doesn't
change. **Rejected:** moving the chip out of the summary (it would leave the accordion's button,
and with it the heading's visual).

## Data shape / API contract / cross-stack wiring

N/A: web-only markup and text.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/components/page/uploadData/MethodButton.tsx` | Unpicked methods must still look active, not disabled | `MethodButton.test.tsx:22-28`; #158 |
| `src/components/page/uploadData/FarmsUploadStep.tsx` | Shared by both upload pages; switching methods must not drop the list; last changed by #263 and #256 | spec `farm-upload` "choosing another one SHALL NOT drop what is already listed" |
| `src/locales/{es,en}/common.json` | Parity; "parcela", never "finca" | `locales/locales.test.ts:63-65` |
| `src/components/page/landing/StepCard.tsx` | The cards are memoized and counted in tests; only the glyph changes | `LandingPageContent.test.tsx:27-40` |
| `src/components/page/landing/LandingHero.tsx` | The link must stay on the lead's line (`whiteSpace: "nowrap"`) | `LandingHero.tsx:178-187` |
| `src/components/page/documentation/LayerLimitsSection.tsx` | The toggle is found by name in four tests; a regex on "Global Forest Watch" still matches | `MethodologyDocument.test.tsx:397, 409` |

## Risks / Trade-offs

- [A screen reader reads ", " as a pause only] → that's the intent.

## Signal tracing

N/A: no signal is introduced.
