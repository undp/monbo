## Why

Three small accessibility and wording findings of the design review:

- **A2.** The upload methods say "Elige un método. Puedes usar varios."
  (`locales/es/common.json:276`), but choosing one unselects the other: it reads as a
  contradiction. The methods are toggle buttons (`aria-pressed`, `MethodButton.tsx:29-31`) in a
  `role="group"` (`FarmsUploadStep.tsx:310-313`), while they behave as a single choice.
- **H5.** "Cómo funciona ↗" and "Ver capas por país ↗" open `/documentation` in the same tab
  (`LandingHero.tsx:174-189`, `StepCard.tsx:176-179`); the ↗ promises another tab or site. Only "Ver
  ejemplo de reporte" opens a new tab (`StepCard.tsx:186-197`).
- **M3.** In the methodology's scope-and-limits section, each layer's title is read with its
  category glued to it ("Global Forest WatchDeforestación"): the category chip sits next to the
  name inside the accordion's summary (`LayerLimitsSection.tsx:64-80`), which MUI wraps in an
  `h3` heading.

## What Changes

- The methods line reads "Elige cómo cargarlos. Después puedes sumar otro método." / "Choose how to
  upload them. You can add another method afterwards."
- The methods become a WAI-ARIA radio group: `role="radiogroup"` with one `role="radio"` per method,
  `aria-checked`, a roving tab stop (only the selected method is in the tab order), and the arrow
  keys move to the next or previous method and select it, wrapping around.
- Internal links on the start page end in "→"; "↗" stays only on the link that opens a new tab.
- Each layer's title in the scope-and-limits section carries a hidden ", " before its category, so
  it is read "Global Forest Watch, Deforestación".

## Non-goals

- Changing how the methods look or what each one does.
- Links outside the start page (the stage pages' `target="_blank"` links already use their icon
  correctly).
- Moving the category chip out of the accordion's heading.
- `docs/`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: the methods are a radio group with a roving tab stop, and their line says one is
  chosen and another can be added later.
- `landing-page`: the arrows of the start page's links.
- `methodology-documentation`: a layer's title reads apart from its category.

## Impact

- Web: `src/components/page/uploadData/{MethodButton,FarmsUploadStep}.tsx`,
  `src/components/page/landing/{StepCard,LandingHero}.tsx`,
  `src/components/page/documentation/LayerLimitsSection.tsx`, `locales/{es,en}/common.json`, and
  tests.
- No API or contract change.
