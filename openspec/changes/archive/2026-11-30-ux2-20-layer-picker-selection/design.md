## Context

At HEAD 55532e5 (earlier changes of the batch may have moved lines; find each spot by its symbol):

- `territorialAnalysis/LayerCategoryPicker.tsx:15-24` props, with
  `onChange: (layer: MapData, checked: boolean) => void`; `:26-48` the `Tag` (uppercase, letter
  spacing, ellipsis); `:126-139` the category card's "N de M capas"; `:167-183` a layer card:
  `borderColor: checked ? tints.color : FLOW_COLORS.line`, `backgroundColor: checked ?
  tints.faintBackground : FLOW_COLORS.white`, `"&:hover": { borderColor: tints.color }`;
  `:185-193` the checkbox, `"&.Mui-checked": { color: tints.color }`; `:223-235` the period and
  resolution tags (`layer.resolution`, free text from the API).
- `territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx:235-251` `onMapSelectionChange`
  updates the draft from `prev` for one layer; `:113-120` `updateDraft` computes the next draft
  from the render's `draft` (a second call in the same event would start from the same draft).
- `reportGeneration/ReportLayerPicker.tsx:26-36` its `onChange` for one layer, with a functional
  `setReportGenerationParams`.
- `uploadData/MethodButton.tsx:43-45`: the method cards' selection: `FLOW_COLORS.blue` border,
  `blue25` background.
- `utils/layerLabel.ts:6-15` `layerLabel`.
- `locales/es/territorialAnalysis.json:77-80` `layerPicker.tickedOfTotal`.

## Goals / Non-Goals

**Goals:** selection looks like selection everywhere in the flow; a category's layers in one
click; a badge that fits.

**Non-Goals:** the metadata text; cross-category select all; the upload cards.

## Decisions

### 1. Blue selection, neutral otherwise

A layer card: `borderColor: checked ? FLOW_COLORS.blue : FLOW_COLORS.line`,
`backgroundColor: checked ? FLOW_COLORS.blue25 : FLOW_COLORS.white`,
`"&:hover": { borderColor: checked ? FLOW_COLORS.blue : FLOW_COLORS.blueLine }`, and the checkbox
`"&.Mui-checked": { color: FLOW_COLORS.blue }`. The category keeps its colour on its icon tile and
name only (it identifies the category, not the choice). Rejected: keeping the category colour on
the checkbox (the audit's point is that red means error).

### 2. One change for many layers

`onChange` becomes `(layers: MapData[], checked: boolean) => void`; a single checkbox calls it
with `[layer]`. Both consumers apply the whole list in one update:

- the layers page: `updateDraft((prev) => { const ids = new Set(layers.map(({ id }) => id));
  const others = prev.selectedMapIds.filter((id) => !ids.has(id)); return { ...prev,
  selectedMapIds: checked ? [...others, ...layers.map(({ id }) => id)] : others }; })`;
- the report: the same set logic inside its functional `setReportGenerationParams`.

Rejected: calling the one-layer `onChange` once per layer (the page's `updateDraft` reads the
render's draft, so all but the last call would be lost).

### 3. "Seleccionar todas" per category

The category card's header row gets a text button after "N de M capas": "Seleccionar todas" when
not every layer is ticked, "Quitar todas" when all are; it calls
`onChange(layers, ticked < layers.length)`. Its accessible name carries the category
(`territorialAnalysis:layerPicker.selectAllIn` "Seleccionar todas las capas de {{category}}",
`clearAllIn` "Quitar todas las capas de {{category}}"), its visible text is `selectAll` /
`clearAll`, and its target is at least 24 px high.

### 4. A short resolution, full text on demand

`utils/layerLabel.ts` adds:

```ts
const RESOLUTION = /(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(km|kil[oó]metros?|kilometers?|m|metros?|meters?)\b/i;
const MAX_TAG = 24;
/** "30 x 30 metros (correspondiente a…)" → "30 × 30 m"; other text cut at 24 characters. */
export const shortResolution = (text: string): string => {
  const match = RESOLUTION.exec(text);
  if (match) return `${match[1]} × ${match[2]} ${/^k/i.test(match[3]) ? "km" : "m"}`;
  return text.length > MAX_TAG ? `${text.slice(0, MAX_TAG - 1).trimEnd()}…` : text;
};
```

The `Tag` drops `textTransform: "uppercase"` and the letter spacing. The resolution tag shows
`shortResolution(layer.resolution)` inside an MUI `Tooltip` with the full text when the two
differ. Rejected: changing the admin's field to structured numbers (out of scope; the text is
the admin's).

## Data shape

N/A: `selectedMapIds` and `reportGenerationParams.selectedMaps` keep their shapes.

## API contract

N/A: web only; `BaseMapData.resolution` stays a string.

## Cross-stack wiring

N/A.

## Signal tracing

N/A: no signal.

## Failure modes

- A resolution that doesn't match the pattern ("Variable"): shown as is, or cut with "…" and a
  tooltip.
- A category whose layers are all hidden since the analysis: the button acts on the listed layers
  only, as the checkboxes do.

## Risks / Trade-offs

- [The report's picker changes look too] → it shares the component on purpose (`ReportLayerPicker.tsx:48`).

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `territorialAnalysis/LayerCategoryPicker.tsx` | shared by the layers page and the report sidebar (`columns={1}`) | `ReportLayerPicker.tsx:48`; `7d73b07` |
| `territorialAnalysis/LayerCategoryPicker.test.tsx` (new) | hover rules are only in the stylesheet in jsdom; read them as `MapView.test.tsx:197-213` reads media rules | `MapView.test.tsx:197-213` |
| `territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx` | `updateDraft` reads the render's draft: a multi-layer change must be one update | `TerritorialAnalysisLayersPageContent.tsx:113-120` |
| `territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx` | pins the one-layer draft (`:106-123`); ux2-03 edits its footer cases | `:106-123` |
| `reportGeneration/ReportLayerPicker.tsx` | keeps the analysis's order when rebuilding `selectedMaps` | `ReportLayerPicker.tsx:33-34` |
| `utils/layerLabel.ts`, `utils/layerLabel.test.ts` | `layerLabel` is used in exports and the report; the new helper must not change it | `layerLabel.ts:6-15` |
| `locales/{es,en}/territorialAnalysis.json` | parity | `src/locales/locales.test.ts` |
