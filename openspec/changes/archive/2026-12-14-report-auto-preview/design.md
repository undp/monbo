## Context

- `ReportProvider` renders the preview only after `requestPreview` sets `requested`
  (`apps/web/src/context/ReportContext.tsx:536-583`, `:591-596`); `previewState` is `"idle"`
  until then (`:653-659`). `ReportProvider` lives inside the page (`ReportPageContent.tsx:44`),
  so leaving the page drops the preview and the images (`ReportContext.tsx:503-513`).
- The preview of a non-large report calls `render(selection, "complete", false)`
  (`:544-547`), whose images come from `keyed(imagesRef, s.imagesKey, () =>
  fetchLayerImages(...))` (`:342-344`): fetched once per `imagesKey`, shared with the downloads.
  A large report previews its first farm through `fetchFarmImages` (`:366-397`).
- `fetchLayerImages(country, maps, farms, results)` (`utils/layerImages.ts:153-212`) builds one
  payload per (farm, layer) with a result and runs them through `pLimit(20)`, resolving all at
  once (`:191-211`). It reports no progress.
- `useReportPreviewRequest` (`hooks/useReportPreviewRequest.ts:13-36`) gives `missing`
  ("noFarms" / "noLayers") and `request`, which sends `report_requested` and calls
  `requestPreview` (`:26-33`).
- `ReportActions` (`components/page/reportGeneration/ReportActions.tsx:24-118`) swaps the
  buttons: `primary={previewReady ? download : preview}`, `secondary={previewReady ? preview :
  download}` (`:101-102`); the preview button reads "Generar vista previa" while idle (`:69-72`).
- `ReportPreviewPanel` shows an empty state while idle (`ReportPreviewPanel.tsx:145-158`,
  `preview.emptyTitle` / `emptyDescription`, "Genera la vista previa…") and an indeterminate
  `CircularProgress` with "Generando la vista previa…" while loading (`:167-177`).
- `ReportContext.farmCount` is `selection?.farms.length ?? 0` (`:677`), so it is 0 whenever
  the context has nothing it could render (no run, no country, no results).

## Goals / Non-Goals

**Goals:**

- The preview starts on entry, once per visit, with visible progress.
- "Descargar reporte" is always the filled button at the right; "Actualizar vista previa" is the
  outlined one.

**Non-Goals:**

- Re-rendering automatically after a change of choice (the stale notice stays).
- Caching images across visits (the cache is per page mount, as today).
- The "Formato" dialog (next change, `report-download-format-steps`).
- A progress for the PDF assembly itself (react-pdf reports none) or for a large report's
  one-farm preview (one farm is fast).

## Decisions

### D1. The automatic request lives in a hook, not in the context

New `hooks/useAutoReportPreview.ts`, called once from `ReportPreviewPanel` (inside the
provider):

```ts
export const useAutoReportPreview = () => {
  const { farmCount } = useContext(ReportContext);
  const { missing, request } = useReportPreviewRequest();
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || missing || farmCount === 0) return;
    asked.current = true;
    request();
  }, [missing, farmCount, request]);
};
```

`asked` makes it once per mount (also under React's dev double effect); a new visit is a new
mount, so it asks again. With an empty choice it waits until the choice can render. Going
through `request` keeps one path for the event and the render.

Rejected: requesting from inside `ReportProvider` on mount. The context tests and the downloads
rely on the context rendering only on request (`ReportContext.test.tsx:162`), and the usage
event is sent by the hook, not the context.

### D2. Image progress

`fetchLayerImages` gains a fifth, optional parameter `onProgress?: (done: number, total:
number) => void`: it calls `onProgress?.(0, payloads.length)` before the requests and, in each
payload's `.then`, exactly `onProgress?.(++done, payloads.length);`.

`ReportContext`: `render` gains an optional `onImagesProgress` passed to `fetchLayerImages` only
when `keyed` creates the promise (a cached promise has nothing left to report). The preview
effect passes exactly
`(done, total) => setPreviewProgress({ key: selection.key, done, total })` when
`selection.isLarge` is false, and the context exposes
`previewProgress: { done: number; total: number } | null`, non-null only while the requested
preview is loading, its key is the requested one and `total > 0`.

`ReportPreviewPanel` while loading: with `previewProgress`, a determinate `LinearProgress`
(`value` = done / total × 100) and `preview.imagesProgress` ("Preparando los mapas: {{done}} de
{{total}}" / "Preparing the maps: {{done}} of {{total}}"); without it, today's spinner and
"Generando la vista previa…". Both in a `role="status"` box, as today.

### D3. The footer

`ReportActions` passes exactly `primary={download}` and `secondary={preview}`. The secondary
always reads `actions.updatePreview`; it is off with `missing`, while the current choice renders,
and when the preview is current (reason "La vista previa está al día.", as today). The download
keeps its rule: off only with `missing` or a running ZIP job. `actions.generatePreview` is
removed from both locales.

### D4. The empty state

Shown only when nothing can render (empty choice): `preview.emptyTitle` "Elige qué incluir" /
"Choose what to include", `preview.emptyDescription` "La vista previa se genera sola cuando
eliges al menos un polígono y una capa." / "The preview is generated on its own once you choose
at least one polygon and one layer."

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `context/ReportContext.tsx` | A progress callback of an older request updating the panel of a newer one; setting state after unmount. | `ReportContext.tsx:536-583` uses an `active` flag and keys; progress must check both. |
| `utils/layerImages.ts` | Progress must not change the payloads, the shared `pLimit` or the satellite rule. | `layerImages.ts:184-191`; spec `report-generation` "The satellite limit counts farms". |
| `hooks/useAutoReportPreview.ts` (new) | Double request in React's dev double effect; a request with no renderable selection still sends an event. | `useReportPreviewRequest.ts:26-33` sends before `requestPreview`, which returns early without a selection (`ReportContext.tsx:591-592`): guard with `farmCount`. |
| `components/page/reportGeneration/ReportActions.tsx` | The footer's reason is linked with `aria-describedby` to any disabled button: it must describe the right one. | `StepFooter.tsx:88`. Origin #149 (on-demand preview), #208 (design review). |
| `components/page/reportGeneration/ReportPreviewPanel.tsx` | Text sizes must stay among the six of `config/typeScale.ts`. | CLAUDE.md "Text uses only the six sizes"; `config/typeScale.test.ts`. |
| `locales/{es,en}/reportGeneration.json` | Parity; another branch edits the same file (finca → parcela): keep edits to the keys named here. | `locales/locales.test.ts:49-50`. |
| `ReportPageContent.test.tsx`, `ReportContext.test.tsx` | Their "renders only when asked" cases encode the old rule and must be rewritten, not deleted. | `ReportPageContent.test.tsx:248-325`; `ReportContext.test.tsx:162`. |
| Cost | Every visit fetches the choice's images (Google satellite tiles for up to the satellite limit) and pre-renders the complete report. | `docs/onboarding.md` §2.2 step 7; `ReportContext.tsx:562-568`. Accepted by the user's decision R1. |

## Data shape / API contract / cross-stack wiring

- Data shape: `previewProgress` in the report context (browser only).
- API contract: N/A — same `generate-image` requests, made on entry.
- Cross-stack wiring: `report_requested` keeps its contract (`apps/api/app/modules/usage/models.py:19`); only when it is sent changes.

## Signal tracing

The `report_requested` usage event changes its trigger:

- **Emitter:** the web, `useReportPreviewRequest.request` called by `useAutoReportPreview` on
  entry, or by "Actualizar vista previa" (footer or stale notice).
- **Consumer:** the API's usage aggregate counts it as `reports.requested` and as the session's
  `REQUESTED_REPORT` step (`apps/api/app/modules/usage/aggregate.py:50-53`).
- **State change:** the admin's "Reportes pedidos" counter and the "Pidieron un reporte" funnel
  step (`apps/web/src/locales/es/admin.json:589`, `:602`) now count sessions that reached the
  report page with a renderable choice.
- **External record:** the admin usage dashboard (`GET /admin/usage`).

## Risks / Trade-offs

- [The "Reportes pedidos" metric changes meaning from "pressed Generate" to "reached the report
  page"] → Stated in the spec; flagged for Gate 1.
- [More image requests and CPU per visit] → Accepted (R1); the large report previews one farm.

## Open point for Gate 1

- **Usage event on the automatic preview.** Default chosen: send `report_requested` on entry
  (keeps the funnel's step populated). Alternative: send it only on "Actualizar vista previa"
  (then the step almost disappears). Confirm at Gate 1.

## Assumptions (minor details decided by default)

- Once per visit; no automatic re-render after a change.
- The progress counts the map images (the long part); the PDF assembly keeps the spinner.
- The stale notice keeps its own "Actualizar vista previa" button.
