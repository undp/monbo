## Why

The audit found the layer picker inconsistent with the rest of the flow and slow to use: a ticked
layer is outlined and tinted in its category's colour (red for deforestation), so selecting reads
like an error, and hovering an unticked card brings the colour back (MB-02); Colombia's three
deforestation layers must be ticked one by one (MB-35); and the resolution badge prints the free
text in uppercase and cuts it ("30 X 30 METROS (CORRESPONDIENTE…", MB-36).

## What Changes

- A ticked layer card is outlined in the flow's blue with the checkbox's check, like the upload
  method cards; an unticked card is neutral, also on hover (MB-02).
- Each category card offers "Seleccionar todas" / "Quitar todas" for its layers (MB-35), on the
  layers page and on the report's layer picker, which share the component.
- The resolution badge shows a short form ("30 × 30 m") in sentence case, with the full text in a
  tooltip when it was shortened (MB-36). The period badge loses the uppercase too.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: "Layers are chosen by category" (selection colour, select all, short
  resolution).

## Impact

- Web only: `components/page/territorialAnalysis/LayerCategoryPicker.tsx` (its `onChange` takes a
  list of layers), `TerritorialAnalysisLayersPageContent.tsx`, `reportGeneration/ReportLayerPicker.tsx`,
  `utils/layerLabel.ts` (a short-resolution helper), tests and `locales/{es,en}/territorialAnalysis.json`.

## Non-goals

- Changing the resolution text in the layer metadata (it stays free text from the admin).
- A "select all" across categories.
- The upload method cards (MB-15): `ux2-21-remove-styles-and-home`.
