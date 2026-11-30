## Context

`ux2-01` adds the scale and the guard. `ux2-06` adds:
- the batch's rounding rule (its design.md, Decision 1);
- the guard's reading of `font:` shorthands;
- the requirement "Text uses a six-size type scale".

This change sweeps `components/page/landing/` and `components/reusable/` (top level and `inputs/`;
`Header/` and `Modals/` were swept by `ux2-06`).

Sizes this change touches (opened in this run):

| File | Line | Today | After |
|---|---|---|---|
| `components/reusable/DropZone.tsx` | 131 | 13 | 14 |
| `components/reusable/CategoryChip.tsx` | 27 (text) | 12.5 | 12 |
| `components/reusable/CategoryChip.tsx` | 47 (icon) | 13 | 14 |
| `components/reusable/LoadingScreen.tsx` | 43 | 15 | 14 |
| `components/page/landing/StepArrow.tsx` | 23 (icon) | 26 | 28 |
| `components/page/landing/LandingStart.tsx` | 72 (`font:`) | `700 11px/1` | `700 12px/1` |
| `components/page/landing/LandingStart.tsx` | 123 | 13 | 14 |
| `components/page/landing/LandingHero.tsx` | 114 | 13 | 14 |
| `components/page/landing/LandingHero.tsx` | 152 (h1) | `{ xs: 34, md: 42 }` | `{ xs: 28, md: 42 }` |
| `components/page/landing/LandingHero.tsx` | 158 (h1, roomy) | 56 | 42 |
| `components/page/landing/LandingHero.tsx` | 170 (lead) | 18 | **16** (exception) |
| `components/page/landing/LandingSteps.tsx` | 66 (h2) | 17 | 16 |
| `components/page/landing/LandingSteps.tsx` | 73 | 13 | 14 |
| `components/page/landing/LandingSteps.tsx` | 136 (chip) | 12.5 | 12 |
| `components/page/landing/LandingSteps.tsx` | 155 (chip icon) | 13 | 14 |
| `components/page/landing/LandingTrust.tsx` | 24 | 13 | 14 |
| `components/page/landing/StepCard.tsx` | 48 | 13 | 14 |
| `components/page/landing/StepCard.tsx` | 117 (h3) | 18 | **16** (exception) |

These are already on the scale and need no edit:
- `reusable/DropZone.tsx:96` (14);
- `reusable/ResultChip.tsx:27` (12);
- `reusable/DevEnvWarning.tsx:19` (`"12px"`);
- `reusable/Table.tsx:71` (12);
- `landing/LandingStart.tsx:102,138` (14, 16);
- `landing/LandingHero.tsx:130,139,174,184` (16, `12px`, 20, 16);
- `landing/LandingTrust.tsx:30` (16);
- `landing/CountryPill.tsx:34` (14);
- `landing/StepCard.tsx:88,109,154` (`14px`, 20, 14).

`reusable/inputs/` has no size literal.

## Goals / Non-Goals

**Goals:**
- The start page and the shared components are on the scale, and the guard covers them.
- The start page still fits 1366×768 (`openspec/specs/landing-page/spec.md:125-142`).

**Non-Goals:**
- The PDF report: react-pdf's own A4 point scale, and its pagination is audit evidence.
- Any start page content or layout change (`ux2-18`, `ux2-19`).

## Decisions

1. **On the start page, 18 goes to 16, not 20.** The batch's rule sends 18 to 20. The lead
   (`LandingHero.tsx:170`) and the step titles (`StepCard.tsx:117`) both sit above the fold that
   `landing-page` "Fits a 1366×768 screen" protects (`landing-page/spec.md:127`). A taller lead and
   three taller card titles push the "Empezar en …" button down.
   - 16 keeps the hierarchy: the titles are bold heading font over 14 px body, and the lead is
     still above the body. The roomy-screen lead stays 20 (`:174`).
   - Rejected: 20 with a manual check that may then fail. That would leave the decision to review.
2. **The phone headline goes from 34 to 28.** The rule's bands put 24–34 at 28 (`ux2-06`,
   Decision 1). 42 px on a 390 px phone would wrap the Spanish headline into many lines.
3. **The roomy headline goes from 56 to 42.** 42 is the scale's top. The roomy hero still grows
   into the spare height, because its block is centered (`landing-page/spec.md:127`), so the
   smaller headline leaves no blank band.
4. **Literals, not tokens** (as `ux2-06`, Decision 2).

API contract: N/A, styling only. Data shape: N/A. Cross-stack wiring: N/A. Signal tracing: N/A.
No marker, label, verdict or state is emitted for another stage.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `landing/LandingHero.tsx` | The fit at 1366×768 and the roomy-screen fill depend on these sizes. Any growth hides the start button. | 6e982f5 "Fill the start page's height" (#158); `landing-page/spec.md:125-142`; `LandingHero.tsx:15` `ROOMY_SCREEN` |
| `landing/StepCard.tsx` | Card titles above the fold, the same fit. | #134 |
| `landing/LandingSteps.tsx` | The chips shrink 12.5 → 12; no known hazard. | #139, #134 |
| `landing/LandingStart.tsx` | The start bar's eyebrow `font:` 11 → 12. It is uppercase with letter spacing (`:72-75`), so it may widen the bar on phones, which must wrap with no horizontal overflow. | #134; `landing-page/spec.md:127` |
| `landing/LandingTrust.tsx` | None known. | #158 |
| `landing/StepArrow.tsx` | None known (decorative arrow 26 → 28). | #134 |
| `reusable/CategoryChip.tsx` | Shared by the methodology page and the admin (`documentation/LayerLimitsSection.tsx`, `admin/CategoryPreview.tsx`, `admin/AdminLayersPageContent.tsx`). They shrink too. | #142 |
| `reusable/DropZone.tsx` | None known. | #147, #97 |
| `reusable/LoadingScreen.tsx` | `interface-style` "Feedback and waits share the v2 look" says it fits under the flow header without scrolling at 1366×768. 15 → 14 only shrinks. | #160 |
| `config/typeScale.test.ts` | Its names are `ux2-01`'s. Adapt the edit. | `ux2-01` |

## Risks / Trade-offs

- [Risk] jsdom has no layout, so the fit can't be tested. → Mitigation: the manual check of group 3,
  at 1366×768, 1920×1080 and 390×844.
