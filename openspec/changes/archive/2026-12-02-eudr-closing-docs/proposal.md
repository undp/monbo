## Why

EUDR-13 (#205) closes the EUDR report orchestration (#192). The units left loose ends in
the documentation and the specs that they handed to this one, and the documentation never
says what the report proves for the EUDR and what it does not (decision D1 of #192). A
reader of `/documentation` still learns that a farm with an invalid geometry ends up "sin
resultado (N/D)", when since EUDR-8 it is left out of the analysis and listed with its
reason. `CHANGELOG.md` has no entry for any EUDR unit.

## What Changes

- `/documentation`, scope and limits section (es/en): a summary line and a "Más detalle"
  block on what the report gives as EUDR evidence and what it does not, citing
  Regulation (EU) 2023/1115 by article.
- `/documentation`, validation and calculation sections (es/en): an invalid geometry is
  left out of the analysis and listed with its reason, not "N/D"; the remaining
  "[Validación](#validation)" links use the section's full name, like the rest of the page;
  "TRACES" is explained where it first appears, if the word limit allows it.
- Spec fixes the units deferred here, as deltas: `category-report` lists the coverage
  period among a layer's scope attributes (EUDR-2/5); `manual-farm-entry` renames the
  scenario "Learning to add a hole and a part" (EUDR-14); `methodology-documentation`
  stops calling an invalid polygon "no data" and adds the EUDR evidence requirement.
- The Purpose of `openspec/specs/manual-farm-entry/spec.md` stops saying the polygon is
  drawn "with holes" (a hand edit: deltas cannot change a Purpose).
- `CHANGELOG.md`: one `[Unreleased]` entry for the whole EUDR report feature (EUDR-1 to
  EUDR-14), with no version bump; the release is separate.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `methodology-documentation`: the EUDR evidence block in scope and limits; an invalid
  polygon is excluded, not "no data".
- `category-report`: the scope page's attribute list names the coverage period.
- `manual-farm-entry`: the how-to-draw scenario title no longer mentions holes.

## Impact

`apps/web/src/content/documentation/{es,en}/{limits,validation,calculation,upload}.md`,
`apps/web/src/utils/documentation.test.ts`, three spec deltas, the Purpose line of
`openspec/specs/manual-farm-entry/spec.md`, and `CHANGELOG.md`. No API, contract or
translation-key change. `docs/` is written by the documenter stage over the closed batch,
not here.
