# Example files

The upload page offers the KML and the Shapefile as examples, and the start page links
the sample report. The farms are five coffee plots in Costa Rica.

| File (`es/` · `en/`) | What it is |
|---|---|
| `ejemplo-parcelas-con-datos-shapefile.zip` · `example-farms-with-data-shapefile.zip` | Geographic file with the production data, as a Shapefile |
| `ejemplo-parcelas-por-id.kml` · `example-farms-by-id.kml` | Geometries only, joined by ID |
| `ejemplo-reporte.pdf` · `example-report.pdf` | Sample report, opened from "Ver ejemplo de reporte" on the start page |

The Excel examples and the GeoJSON example are generated in the browser from the
selected country's fields, so they are not served from here. Their versions with the
default fields are test fixtures in `src/test/fixtures/upload-examples/{es,en}/`.

## Regenerating the sample report

The report is built by the app itself, so regenerate it whenever the report changes
(its cover, sections or layers).

It must be generated **without the satellite background**: the farm maps then use the
solid background, with no Google Maps imagery, whose terms restrict storing it and
serving it from a public repository as a static file. Start the API without the Maps key
and the web with a satellite limit below the number of farms (5), so that the report
asks for none (rasters pulled with `git lfs pull`).

Each farm sheet links its GeoJSON through the API's `/download-geojson`, so point that
link at a public API, never at the local one: a reader of the sample has no
`localhost`. `NEXT_PUBLIC_DOWNLOAD_GEOJSON_URL` overrides only that link; the rest of
the web keeps using the local API.

That public API is production's. Its URL is not in the code: it is the GitHub
repository variable `SAMPLE_REPORTS_API_URL` (Settings → Secrets and variables →
Actions → Variables). Production's `/download-geojson` only returns the JSON it is
given, so it serves the links whatever version production runs.
`src/components/page/landing/sampleReports.test.ts` checks every sample's GeoJSON links
against that variable, which CI passes to the web tests. If production's API URL
changes, update the variable and regenerate both samples with it: CI stays red until
the samples match it.

```bash
# from apps/api
GCP_MAPS_PLATFORM_API_KEY= GCP_MAPS_PLATFORM_SIGNATURE_SECRET= uv run fastapi dev app/main.py
# from apps/web, in another terminal (the public API: production's)
export SAMPLE_REPORTS_API_URL="$(gh variable get SAMPLE_REPORTS_API_URL -R undp/monbo)"
NEXT_PUBLIC_MAX_REQUESTS_FOR_SATELLITE_BACKGROUND_AT_DEFORESTATION_IMAGE_GENERATION=1 \
NEXT_PUBLIC_DOWNLOAD_GEOJSON_URL="${SAMPLE_REPORTS_API_URL:?}/download-geojson" \
pnpm dev
```

The API needs the Git-tracked layers (`app/maps`, with its rasters pulled). In a worktree
or a fresh checkout whose `.env` was copied from another one, `MAPS_ROOT` may point at a
local layers folder that isn't there: start the API with `MAPS_ROOT=app/maps` in front
of the command above.

Then, for each language:

1. Open the start page in that language (`/` or `/en`), choose **Costa Rica** and press
   the step 1 card: it opens stage 1's upload (`/polygons-validation/upload-data`)
   directly, with no need to press "Empezar en Costa Rica".
2. With Costa Rica selected and its default fields, download "Ver ejemplo" (or "See
   example") from the Excel method, upload it in that method and press "Validar
   polígonos".
3. Press "Analizar N polígonos" in the step footer to go to stage 2's layers, tick every
   layer (GFW, TMF and MOCUPP) and press "Analizar".
4. Press "Ir al reporte" in the step footer. The report page starts with every polygon
   and every layer selected: keep them.
5. Wait for the preview to render, press "Descargar reporte", keep "PDF" and "Un PDF con
   todo", and press "Descargar".
6. Save the file as `es/ejemplo-reporte.pdf` (or `en/example-report.pdf`).
7. Check that page 2 is the summary, that no farm map has a satellite photo behind it
   (they show a plain dark green background) and that no page mentions Google Maps: the
   satellite caption is printed only when the maps have the satellite background.
8. From `apps/web`, check the links against the variable (without it, that check is
   skipped):

   ```bash
   SAMPLE_REPORTS_API_URL="$(gh variable get SAMPLE_REPORTS_API_URL -R undp/monbo)" \
   pnpm exec vitest run src/components/page/landing/sampleReports.test.ts
   ```

   Then open "Descargar GeoJSON" / "Download GeoJSON" on a farm sheet: it downloads that
   farm's GeoJSON from production's API.
