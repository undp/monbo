## Context

- The help pages `apps/web/src/content/documentation/{es,en}/upload.md` were last changed in #225; no unit of undp/monbo#236 touched them. Line 12 lists fixed data for a geo file, line 16 says the "How to do it" panel shows a template and an example, and the details block (lines 30-36) lists five required and fixed optional attributes.
- `apps/web/src/utils/documentation.test.ts:134-143` caps the Spanish page at 1,400 visible words (every details block closed); the cap is in the spec (`methodology-documentation/spec.md:248`). Measured on 2026-12-10 on `feat/upload-fields` (`339326c3`): **1,399 words**, 240 of them in `upload`. Any visible addition must be paid for in the same section.
- What the code does, which the help must describe:
  - templates and examples are generated per country (`apps/web/src/utils/uploadTemplate.ts`), with the «OBLIGATORIO» / "MANDATORY" row (`locales/{es,en}/common.json:336`);
  - when the country's fields fail, the download asks to reload (`locales/es/common.json:334`, `uploadTemplate.unavailable`);
  - geo files: region and association are required only when the country says so, and a turned-off one is not read (`apps/web/src/utils/geoAttributes.ts:219-229`); documents are read from `documentName1..3`/`DOC1_NOM..DOC3_NOM` and `documentUrl1..3`/`DOC1_URL..DOC3_URL` (`:123-128`); a country's own field is read by its key, its Spanish or English name, and in a Shapefile by its key in capitals (`:238-247`);
  - a text number with one separator and exactly three digits after it is rejected in the Excel and in geo files (`locales/es/common.json:91`, `:117`).
- `CLAUDE.md:28` says the server writes only the layers and usage events; the admin also writes `<CC>/categories.json` and `<CC>/fields.json` (`apps/api/app/modules/layers/store.py`, `update_fields`). `CLAUDE.md:114` already says the templates are generated in the browser (CAMPOS-4), but not the examples. `CLAUDE.md:111-112` names `GET /config` but not `GET /fields`.

## Goals / Non-Goals

**Goals:** the help says the required data depend on the country without breaking the word cap, and its details explain the rest; `CLAUDE.md` matches the code.

**Non-Goals:** `docs/` (the `documenter` stage), i18n keys, behaviour.

## Decisions

1. **Visible text, net zero words in Spanish.**
   - Line 12 (es): "tus fincas están en un GeoJSON, KML/KMZ o Shapefile con sus datos." (en: "your farms are in a GeoJSON, KML/KMZ or Shapefile with their data."). Drops the fixed list, which is no longer true for every country (−6 words).
   - Line 16 (es): "Al elegir un método, el panel «Cómo hacerlo» muestra sus pasos, su plantilla y un ejemplo. Los datos obligatorios dependen del país." (en: "In the upload you choose a method, and the "How to do it" panel shows its steps, its template and an example. The required data depend on the country.") (+6 words).
   - The Spanish total stays at 1,399. Alternative rejected: raising the 1,400 cap, which is a spec rule of its own.

2. **"More detail" gains a paragraph `**Datos por país.**` / `**Data by country.**`**, first in the block, saying: the template and examples of each method are made for the country chosen at the start (its columns, which are «OBLIGATORIO», and the fields the country added); a country can require region, association or documents, or turn them off, and a turned-off one is not read; the downloads wait for the country's fields and ask to reload the page if they fail; a number written as text such as "1.200" or "1,200" is rejected because it can mean a thousand or a decimal: write it without a thousands separator (1200). Details are not counted by the cap.

3. **Attribute lists in the details:**
   - "Obligatorios" ends with "…, y los que tu país marque como obligatorios." (en: "…, and those your country marks as required.").
   - "Opcionales" adds documents (`documentName1` a `documentName3` · `DOC1_NOM` a `DOC3_NOM`, `documentUrl1` a `documentUrl3` · `DOC1_URL` a `DOC3_URL`) and says that region, association and documents are read only if the country has them on.
   - A new sentence: a field your country added is read by its key or its name (in a Shapefile, the key in capitals), and the "Archivo geográfico" panel lists the names your country accepts.

4. **Test** in `apps/web/src/utils/documentation.test.ts`, inside `describe("documentation content")`: the upload section, in each language, says outside its details that the required data depend on the country (`/dependen del país/` in es, `/depend on the country/` in en), and its details contain «OBLIGATORIO» / "MANDATORY" and "1.200". The visible check reads the text with every details block removed, reusing the same tree walk as `countVisibleWords` (extract a `visibleText` helper used by both, so the count logic doesn't change).

5. **`CLAUDE.md`** (no spec; `agent-guidance` already requires every statement to match the repository):
   - line 28: "The server writes only each country's layers, layer categories and upload fields (`index.json`, `categories.json`, `fields.json`, through the admin) and anonymous usage events"; the rest of the bullet unchanged;
   - after line 112: "A country's upload fields come from `GET /fields?country=` into `DataContext` (`hooks/useUploadFields.ts`): the template, the readers, the manual form, the farm details, the report and the exports read them. The default lives only in the API (`DEFAULT_FIELDS`, `modules/layers/fields.py`); `src/test/fixtures/defaultUploadFields.json` is its generated copy.";
   - line 114: add that the Excel and GeoJSON upload examples are generated the same way, with the defaults as fixtures in `src/test/fixtures/upload-examples/`, and only the KML and Shapefile examples stay static in `public/files/examples/`;
   - after line 143: "An upload field's key and type never change, and a field is never deleted, only turned off. A fixed header or GeoJSON export property is reserved in `modules/admin/fields.py` (`READER_HEADER_NAMES`, `GEO_ATTRIBUTE_NAMES`, `GEOJSON_EXPORT_PROPERTIES`), mirrored by `readerHeaderNames.json` and `geoReservedNames.json` in `src/test/fixtures/`.";
   - line 160: "URLs in documents and in `link` fields, and `attributes` (at most 10 keys)".

## Hazards (Step 2b)

- `apps/web/src/content/documentation/es/upload.md`: the 1,400-word cap (`documentation.test.ts:134-143`) is at 1,399; the "holes" test forbids "con o sin" in `upload` (`:155-166`); the details blocks must keep the same labels in both languages (`:253-268`).
- `apps/web/src/content/documentation/en/upload.md`: same label parity; no word cap.
- `apps/web/src/utils/documentation.test.ts`: extracting `visibleText` must keep the word count identical (1,399 before the content change).
- `CLAUDE.md`: `agent-guidance` "Every statement matches the current repository"; no test reads it.
- `openspec/specs/methodology-documentation/spec.md`: written only through the archive.

## Data shape / API contract / cross-stack wiring

N/A — documentation and a test only.

## Signal tracing

N/A — no signal.

## Risks / Trade-offs

- [The visible sentence is short] → the details carry the explanation; the summary block is not touched, so the section keeps one summary right below its heading (`documentation.test.ts:240-251`).
