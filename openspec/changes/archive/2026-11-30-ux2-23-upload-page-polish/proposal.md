## Why

The audit found four small frictions on the upload pages. The farm's ID in the upload table is
blue and bold, so it looks like a link that does nothing (MB-18). The drawing map opens on the
whole country and the user zooms in by hand, though other farms are already listed (MB-20; the
coordinate search already exists in the modal, so no new search box). The "Dibujar en el mapa"
area puts its text and a 116×28 px fake button over a veiled photo (MB-23). And stage 2's upload
page, entered without polygons, repeats stage 1's subtitle (MB-34).

## What Changes

- The upload table's ID is plain text in the ink colour; the results tables keep theirs (MB-18).
- The drawing map opens framed on the farms already listed (or on the farm being edited, as
  today, or on the country when the list is empty), and draws the listed farms as outlines that
  can't be edited or clicked (MB-20).
- The drawing area has a plain light background and a standard-size button look (MB-23).
- Stage 2's upload page without loaded polygons reads "Sube polígonos ya validados para
  cruzarlos con capas." (MB-34).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `manual-farm-entry`: a requirement for the map's opening view and the reference outlines.
- `farm-upload`: a requirement for the upload table's ID look.
- `territorial-analysis`: a requirement for stage 2's upload subtitle without polygons.

## Impact

- Web only: `components/page/uploadData/` (`FarmRowsTable.tsx`, `FarmsUploadStep.tsx`,
  `DrawArea.tsx`, `manualFarm/ManualFarmModal.tsx`, `manualFarm/DrawingMap.tsx`),
  `utils/drawing.ts`, `territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx`, tests and
  `locales/{es,en}/territorialAnalysis.json`.

## Non-goals

- A place search (Google Places) or a new coordinate box: the modal's coordinate input ("Ir")
  stays the way to jump to a point (settled with the user).
- Opening a farm's detail from its ID.
- Drawing WKT rows as references (the web has no WKT parser; they are skipped).
