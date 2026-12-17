## Why

In the admin's layers list, every published layer shows «Ocúltala para poder eliminarla.» as a line of text under its pencil and trash. With the usual list (every layer published) that line repeats on every row and makes the table look like an error list. The reason belongs on the trash it explains: the admin sees it when pointing at the off trash, named with the layer it is about.

## What Changes

- A published layer's trash in the layers list keeps being off, but its tooltip now says the reason with the layer's alias («Oculta GFW 2020-2023 para poder eliminarla.» / «Hide GFW 2020-2023 to be able to delete it.») instead of «Eliminar GFW 2020-2023».
- The row no longer shows that reason as visible text.
- The trash keeps its accessible name («Eliminar GFW 2020-2023») and gets the reason as its accessible description, so a screen reader still announces why it is off (a disabled button takes no keyboard focus, so the tooltip alone would not reach keyboard users).
- The shared admin icon buttons (`AdminIconButtons.tsx`) gain an optional off-reason that does the above; categories and fields don't pass it and keep their visible reasons.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `admin-deletion`: «Delete and edit actions in the admin» — the rule that an off-limits delete keeps its reason as visible text gets an exception for a published layer's trash, whose reason goes in its tooltip and accessible description.
- `layer-administration`: «Delete a layer from the layers list» — the published layer's reason moves from the row's visible text to the trash's tooltip and accessible description.

## Impact

- Web only: `apps/web/src/components/page/admin/AdminIconButtons.tsx`, `AdminLayersPageContent.tsx`, the `admin:layers:delete:publishedReason` key in `locales/es/admin.json` and `locales/en/admin.json`, and their tests.
- No API, contract, `openspec.json` or `schema.d.ts` change.

## Non-goals

- Categories (`CategoryCard.tsx`) and fields (`FieldRow.tsx`) keep showing their delete and edit reasons as visible text (the user chose layers only).
- The off pencil, the publish switch and the «not public» note under a blocked layer don't change.
- No change to when the trash is off.
