## Context

The Spanish example names live in four places:

- The generator's `NAMES["es"]` (`apps/web/scripts/generate-upload-examples.py:73-83`):
  file names, the Shapefile layer names (`fincas_poligonos`, `fincas_puntos`) and the KML
  document name ("Fincas de ejemplo (unidas por ID al Excel)", written at `:451`). The
  generator writes files but never deletes old ones (`main`, `:460-472`).
- The web's `FILES.es` for the static examples (`src/config/uploadExamples.ts:16-20`) and
  `EXAMPLE_NAMES` for the generated ones (`:40-54`), joined with the country by
  `exampleFileName` (`:62-67`).
- The fixtures' names for tests: `EXAMPLE_FIXTURES.es` (`src/test/files.ts:19-24`).
- The API's copy: `FILES["es"]` (`apps/api/tests/modules/farms/test_upload_examples.py:36-43`).

Tests that assert a Spanish example name: `uploadExamples.test.ts:90`,
`countryFiles.test.ts:172, 325`, `FarmsUploadStep.test.tsx:188, 205, 249, 259`,
`CountryFileDownloadButton.test.tsx:65`, `useCountryFileDownload.test.tsx:60`.
`publicFiles.test.ts:11-17` only checks that no `.xlsx`/`.geojson` is served.

## Goals / Non-Goals

**Goals:** every Spanish example the user downloads, and what's inside it, says
"parcelas" instead of "fincas".

**Non-Goals:**

- English names, `ejemplo-datos-produccion-por-id`, and the template names
  (`m1-upload-file-template-*`).
- Test inputs that merely use "fincas.xlsx" or "fincas.geojson" as a user's file name:
  they stand for any file a user uploads and stay.
- A redirect from the old static URLs (decision 2).

## Decisions

### 1. Rename with `git mv`, edit the two static files by hand, don't regenerate

The coder `git mv`s the four Spanish files (two fixtures, two static) and edits
`NAMES["es"]` so a future run writes the new names. It does **not** run the generator: on
`dev` it still places the coordinates at columns G to I (`:60-62`) while the template has
them at H to J, so a run rewrites unrelated `en/` and geo-template fixtures (found as a
`PLAN CONFLICT` in `upload-header-coordenadas-parcela`). Instead, the KML's document name
is one line of text, and the Shapefile zip is rewritten with its members renamed, the way
`write_zip` writes (`:176-183`), so the bytes match what a fixed generator would produce.
Git records renames, not delete + add.

### 2. No redirect from the old static URLs

`public/` is served statically by Next; a redirect would need `next.config` rewrites for
two files that only the app links, and the app now links the new names. **Rejected:** keep
copies under the old names (two binaries to keep in sync forever).

### 3. One change for all the names

It touches about 17 paths, above the 15-file guideline, but 4 of them are renames, and every
edit is the same mechanical string replacement. Splitting static and generated names would
leave the cards mixing "fincas" and "parcelas" between two commits of one PR for no
review benefit.

## Data shape / API contract / cross-stack wiring

- Data shape: N/A, file names only.
- API contract: N/A, no route changes; the API's tests read the web's files by name.
- Cross-stack wiring: `test_upload_examples.py` names the web's files; both lists change
  together.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `scripts/generate-upload-examples.py` | Leaves the old files in place if run without the renames | `main`, `:460-472`, writes only |
| `src/config/uploadExamples.ts` | A wrong static name gives a 404 download on card 2 or 3 | `:16-20`; per-country names added in #263 |
| `src/test/files.ts` | Fixture names out of sync break every test that reads an example | `:19-24` |
| `public/files/examples/es/*` | Stale old file left served | generator never deletes |
| `public/files/examples/README.md` | Table lists the old names | `README.md` table |
| `apps/api/tests/modules/farms/test_upload_examples.py` | Fails, not skips, on a missing file | `:23-24` comment, `:36-43` |
| Sample report PDF | None: it doesn't name the examples | `public/files/examples/README.md` |

## Risks / Trade-offs

- [Someone bookmarked an old static URL] → it 404s; the PR says so in its risks.

## Signal tracing

N/A: no signal is introduced.
