# Monbo — Onboarding Guide

> Context document for developers joining the project.
> It covers three things — **(1) what Monbo is**, **(2) how it works**, and **(3) how the code is structured** — and ends with a **step-by-step guide to run it locally**.
>
> **Maintenance:** this document describes how the code behaves. When you change that behavior, update the relevant section in the same change so the guide stays accurate.

---

## 1. Initial context

**Monbo** is an application for **analyzing deforestation** and **generating due-diligence reports** that let organizations and producers demonstrate compliance with the **EUDR** (*European Union Deforestation Regulation*).

- **The problem it solves:** the EUDR requires anyone exporting certain agricultural commodities (coffee, cocoa, etc.) to the EU to prove that their production **does not come from land deforested after December 2020** (the *baseline* year). Gathering that evidence by hand — receiving farm coordinates, validating them, cross-referencing them against satellite imagery, and assembling a report — is slow and error-prone. Monbo automates that process.
- **Who it's for:** producers, cooperatives, exporters, and other stakeholders in sustainable supply chains.
- **Technical domain:** geospatial (farm polygons + satellite rasters of forest loss) + regulatory compliance.
- **Who maintains it:** the repository belongs to the **UNDP** (United Nations Development Programme) GitHub organization → `github.com/undp/monbo`. It is a digital public good developed in an international-cooperation context.

The application is organized into **3 product modules**, which are also the 3 main screens:

| Module | Name | What it does |
|---|---|---|
| **1** | Polygon and point validation | The user uploads their farm geometries (Excel / GeoJSON / WKT). Monbo validates that the geometries are correct and detects overlaps and duplicates. |
| **2** | Deforestation analysis | Cross-references each farm against satellite layers and computes **what percentage of the farm's area lost forest** after the baseline year. |
| **3** | Report generation | Produces a **due-diligence PDF** (plus a GeoJSON export) with the coordinates, analyzed periods, and evidence for the operator's EUDR due diligence (what it proves and what it doesn't: §2.4). |

---

## 2. How it works

### 2.1 Overall architecture

Monbo is a **monorepo with two independent applications** plus an offline data script:

```
User ─▶ monbo-front (Next.js)  ──HTTP fetch──▶  monbo-api (FastAPI)  ──reads──▶  layers in MAPS_ROOT
                                                                     ──appends─▶  usage events in USAGE_DIR
Admin ─▶ monbo-front /admin    ──HTTP fetch──▶  monbo-api /admin     ──writes─▶  (Git copy locally,
                                                                                 Azure Files share in Azure)
                                                       ▲
                                                       │ (binary rasters prepared offline, not at runtime)
                                           tools/update-gfw-tmf (Google Earth Engine)
```

Key points for building the right mental model:

- **There is no database and no user accounts.** Analyses are **stateless**: each one runs on demand and **nothing about the user's farms is persisted on the server**. The server-side state is each country's configuration (its deforestation layers, its layer categories in `<CC>/categories.json` and its upload fields in `<CC>/fields.json`), which that country's **admin** edits (one passkey per country; see §4.8 and `docs/maps.md`), and the anonymous **usage events**: one JSON line per upload, validation and analysis (recorded by the API) and per report requested or downloaded (sent by the browser to the public `POST /events`), appended under `USAGE_DIR` (in Azure, `usage/` on the layers share). An event carries an anonymous per-tab session ID, the country and counts, never farm data; without `USAGE_DIR`, events only go to stdout.
- **The "session state" lives only in the browser**, in a single React Context (`DataContext`) that wraps the whole app. Important consequence: **if the user refreshes the page, the entire flow is lost** (farms, validations, and results disappear and you are redirected home). Changing the language does keep it: the language is the root layout's `[locale]` segment, so switching it remounts `DataProvider`, and the flow is kept in a module-level `keptState` that the remounted provider picks up. Logic that runs once per mount inside the provider runs again after a language change, so it must not assume a fresh flow. The remounted provider fetches `GET /maps` in the new language and swaps the analysed layers, and the report's chosen layers, for the listed ones by id, so the layer texts (name, alias, source, coverage, considerations…) follow the UI language in the layer details modal, the PDF and the exports. A layer hidden after the analysis is no longer listed in any language, so once an analysis has results the web also fetches `GET /maps` once in each UI language it hasn't seen yet and keeps every layer's texts per language and country in a module-level store (`keptLayerTexts`, next to `keptState`); a hidden layer takes its texts in the current language from there, or keeps its last ones if that fetch failed. Only texts change: a language change never re-runs the analysis, and the hidden layer's calculation fields stay those of the analysis.
- **The backend reads the layers from `MAPS_ROOT`**: by default the Git-tracked `apps/api/app/maps` (rasters in **Git LFS**, flat layout, read-only); in Azure, the per-country layout on an **Azure Files share** (`/mnt/maps`), which the admin writes to. Each country has its own folder and numbers its layers from 0, so analysis, tiles and report images send the country with the layer id.
- **CORS is open to any origin** (`allow_origins=["*"]`, no credentials). The admin routes additionally check the `Origin` against `ADMIN_ALLOWED_ORIGIN` and require a session token. Admin routes only reach the session's country, except `GET /admin/usage` and `GET /admin/usage/events`, which give every admin the usage figures and the raw usage events of all countries.

The Azure resources, how the API reads the rasters and how the per-country admin works are explained in [`architecture.md`](architecture.md).

### 2.2 End-to-end flow (the user's journey)

**Everything starts on the start page** (`/`, `components/page/landing/`). It shows the three steps of the flow and a start bar with one pill per country with at least one published layer (from `GET /countries`), each with the country's silhouette (`utils/countryShapes.json`, generated by `apps/web/scripts/generate-country-shapes.mjs`). No country is preselected, not even when only one has layers: the country sets the layers, the upload fields and the country alerts, so a wrong one gives a wrong result that looks right. Once the user picks one, "Empezar en {país}" and step 1 open module 1 and step 2 opens module 2 directly; without one, they explain that the country comes first (see "Without a country" below). The start page is rendered on the server and never waits for `GET /config` (it reads no threshold), so its step cards are in the HTML the server sends. The cards and the arrows between them rise once, in CSS only and never hidden in their base style, and all of them finish within 400 ms of the first paint (a 0.25 s rise with delays of 0 to 0.12 s, `ENTRANCE_SECONDS` and `ENTRANCE_DELAYS` in `landing/entrance.ts`); under reduced motion they don't move. Its internal links, "Cómo funciona" and "Ver capas por país" (both to `/documentation`), end in "→" and stay in the tab; only "Ver ejemplo de reporte", which opens the sample PDF in a new tab, ends in "↗". `/home` only redirects to `/`, permanently (308). The header (dark over the hero on the start page, white elsewhere) links "Inicio", "Análisis" and "Metodología" (`/documentation`); "Inicio" and the logo go back to the start page. The logo is the Monbo wordmark next to UNDP's official blue logo, "PNUD" in Spanish and "UNDP" in English (`components/reusable/Header/HeaderBrand.tsx`, images in `public/images/`). "Análisis" resumes the flow: it reopens the last flow page the user opened (`lastFlowPath` in `DataContext`, set by `FlowRouteEffects`) while that page still has what it shows, and otherwise the analysis results, the validation results or stage 1's upload, the first that exists (`resumePath` in `utils/flowStages.ts`). Every flow page opens scrolled to its top. The language control is one menu with "Español" and "English": one click switches the page and keeps its query. Spanish, the default, has no URL prefix and English pages start with `/en`. The chosen language is saved in the `NEXT_LOCALE` cookie, and only that menu changes it (`serverSetCookie: "if-empty"` in `i18nConfig.ts`): once a language is saved it wins over a URL's prefix, so a shared `/en/...` link opens in the saved language of whoever opens it (redirected to the same page in that language), and only a first visit without a saved language opens the link's language and saves it. Every in-app navigation stays in the page's language until the user picks another one in the menu. The country is one ISO code kept in `DataContext` (`selectedCountry`, persisted in `sessionStorage` for the tab); the module pages redirect to `/` without it, and the layer lists only show that country's layers. The start page shows and changes it only with the start bar's pills. On every other page but the admin's, phones included, the header shows the chosen country as a menu to the left of the language menu (`HeaderNavigation` decides where it shows); the flow header never names it. Before a territorial analysis exists, changing it keeps the farms, updates each farm's country, clears the selected layers and drops the validation results (their country alerts were computed for the old country, so module 1 has to validate again). When there were validation results to drop, an `info` notice on whatever page the user is on says the country changed and asks to validate again (`common:countrySelection:validationCleared`); from the validation results (`/polygons-validation`), which would have nothing left to show, the user goes to stage 1's upload (`/polygons-validation/upload-data`, in the current language) with the farms and the upload list intact, ready for "Validar polígonos". Every other page stays where it is, and without validation results there is no notice and no navigation. The menu stays usable while stage 1's upload parses and validates (its loading screen is a card in the page body), so the upload guards both steps: the validation is sent with the country the store holds when it starts (`readSelectedCountry()`, the one the parsed farms carry, not the `selectedCountry` of the render that started the upload), and a validation response that arrives after the country changed, or after the flow was started over (`readFlowGeneration()`), is dropped, never stored, because the analysis reuses stored validation results and the old country's alerts would reach it and the report. The page then leaves its loading screen and stays on the upload with the farms and the list kept; after a country change it shows the same `validationCleared` notice, ready for "Validar polígonos" under the new country (nothing re-validates on its own). After an analysis, changing it means starting over (a modal asks, and accepting clears every loaded result). All country changes go through `hooks/useCountryChange.ts`.

**Without a country**, every way into the flow ends in the same modal on the start page, "Primero elige el país de producción". It is rendered by `LandingStart` and opened with `setCountryPromptOpen(true)` from `DataContext`, because what opens it is spread over the app:
- "Empezar" (the start button's label without a country), steps 1 and 2 (`hooks/useStageEntry.ts`) and step 1's "Descargar plantilla" (`CountryFileDownloadButton`) open it instead of acting. "Empezar" is off while there is no country to pick: the list is loading, failed or is empty;
- "Análisis" in the header opens it without leaving the start page (`MainNavigation`). A click with Ctrl, Cmd, Shift or Alt still follows the link;
- a module page opened without a country, from a direct link or from "Análisis" on another page, redirects to the start page with the modal open (`RequireCountry`).

The modal only explains. Closing it scrolls to "¿Dónde produces?" and focuses the first pill; it doesn't pick a country or resume what the user pressed, and after a direct link the user starts from the start page, not from the page they asked for. A new control that needs a country on the start page opens this modal rather than staying disabled without a reason. Wait for `countryHydrated` before deciding there is no country: until then `selectedCountry` is `null` even when the tab has one stored, and the modal would open on every reload.

The 3 modules are **not a rigid wizard**: the start page offers steps 1 and 2 as entry points, and both module 1 and module 2 have their own file-upload screen. What connects them is the shared state in `DataContext` (`apps/web/src/context/DataContext.tsx`), which holds: the selected country, `farmsData` (the source of truth), validation results, territorial analysis parameters/results (`territorialAnalysisParams`, `territorialAnalysisResults`), the user's justifications of those results (`resultComments`, by farm ID, step 5), report parameters, and the `availableMaps` catalog (refreshed periodically via polling).

Every page of the three modules shows the **flow header** (`components/page/flow/`, rendered by each module's `layout.tsx`): a band over a forest image with the free-use note and a stepper through the stages, Validación → Análisis territorial → Reporte, drawn as a glass panel (translucent white with a blur). It doesn't name the country: the application header does. Each of the stepper's two progress bars fills only once the stage before it is done or passed, never partly. The header, stepper included, is rendered on the server, before the country and the settings are known: `FlowLayout.tsx` renders it first, and only the page body below it waits, for the country (`RequireCountry`, which sends to `/` without one and opens the country modal there) and then for `GET /config` (`RuntimeConfigBoundary`, see `docs/architecture.md`). The stepper's stages and bars rise in 0.25 s with delays of 0 to 0.12 s, all done within 400 ms (`STEPPER_ENTRANCE` in `flowStyles.ts`), and don't move under reduced motion.

Each stage's state is a pure function of the route and `DataContext` (`utils/flowStages.ts`):
- the current stage isn't a control: it opens no dialog;
- a stage the user went past without doing it reads "Sin realizar · recomendado"; "Disponible" and "Puedes ir directo" show only on a stage that pressing opens;
- stage 2 can always be opened from another stage, even without validating first. It has three pages:
  - the upload (`/territorial-analysis/upload-data`), where a direct entry starts. It is stage 1's upload, and "Elegir capas" goes on to the layers without analysing;
  - the layers (`/territorial-analysis/layers`), where stage 2 goes once farms are loaded. A banner says which polygons the analysis uses. A farm with a geometry error (any validation inconsistency but an overlap) is never analysed, whatever the subset; a country alert never leaves a farm out. After a validation the banner lets the user choose "Solo los válidos" (valid or validated manually) or "Todos", which means every farm that can be analysed (the valid ones, the ones validated manually and the overlapping ones, never a geometry error) and names the farms left out for their geometry; with "Solo los válidos" and some polygons left out, its "Validarlos ahora" link opens the validation results on their default tab (see step 3). On a direct entry (no validation), the banner warns that geometry errors will be left out, and "Analizar" first calls `POST /polygons_validation/validate`, leaves out the geometry errors and ignores overlaps; that validation is not kept as stage 1's results. If every farm is left out, no analysis is requested and an error notice says why. The farms an analysis left out, with their reason, are kept with its results (`territorialAnalysisParams.excludedFarms`, `utils/analysisExclusions.ts`): the results page and the report page list only the analysed farms, and the PDF doesn't mention the left-out ones. "Ver polígonos" and the footer's "Volver" go back to the validation results, or to the upload list without one. The page shows the layers grouped by category (a ticked card is outlined in blue with a check, and each category offers "Seleccionar todas" / "Quitar todas", as the report's layer picker does) and starts the analysis only from "Analizar" (or to recalculate an outdated analysis), never just because it opened. What the page edits is a draft (`analysisDraft` in `DataContext`): the results, the map and the report keep the subset and layers they were analysed with (`territorialAnalysisParams`) until a new analysis succeeds, and a layer hidden after it was chosen is never sent;
  - the results (`/territorial-analysis`);
- stage 3 needs analysis results. It is one page (`/report-generation`; the old `/report-generation/preview` redirects there, in `proxy.tsx`), and no dialog stands before it. Its first visit for an analysis ticks every polygon and every analysed layer (`reportGenerationParams.seeded`); later visits keep the user's choice, and a new analysis, new farms or an invalidated analysis drop it;
- on stage 2, "Elegir capas" with an unchanged list keeps the farms and their results; with a changed one it parses the list again and drops the validation and the analysis. `DataContext` counts the list's changes (`uploadSourcesRevision`) and remembers the count the farms were parsed from (`farmsSourcesRevision`). Stage 1's "Validar polígonos" always parses and validates again, and drops the analysis. Neither button drops an analysis without asking (`components/reusable/Modals/DropAnalysisModal.tsx`, "Se borrará el análisis"): when an analysis exists, stage 1's asks "Si validas de nuevo, se borra el análisis. ¿Continuar?", and stage 2's, with a changed list, asks "La lista cambió: si continúas, se borran la validación y el análisis. ¿Continuar?" (only "se borra el análisis" when there is no validation, after a direct entry). "Cancelar" keeps everything; "Continuar" goes on as without the dialog. Without an analysis both act at once, and dropping a validation alone never asks. A reload still drops the whole flow, by design. Emptying the list drops nothing by itself: both upload pages keep their footer, with the button off, until the list has a farm again.

Every flow page moves forward from one **step footer** (`components/page/flow/StepFooter.tsx`), fixed to the bottom of the window on all six pages (both uploads, the validation results, the layers, the analysis results and the report). It shows counters at the left, an optional back link ("Volver", "Editar carga", "Cambiar capas") and exactly one blue (contained) button at the right; only the report adds a second, outlined one. A disabled button says why in a visible reason next to the counters, linked with `aria-describedby`. While mounted, the footer publishes its height as `--monbo-step-footer-height` on the document root, and `FlowPage` and the notices keep clear of it. What each page shows:

| Page | Counters | Back | Main button |
|---|---|---|---|
| Upload (stages 1 and 2) | polygons, points | — | "Validar polígonos" (stage 1) / "Elegir capas" (stage 2); off with "Sube o dibuja al menos una parcela." or "N fuentes con problemas" |
| Validation results | "N listos", "N por revisar", "N con error" | "Editar carga" → stage 1 upload | "Analizar N polígonos" (the ready ones), or "Ir al análisis" when none is ready → the layers page |
| Layers | polygons, layers in N categories | "Volver" | "Analizar"; off with "Elige al menos una capa." |
| Analysis results | polygons, layers in N categories (the analysed farms on screen and the layers with results); no count by result | "Cambiar capas" | "Ir al reporte" |
| Report | ticked polygons and layers | — | "Descargar reporte", always; "Actualizar vista previa" is the outlined one, off with "La vista previa está al día." while the preview is current |

Notices (`context/SnackbarContext.tsx`) sit above the footer: success and information close after 6 seconds (`role="status"`), warnings and errors stay until closed (`role="alert"`). The one exception is an error that only summarizes what the page already shows next to it, opened with `autoClose: true`: the upload step's "N errores en <archivo>" and "<archivo> no tiene coordenadas" are still alerts, but close after 6 seconds. The application header has no module buttons.

**Module 1 — Validation**
1. The upload step (`components/page/uploadData/`, shared by modules 1 and 2) offers four ways to bring the farms, as methods to choose from with a "how to" panel for the selected one ("Elige cómo cargarlos. Después puedes sumar otro método."). The methods are a radio group (`role="radiogroup"`, one `role="radio"` per method with `aria-checked`): only the selected method is in the tab order, and the arrow keys move to the next or previous method and select it, wrapping around. The Excel template is first and preselected; on a page under 600 px wide (the theme's `sm` breakpoint) drawing is, because the user is probably standing on the farm, and the three file methods follow it. The screen order, the arrow keys and the focus all read the same ordered list (`methods` in `FarmsUploadStep.tsx`): don't reorder with CSS or index the constant `METHODS`. Choosing a method, or using the preselected one, keeps it selected when the width changes, as when a phone is turned. The step builds **one list of sources** from any mix of them (`useUploadSources` + `utils/uploadSources.ts`):
   - **Excel template**, with each farm's coordinates in a cell. The template is generated in the browser from the selected country's upload fields (`utils/uploadTemplate.ts`). Its download, in methods 1 and 3 and on the start page's step 1 card (`CountryFileDownloadButton`), is off while the fields load and stays off, with a message asking to reload, when they fail (on the start page without a country it stays on and opens the country modal instead): no static template is served, and the default ones are only test fixtures (`src/test/fixtures/upload-templates/`). The Excel examples (methods 1 and 3) and the GeoJSON example (method 2) are generated the same way, so they upload under the country's fields; only the KML and the Shapefile are static, and method 2 offers the Shapefile only when it fills the country's required fields (see "In the upload examples" in `docs/maps.md`). The frontend reads the file with `exceljs`/`xlsx` against the same fields: it never reads row 3, the template's example row, whatever it holds (a farm left there gets a warning that doesn't block the file), names each farm's problems by its real row in the file, recognizes the columns, checks the required ones and each custom value's type, reads a text number in the quantity, the area or a custom number as the page language writes it (Spanish `1.234,5`, decimal comma; English `1,234.5`, decimal point), rejects an ambiguous one such as `"1.200"` or `"1,200"` (it can be a thousand or a decimal) and one written the other way (`3.50` on the Spanish page) with a message that states the language's rule (geo files follow the same rules), marks a polygon whose ring isn't closed as an error of its row, and sends custom values in `attributes` (`utils/excel.ts`; see "In the template and the Excel reader" in `docs/maps.md`).
   - **Geo file**, carrying the farms' data (GeoJSON, KML, KMZ or zipped Shapefile): the browser sends the file to **`POST /farms/import`** (`modules/farms/geo_import.py`, GDAL through pyogrio), which answers each feature's attributes and its geometry as WKT in EPSG:4326, holes and MultiPolygons kept. The farms' data is read by the selected country's upload fields (`utils/geoAttributes.ts`, applied in `utils/geoFile.ts`): the core data from fixed attribute names, the enabled region, association and up to three documents, and each enabled custom field by its key or its es/en label, checked like the Excel's and sent in `attributes`; a fixed name always wins over a custom key or label, so the field admin refuses those names as labels and skips them as keys. The method's help panel lists the country's fields. See "In the geo file reader" in `docs/maps.md`.
   - **Geo file + Excel**: the same import, joined by farm ID to the production Excel, which has its own template, generated the same way without coordinate columns and with the ID required (`utils/geoFileJoin.ts`).
   - **Drawing on the map**: a modal with our own drawing tool on Google Maps (`components/page/uploadData/manualFarm/`, with the rules in `utils/drawing.ts`). The map opens framed on the farms already listed (drawn as outlines that can't be edited), the farm being edited, or the country when the list is empty. "Mi ubicación" moves it to the user's position, marked in blue with its accuracy circle; the position never becomes part of the farm (see "The user's position" in `docs/architecture.md`, "How farms come in"). A drawn farm can have several parts ("Agregar parte") but no holes: the tool offers none, because a farm with holes is a geometry error (`polygon_with_holes`, step 3). A listed farm shown as a reference keeps its holes on the map. The form shows the selected country's upload fields, mandatory ones in "Datos de producción" and the rest in "Opcionales", each in the country's order, with a control per custom field's type; it checks them with the Excel reader's rules (a number in the page language's format: «Escribe los decimales con coma, por ejemplo 1200,5» / "Write decimals with a point, e.g. 1200.5") and sends custom values in `attributes` (see "In the manual farm form" in `docs/maps.md`). The form's footer lists, live, what is still missing; "Agregar" stays off only without a finished drawing. Unit is a list (kg, t, qq, "Otra") and crop type suggests the EUDR commodities but takes any text.

   Nothing is sent on drop: the list is one block per file, in the order the files were added, plus a "Dibujo" block for the drawn farms (`SourceBlock`). A block's header names the file and its farms or its first problem, offers the file-level actions ("Ver errores (N)", attach or remove the Excel, remove the file) and shows its non-blocking notices (a farm on row 3) in the warning colour; "Ver errores (N)" opens an errors panel in the block, one line per problem (up to 100, then "Y N problemas más"), and a missing column comes with a "Descargar plantilla" link to the country's template. Its table has one row per farm (ID, producer, crop, production, type and state: "Cargada", "Con error" or "Excluida") with a delete button, and a row with problems of its own gets an icon, whose tooltip lists them, and a warning or error tint. **A file with any error uploads none of its farms**, so its other rows read "Excluida", the method's card reads "V de N cargadas" in the warning colour instead of "N cargadas", and adding such a file opens a single "N errores en <archivo>" notice that closes by itself. The upload starts when the user presses the step's button. After a drop, the method's drop zone summarizes what it added ("03_fincas.xlsx · 5 parcelas", or "… · 0 de 5 cargadas") and the page scrolls to the new file's block; "Quitar todos" asks first when the list has more than one source. Only an Excel's first sheet is read. An Excel that can't be read is listed with the reason as its error: it can't be opened (damaged or with a password), every sheet is blank, or only the first one is (`loadExcel` in `utils/uploadSources.ts`; the exception goes to the browser's console). Joined to a geo file, it shows the same error on that file's block, which keeps its geometries. An Excel without coordinates dropped on method 1 is not listed: a line under method 1's drop zone names it with a button "Usarlo en «Archivo geográfico + Excel»" that moves it to method 3's Excel zone (see `docs/architecture.md`, "How farms come in"). A row deleted from a file is kept out by its position in that file (`removedRows`), also when the file is read again, and so are its problems: deleting the rows with problems of an Excel, or of a geo file read from its attributes, clears the file's error (`utils/rowProblems.ts`, see `docs/architecture.md`, "How farms come in"). Two rows of one such file with the same ID are both marked ("El ID … se repite en el Excel (filas …)" / "… en el archivo geográfico (elementos …)") and block the file until all but one are deleted; an ID found in two sources is refused when the user presses the button, and `/farms/parse` checks repeated IDs again as a backstop. The list belongs to the flow, not to a stage: both upload pages show and edit the same list, kept in `DataContext` (`uploadSources`), so "Agregar más polígonos" on the results and "Ver polígonos" on stage 2 find it again. Neither page parses or validates it on entry. No source carries a country: every row gets the selected country before it is sent (an old template's country column, or a geo file's `ProducerCountry`/`PAIS`, must match it, and the listed files are read again with the new country's fields once they arrive; until then the list can't be sent).
2. The frontend sends the rows to **`POST /farms/parse?locale=`**. The backend parses coordinates (supports **WKT and GeoJSON**, `Point` and `Polygon`), rejects a ring that isn't closed (in WKT and in GeoJSON, where Shapely would otherwise close it silently), reads text numbers in the locale's format (`es` `1.234,5`, `en` `1,234.5`; the web sends the page language), checks the production date and optional end date (`yyyy-mm-dd` or `dd/mm/yyyy`, always day first; anything else is refused naming the farm), auto-generates missing IDs, and — a non-obvious detail — **converts points into circles**: the radius is that of a circle with the declared `area` (`√(A/π)`, rounded to 2 decimals), and a missing, blank or zero area gets the **default of 4 hectares** (112.84 m), the area TRACES assigns to a point without one. It returns `FarmData` with the polygon already normalized and the production dates as `productionPeriod: {start, end}` days (`end` equals `start` for a single date; see `docs/architecture.md`, "How farms come in"); a point's summary carries `areaEstimated: true` when its area is that default, the validation table then reads "4 ha (estimado)" with a tooltip saying the file had no area, the report's farm sheet adds "Área supuesta: 4 ha, no declarada", and the Excel and GeoJSON downloads leave that point's area out (see `docs/polygon_area_calculation.md`, "Points").
   Every 400 of the route is a coded refusal, `{code, message, params}` (`ParseRefusal`, one of 23 codes such as `open_ring` or `invalid_area`), about the first problem of the batch; both upload pages turn it into a notice in the page language that names the farm and says how to fix it (`parseRefusalMessage`), and anything else keeps the generic «No se pudieron procesar los datos de las parcelas» (see `docs/architecture.md`, "When `/farms/parse` refuses").
   Each row carries its `origin` (the method and file name); `/farms/parse` echoes it back in `FarmData` without storing it. The results table doesn't show it: the upload list, with one block per file, is where the user sees which file a farm came from.
   It also checks each farm against its country's upload fields (`<CC>/fields.json`): a region, association, documents or custom field the country made required must be filled, custom values travel in `attributes` and must match their type, and a disabled field's value is dropped without error. Every `FarmData` carries `attributes` (`{}` without custom values), and a country without `fields.json` gets the same answers as before. See `docs/maps.md`, "Validating uploaded farms".
3. The frontend stores the result (`setFarmsData`) and fires **`POST /polygons_validation/validate`** (sending only `{id, type, details, country}`, where `country` is the farm's declared country, the selected one). The backend rebuilds the polygons with **Shapely**, detects overlaps and geometry errors, and marks each farm `VALID` / `NOT_VALID`. The geometry errors are `invalid_geometry`, `empty_polygon` (also a polygon row whose WKT is empty, `POLYGON EMPTY`, `POLYGON (EMPTY)` or `MULTIPOLYGON EMPTY`: `/farms/parse` returns it as a polygon with `details: null`, and the validation reports it as that farm's `empty_polygon` and validates the rest of the batch; a point without details is still a 400), `polygon_with_holes` for a farm with at least one hole (TRACES rejects holes: the farm keeps its holes and its area still subtracts them, but it is `NOT_VALID`), and `point_area_over_limit` for a point over 4 ha (the EUDR requires a larger plot to be declared as a polygon; a radius over 10,000 m is flagged without building its circle and stays out of the other checks, see `docs/polygon_area_calculation.md`, "Points over 4 ha"). Only an overlap can be validated manually; a geometry error can't. The response also carries `countryAlerts`, from comparing each farm with its declared country's border: `outside_declared_country` when no part of the farm lies in it (with `detectedCountry`, the country holding most of the farm, or `null` when it lies in none) and `crosses_border` when part lies in it and part in `otherCountries`. A country alert is a warning only: it changes no status, is not an inconsistency and never keeps a farm out of the analysis. The borders are approximate (Natural Earth 1:50m) and have no tolerance on purpose, see `docs/architecture.md`, "A farm's declared country". The results page (`components/page/polygonsValidation/`, rules in `utils/validationResults.ts`):
   - shows three summary cards (ready, overlaps, geometry errors) that only inform, and under them three tabs that repeat them, with the same names, numbers and order: "Listos (N)" (valid or validated manually), "Superpuestos (N)" (not valid, with an overlap) and "Con error de geometría (N)" (not valid, with a geometry error). Each tab lists exactly the farms its card counts, so a farm with both an overlap and a geometry error is in both tabs, and a tab's count is its total, not narrowed by the search or the filters (`countsInKpi` and `countByTab` in `utils/validationResults.ts`). The tab is kept in the URL (`?status=ready|overlap|error`, `hooks/useValidationTab.ts`) next to the search; without one, or with an unknown one such as the former `valid` and `inconsistent` (until December 2026 there were two tabs, "Polígonos válidos" and "Polígonos inconsistentes"), it opens "Superpuestos" when it has farms, else "Con error de geometría" when it has farms, else "Listos". An empty tab says so ("No hay polígonos superpuestos."). The Excel download keeps its "Polígonos válidos" and "Polígonos inconsistentes" sheets;
   - says the outcome in one notice: "Validación lista: N listos" (success) or "…, N por revisar" (information). Both close after 6 seconds, so the notice doesn't stay open over stage 2's table; the separate notice about earlier manual validations that were dropped is still a warning;
   - gives each status one row action: "Validar manualmente" on an overlap opens all its overlaps, where the farm can be validated manually (`VALID_MANUALLY`, browser-only, with a "pasó a Listos" notice); "Deshacer" undoes it ("volvió a Superpuestos"); "Ver error" on a geometry error opens a modal that says the problem in words with its place ("Los bordes se cruzan en lat. …; long. …", parsed from GEOS's `[x y]` in `utils/geometryErrors.ts`), marks that point on the map, keeps GEOS's text in a closed "Mensaje del sistema" disclosure and offers "Corregir y volver a subir"; a ready farm offers nothing;
   - shows a farm's country alert under its row's status, in the warning colour: "Fuera del país declarado (detectado: PE)", "Fuera del país declarado (ningún país)" or "Cruza la frontera (CO, EC)", the declared country first, with a tooltip saying the border is approximate (`utils/countryAlerts.ts`). The alert doesn't count in the cards, the tabs or the notice;
   - lets either modal **"Quitar"** a farm after a confirmation, without calling the API (`hooks/useRemoveFarm.ts`): the farm leaves the loaded farms and the upload list, its result, its country alert, its justification and every inconsistency it is part of go, and any other farm left with no inconsistency becomes `VALID`. When the farm has a justification, the confirmation adds "También se descarta su justificación."; the other farms' justifications stay. An existing analysis is marked outdated (`invalidateAnalysis`), so the layers page runs it again with the remaining farms.

   After "Agregar más polígonos", every farm is validated again and a manual validation survives only if the farm overlaps exactly the same farms as before.

**Module 2 — Deforestation analysis**
4. With the farms + the chosen maps, the frontend calls **`POST /layer_analysis/analyze`** with `{country, farms:[{id,type,details}], maps:[ids]}` (layer ids are numbered within each country).
5. The backend iterates **per map × per farm** and returns `[{mapId, version, farmResults:[{farmId, value}]}]`, where `version` is the layer's raster version the results were computed on, and `value` is a **ratio between 0 and 1** (or `null` if that farm failed). The frontend sends only the farms of the chosen subset, minus every farm with a geometry error (see stage 2's layers page, above); the backend analyses whatever it receives and still answers `null` for a farm it can't measure, as a defence for any other caller.
   Each analysis that succeeds (the first one, a re-run or a recalculation) also creates an **analysis run** in the browser (`analysisRun` in `DataContext`, `utils/analysisRun.ts`): a random version 4 UUID and the instant the response arrived. It is kept next to the results and never sent to the server. A new analysis replaces it, and dropping the results (an invalidated analysis or a new flow) drops it; a failed analysis creates none. The report names the run on every PDF (step 8).
   The web loads the country's categories (`GET /categories`) together with its layers (`availableCategories` in `DataContext`) and reads each layer's results with its category's rule (polarity and threshold, `categoryRule` in `utils/layerResults.ts`). The results page groups the table's layer columns by category and names the map groups with the category's labels. It has no per-category summary cards and its step footer counts no farm by result: the table's "Total" row, per layer, is the page's only summary of results (the summary cards and the footer's count were removed in December 2026 because a count combining every layer read as contradicting the per-layer total). The step footer shows only the analysis scope, "N polígonos" and "M capas en K categorías", with the layers page's icons and texts: both footers render `AnalysisScopeStats` (`components/page/territorialAnalysis/`), so their texts can't drift. On the results page the polygons are the analysed farms on screen (`useVisibleDataForAnalysisPage`, the number in the head's subtitle) and the layers are the selected ones with results (`useAnalysedLayers`), so a selected layer that returned nothing isn't counted; the categories are those layers' distinct categories. A layer whose category is no longer listed shows "Sin dato": the web never guesses its rule. The PDF report and the Excel and GeoJSON exports read them the same way (step 8). A farm's class in a category combines its class on each of the category's layers (`classifyFarmInCategory` in `utils/layerResults.ts`): flagged if any layer flags it; otherwise `ok` if at least one layer is `ok`; otherwise "Sin dato". A layer without a result, or one where the farm is not assessable, doesn't hide the `ok` of the others: a farm is "Sin dato" in a category only when none of its layers has a result. The PDF's category cards and the report page's category icons use it (steps 7 and 8); the stage 2 table, its total row and the exports stay per layer.
   Both results tables (validation and analysis) are the shared `FlowDataTable` (`components/page/flow/`), on full-width pages (`FlowPage`'s `wide`):
   - from 100 rows on, only the rows in view are rendered, virtualized against the **window** (`useWindowVirtualizer`): the page scrolls, not the table. The header sticks under the app header and the totals row above the step footer, on an opaque white background with a hairline on its top edge, so no row reads through it; from the `md` breakpoint up the frame clips horizontally, and below it the table scrolls sideways and its header scrolls with it;
   - sorting is on the column header (ascending, descending, back to the table's order). The funnel on a filterable column opens an **Excel-like filter** (`ColumnFilterMenu`): a search box, "(Seleccionar todo)", a checklist of the column's values with their counts, "Limpiar" and "Aplicar". It has no sort items. The lists cascade (each lists only the values of the rows the other filters let through), and a filled funnel marks a column that hides rows;
   - each layer cell of the analysis table is a pill with the result (`layerResultText` in `utils/resultLabels.ts`): the category's `ok` label, "Sin dato", or, when flagged, a percentage and the `flagged` label. The percentage is always the part of the polygon inside the layer: for an `avoid` layer it is the finding ("18% del área · Requiere verificación" / "18% of the area · …"), and for a `required` one it is named, since it is the part that complies ("82% dentro · …" / "82% inside · …", for a polygon with 18% outside). The label is the category's own text, edited in `/admin`. A flagged point reads only the `flagged` label, since a point's percentage means nothing. The farm's detail on the map reads the same. The map's side list of farms has its own text: the bare finding for an `avoid` layer ("18%") and, for a `required` one, the part inside with its name, flagged or not ("100% dentro", "82% dentro"). It stays ordered by finding, largest first, so for a `required` layer the polygon with the least inside comes first; the table's layer columns sort by finding too. The PDF has its own too (step 8);
   - the analysis table filters each layer column by result class (the category's `ok` and `flagged` labels and "Sin dato"), not by percentage. Its footer row, "Total", hides while a search or a filter is active, and the empty cell over ID and Productor links "Cómo leer cada capa" (`/documentation#layers`);
   - the "Total" row counts each layer's polygons by result (`useResultCountsByMap`, drawn by `ResultCounterChips`): a green counter for `ok` and a red one for `flagged`, always both, also at 0, and a gray "N sin dato" only when some polygon has no data or is not assessable. The three add up to the polygons analysed. The tooltip of the green and red ones names the category's label ("Libre de deforestación: 9"), and a layer where every polygon is without data or not assessable shows only "Sin dato". The map's layer selector shows the same counters next to each layer;
   - filters live in the page's state, not the URL, and the downloads still export every result.

   **Justifications.** The analysis table's third farm column, "Justificación" (after ID and Productor; the code calls the text a result comment: `resultComments`, `results.comment.*`), lets the user justify a polygon's results, for example a flag explained by a crop renewal the layers can't see. A polygon without a justification shows "+ Agregar"; one with a justification shows a message icon whose tooltip (on hover and on keyboard focus) shows the whole text (`ResultCommentCell`). Either opens `ResultCommentModal`: the polygon's ID and producer, its result per category (read as the PDF reads it), a multi-line field capped at 500 characters (`RESULT_COMMENT_MAX_LENGTH` in `config/constants.ts`) with a counter, "Cancelar" / "Guardar", and "Eliminar justificación" when there is one. Saving trims the text and saving an empty text deletes the justification; closing without saving discards what was typed. The column filters by "Con justificación" / "Sin justificación" and doesn't sort, and the table's search doesn't read justifications. A justification never changes a result, a class, a counter or a layer column's filter.
   - **Where it lives.** `resultComments` in `DataContext`, a map from farm ID to text (`utils/resultComments.ts`; read it with `commentOf`, never by indexing the map, so an ID such as `constructor` isn't an inherited key). It is kept state, so it survives a language change and is lost on a reload. It never reaches the API, a usage event or the PDF's per-farm GeoJSON link: only the PDF and the two downloads built in the browser carry it (step 8).
   - **When it is dropped.** A justification explains the results it was written for. "Analizar" on the layers page, when any polygon has one, first asks "Se descartarán las justificaciones" with the number of polygons that have one, and "Cancelar" / "Analizar y descartar"; the justifications go only when that analysis succeeds, so a failed one keeps the earlier results and their justifications. The recalculation Monbo runs on its own after a layer changed (see below) keeps them, because the user's choices are the same. Loading new farms (stage 1's "Validar" or a stage 2 upload that parses the list again), a country change and a new flow drop every justification; removing a farm in stage 1 drops only its own (step 3).
6. The interactive map paints the rasters as PNG tiles generated on the fly via **`GET /layer_analysis/tiles/{country}/{map_id}/dynamic/{z}/{x}/{y}.png`**, at 50% opacity by default (the legend, which can be collapsed, has a slider under a visible label with the current percentage, "Opacidad de la capa: 50%"), over satellite imagery. The layer's pixels and the legend's swatch are green when its category marks what is allowed (`required`) and red otherwise (see "Map tiles" in `docs/architecture.md`). It frames the farms whenever its container gets a size, and opens on the selected country before that. The farms are drawn as outlines, and the selected farm's detail shows in the side panel: producer, ID, area and crop type, then the country's enabled configurable fields that have a value on that farm (region, association, documents and custom fields, in the country's order and with its labels), then the selected layer's result. The detail scrolls on its own inside the side panel; see "In the farm details" in `docs/maps.md`. Every map built on `components/reusable/Map.tsx` (this one and the validation modals) is satellite, and draws farms with the colours of `config/mapStyles.ts`: a dark halo under a lighter stroke, a translucent fill on the farm under review, a neighbour palette that reads on satellite, and red for overlap areas.
   If an admin replaces a selected raster, changes its calculation fields, moves it
   to another category or changes how its category reads a result (polarity or
   `temporal`) while the page is open, the browser discards the earlier percentages
   and recalculates them before showing the updated map or report. A category's
   threshold or labels apply at once, without recalculating.

**Module 3 — Report**
7. On the report page the user ticks the polygons (with a search, "Seleccionar todos" and an icon per category coloured by the polygon's class in that category, see step 5) and the report's layers in the sidebar; the actions are in the step footer. The preview renders on its own when the page opens, once per visit (`hooks/useAutoReportPreview.ts`); if nothing is ticked, it waits until there is a polygon and a layer. While it fetches the map images the panel shows a progress bar, "Preparando los mapas: N de M", then a spinner while the PDF is assembled (only the spinner for a large report, which previews one polygon). The preview is of the choice at that moment: a later change leaves it on screen with a stale notice until the user presses "Actualizar vista previa". "Descargar reporte" always takes the current choice, with or without a preview, and opens the "Formato" modal (`DownloadFormatModal.tsx`). It is one list of everything that can be downloaded: "Un PDF con todo", "Un PDF por polígono" (a ZIP) and "GeoJSON" (the choice's polygons with their results), with a PDF ticked each time it opens. One polygon has "Un PDF" and "GeoJSON"; a large report, "Un PDF por polígono" (with the reason) and "GeoJSON". One "Descargar" button downloads the ticked one. For the PDF, an image is generated for each farm and map via **`POST /layer_analysis/generate-image`** (a 640×420 JPEG, the aspect ratio of the map box on the PDF's map pages, with the layer's pixels in the map's color, red or green, and the farm's polygon drawn on top of them, a point as the circle of the radius it was analysed with (`pointRadiusMeters`), with or without satellite background; the API fetches each farm's satellite image from Google once and caches it for the other maps). The images are fetched once per selection (`ReportProvider`, keyed by `imagesKey`) and shared by the preview and both downloads. The rendered PDFs are keyed by the selection (the selected country's upload fields included) plus its layers' texts, their dataset version and release date, the ticked polygons' justifications, and the analysis run, so a justification added, edited or deleted on a ticked polygon leaves the preview stale (one on an unticked polygon doesn't), and after a language change the preview shows the stale notice and "Descargar" renders again in the new language, reusing the images; the same happens after a new analysis, or when an admin edits a layer's dataset version or release date. The frontend sends the analysed `version`; if the layer has a newer raster the API answers 409 and the frontend re-runs the analysis, so a report never mixes two rasters.
8. **The PDF is assembled 100% on the client** with `@react-pdf/renderer`, in a Web Worker (`src/workers/reportPdf.worker.tsx`) so the page stays responsive: the preview is the worker's blob shown in an `iframe`, and the complete report is pre-rendered so "Download" saves it at once; one PDF per polygon is bundled into a ZIP (`jszip`), which also carries the summary page as its own file, `00-resumen.pdf` (`00-summary.pdf` in English), when it has two or more polygons. The backend does **not** generate the PDF; it only provides the images. A GeoJSON export is also available via **`GET /download-geojson`**.
   The report reads each result with its layer's category (`GET /categories`, kept in `DataContext` with the layers): a cover without results, a summary page when the report has two or more polygons (see "The summary page" below), then one sheet per analysed farm with every layer's result grouped by category ("Sin dato" for `null`), a map page per layer with a result (its caption names the color of the layer's pixels), a methodology page and each layer's scope and limits. On the sheet and the map page, each percentage is named after what it measures: "Hallazgo" for an `avoid` layer and "Dentro de la capa" for a `required` one, whether the farm complies or not (`layerResult` in `utils/layerCategories.ts`). A layer's scope page lists only what is known about the layer (coverage, source, resolution, coverage period, update frequency; the resolution is the admin's `resolution` text, or the one built from `pixelSize` when it is empty), never "N/D", and leaves out empty references and considerations with their titles; it always prints "Versión del dataset" and "Fecha de publicación del dataset" from `datasetVersion` and `datasetReleaseDate` of `GET /maps`, or "No informada por la fuente" when `null`. Stage 2's "Detalles de las capas" modal shows the same rows (`utils/layerDetails.ts`; see "The index" in `docs/maps.md`). A map page with the satellite background says the image comes from Google Maps and that its capture date is not available. Every layer is labelled with its coverage period (`periodStart` / `periodEnd`, "2021–2023"), never with its `baseline`–`compared_against` years, and named by its alias (the acronym alone) plus those years, "GFW 2021–2023" (`layerLabel` in `utils/layerLabel.ts`); the stage 2 picker, the results table, the map legend, the exports, the methodology page and the admin use the same name and period (see "The index" in `docs/maps.md`). On the farm sheet, each temporal category compares its layers' coverage end (`periodEnd`) with the end of the farm's production period (`utils/productionCoverage.ts`) and says it once, at the end of the category's card: one "Cobertura incompleta" line per coverage end that production outlasts, with the layers ("las 2 capas" when they are all of the category's, otherwise their names), both days and the gap in calendar months (at least 1), and one "Cobertura no informada por la fuente" line with the layers that have no `periodEnd`. When production ends within the coverage, or the category isn't temporal, the card adds nothing. The layer rows and the map pages print no coverage line (until December 2026 each of them repeated it). The notice is information only: it changes no result, chip, category result or count of categories without findings. A farm with a country alert gets it on its sheet as a note under "País / Región", with the caveat ("Fuera del país declarado (detectado: PE). Límite aproximado (Natural Earth 1:50m)."); like the coverage notice, it changes nothing else. The alerts come from the validation the analysis used (stage 1's, or the one a direct entry to stage 2 runs), kept with the analysis's choices (`territorialAnalysisParams.countryAlerts`, only of the analysed farms), so every PDF of one analysis shows the same alerts. A farm with a justification (step 5) gets a "Justificación" / "Justification" card after its results by category, with the text as written (line breaks kept, never translated); a farm without one gets no card, so a report without justifications is unchanged. The card is in every PDF the report page renders (the preview, the complete report, each separated PDF and each PDF of a large report's ZIP) and changes nothing else on the sheet. The cover and the farm sheets name the country in the report's language ("Colombia"), or its code when it is unknown.
   **The report follows the country's upload fields** (`GET /fields`, kept in `DataContext`; `utils/report/farmFields.ts`). The sheet's core data keep today's cells, order and labels. The region ("País / Región", or "País" alone when region is out of the report), the Documentation block and the cover's association show only when their field is enabled and in the report (the Documentation block also needs the farm to have a document), and the country's custom fields in the report follow "Superficie total" with the farm's values, by type (a link prints in lines of 20 characters). A relabelled region or association prints the country's label, unless it is still the template's header. Without fields, or with the default configuration, the report is the one before per-country fields. See "In the report" in `docs/maps.md`.
   **The summary page** (`SummaryPage` in `utils/report/sections.tsx`, its figures in `utils/reportSummary.ts`). It is page 2 of a report of two or more polygons. A report of one polygon, each PDF of a ZIP and a large report's preview (its first polygon) don't have it. It shows:
   - how many polygons were analysed and how many are "Con observaciones" (at least one category with findings), "Sin observaciones" (every category without findings) and "Sin dato o no evaluables" (no category with findings and at least one "Sin dato" or "No evaluable"). The three add up to the polygons analysed, and the page prints what each means;
   - the total declared production per unit, never converted between units ("12.400 kg · 3 t"), and how many polygons declare none;
   - the coverage notice once for the whole report: per temporal category and coverage end, the layers and how many polygons produced after it, and the layers whose coverage the source doesn't report;
   - a table with one row per polygon: ID, producer, production and its result in each category.

   A category's result is the one the polygon's sheet shows: both use `categoryCell`, so they can't disagree. The page has no verdict per polygon and prints no justification. The counts sum up categories; they are not a conclusion about a polygon.

   **The cover and the page frame** (`CoverPage`, `PageHeader` and `Footer` in `utils/report/sections.tsx`). The cover has an aerial photo of a river through the rainforest across the top, the flow header's photo cropped to 2:1 (`public/images/report/cover-aerial.jpg`, a JPEG of at most 120 KB because react-pdf draws only PNG and JPEG). It has no polygons and no caption, so a reader can't take it for a result (until December 2026 the cover was `cover.jpg`, with two polygons drawn on it and the caption "Imagen referencial · no corresponde a los polígonos analizados"). Over it sit only the white Monbo logo, a separator and UNDP's logo ("PNUD" in Spanish) at the top left. Below the image, a navy block opens with the analysis ID, "ID DE ANÁLISIS <ID>" / "ANALYSIS ID <ID>", at its top left as the line above the title, where it reads clearly on the navy background (before December 2026 it was "ANÁLISIS N° <ID>" in white over the photo's top right). Then the block holds the title, the categories included with their number of layers, and one row of data: association (when the country's `association` field is in the report), country of origin, the date and time the analysis ran with its UTC offset (not the day the PDF was made) and the Monbo version from `GET /config`. Each value of that row is capped at three lines with an ellipsis, so a long list of associations can't climb over the title. The cover has no index, no number of polygons, no result and no footer. Every other page has a header with the same logo pair as the app's header (`config/brand.ts`, shared with `HeaderBrand`) and a footer with only "Página X de Y" and "ID de análisis: <ID>". The methodology's "Capas utilizadas" table is never split across two pages.

   **One way to write numbers and dates.** Every number the PDF prints uses the report language's separators (decimal comma and "." thousands in Spanish, decimal point and "," thousands in English); the declared production keeps every decimal it was uploaded with (`formatDeclaredNumber` in `utils/numbers.ts`). Every date reads "d MMM yyyy" ("15 ene 2025" / "15 Jan 2025", `formatReportDate` in `utils/dates.ts`): the production date or range, the days of the coverage notice, the dataset release date, and the analysis date, which adds its time and UTC offset ("1 dic 2026, 14:32 (UTC-05:00)"). Coverage periods stay years ("2021–2023"), and the Excel and GeoJSON exports keep machine-readable values (ISO days and raw numbers).

   **Every PDF names its analysis run.** The cover shows the ID as the first line of its navy block and the footer of every other page reads "ID de análisis: <ID>" ("Analysis ID: <ID>" in English), and the PDF's properties carry it: title "Reporte de análisis territorial", subject "ID de análisis: <ID>", the ID as keywords, and "Monbo <version>" as creator. The ZIPs (`monbo-reports.zip`, separated or large) carry the ID as their ZIP comment; file names don't change. The preview, the complete report and every PDF of a ZIP of the same analysis carry the same ID, whatever farms or layers they include. The ID exists only in the browser and in the PDFs: it ties documents of one analysis together, it doesn't let anyone look the analysis up later. The Excel and GeoJSON exports name the category and the layer in their headers, in the user's language.

### 2.3 The heart of the product: the deforestation calculation

This is the core concept worth understanding clearly.

- **Each "map" is a GeoTIFF raster that acts as a binary mask:** a pixel is `1` if that cell of terrain **lost forest after the baseline year**, and `0`/NoData otherwise. A pixel represents a real square of terrain (30×30 m in most layers, 10×10 m in Costa Rica; see `apps/api/app/maps/index.json`).
- Those masks are produced by the **offline pipeline** `tools/update-gfw-tmf/run.py` using Google Earth Engine (`data.gt(baseline_year).selfMask()` = "loss year > baseline → 1"). This script **does not run at runtime**; it is only used to regenerate the `.tif` files.
- Each layer belongs to a **category** of its country, which says how its result reads (polarity, threshold, wording). Every layer in the repo is in the built-in `deforestation` category. See `docs/maps.md`, "Categories".
- **To cross-reference a polygon (vector, lat/lng) with a raster (pixel grid)**, in `layer_analysis/helpers.py`:
  1. Reproject the polygon to the raster's CRS.
  2. Crop the raster to the polygon's shape with `rasterio.mask.mask(..., all_touched=True)`. *(`all_touched=True` includes any pixel the polygon touches, even partially, so that the next step sees every pixel the farm overlaps.)*
  3. Take the pixels whose value is exactly `1`, and build each one's square from the raster's transform.
  4. Intersect those squares with the polygon (vectorized with `shapely`) and add up their areas.
- **The formula** (`get_loss_area_fraction`):

  ```
  ratio = Σ area(loss_pixel ∩ polygon) / area(polygon)
  ```

  - Both areas are in the **raster's CRS**: exact in a projected one (UTM), and in EPSG:4326 the ratio of two areas a few hundred metres across is the same as on the ground. The layer's `pixel_size` doesn't enter it.
  - A pixel the farm only grazes adds that sliver, not a whole pixel. Before October 2026 each touched loss pixel counted in full (`pixels × pixel_size² / area`, capped at 1), which over-estimated small farms: one of 2.7 ha with 67% of its area on loss showed 100%.
  - Whether there is a ratio at all is decided by the real geodesic area, measured on the WGS84 ellipsoid (`helpers/GeometryCalculator.py`): an empty or invalid polygon has none (`null`).
  - The result is a **ratio from 0 to 1** (the UI shows it as a percentage). In one sentence: *"what fraction of this farm's real area falls on cells flagged as post-baseline forest loss?"*
  - The full method, with an example and how each pixel's piece is measured, is in [`deforestation_calculation.md`](deforestation_calculation.md).
- **A farm smaller than one pixel of a layer is not assessable on it.** When the farm's known geodesic area is under `pixel_size²` (900 m² at 30 m, 100 m² at 10 m), the web classifies its result as `unknown` whatever the ratio, labelled "No evaluable a 30 m" / "Not assessable at 30 m" (`notAssessableAt` in `utils/layerResults.ts`). The API's ratio doesn't change, and an unknown area never triggers it. Stage 2, the exports and the PDF show the label and count it as missing data; the PDF's farm sheet prints such small areas in m², and a category card reads "No evaluable" / "Not assessable" instead of "Sin dato" when none of its layers has a result and every one of them is not assessable. A flagged layer still makes it the category's flagged label, and an `ok` layer with a finer pixel makes it the category's `ok` label (the coarse layer's row still reads "No evaluable a 30 m"). See `deforestation_calculation.md`, "Farms smaller than one pixel".
- **A result states what the layers detected, never a risk conclusion.** Under the EUDR (Reg. 2023/1115, art. 2(26) and 4(3)) concluding that a plot's risk is negligible belongs to the operator, not to Monbo. The built-in `deforestation` category reads "Sin pérdida detectada" / "No loss detected" and "Requiere verificación" / "Requires verification", and dev and prod flag any loss: the global threshold is 0 (`deforestation_threshold_percentage` in `infra/terraform/apps/envs/*.tfvars`), and every category without a threshold of its own inherits it.
- **The PDF has no plot verdict.** Each category card on the farm sheet already combines the farm's results on that category's layers (`classifyFarmInCategory` in `utils/layerResults.ts`), and the built-in Deforestación category is the only temporal one, so a verdict across temporal categories only repeated it; it was removed in December 2026. What it said that nothing else did stays elsewhere: the operator paragraph ("Este reporte entrega un hallazgo técnico… esa conclusión le corresponde al operador en su diligencia debida") is in the methodology's "Hallazgo y umbral" section of every report, and the category chip reads "No evaluable" for a farm smaller than the pixel of every layer of the category (see above).

### 2.4 What the report proves for the EUDR

The report is evidence for the operator's due diligence under Regulation (EU) 2023/1115; it doesn't conclude the risk. The operator submits the due diligence statement and answers for it. The methodology page states this in its scope and limits section, with the articles (`apps/web/src/content/documentation/{es,en}/limits.md`, "What the report proves for the EUDR"); keep this list and that block in step. The block opens with the date of the consolidated text its articles were checked against, and links that version: after checking the articles against a later one, change the date and the link together, in both languages (`utils/documentation.test.ts` fails when they differ).

It gives:

- what each layer detected inside each farm, in the layer's coverage period, compared with the declared production period (art. 9(1)(d));
- a check of the geolocations against the rules of TRACES, the EU information system: polygons for plots of more than 4 ha (except cattle) and points of up to 4 ha (art. 2(28));
- whether each farm lies in its declared country of production (art. 9(1)(c));
- the analysis ID, the Monbo version and each dataset's version, so the result can be traced and verified (art. 9(1)(g)).

It doesn't give:

- the conclusion that the risk is none or negligible: the operator declares it (art. 4(2) and 10(1));
- the legality of the production (art. 3, point (b));
- a forest definition matching the regulation's (art. 2(4)): the global layers measure tree-cover loss;
- the cross-check with indigenous peoples' territories (art. 10(2), point (c));
- the due diligence statement itself (art. 4(2)).

A change that makes the report give or stop giving one of these updates both lists in the same PR.

### 2.5 Integrations and quirks

- **Google Maps Platform**: base map and satellite background (requires `NEXT_PUBLIC_GCP_MAPS_PLATFORM_API_KEY` on the frontend and credentials on the backend).
- **Google Earth Engine**: only in the offline raster-generation script.
- **No DB and no queues.** In Azure the layers live on an **Azure Files share**; raster uploads from the admin are processed as in-process background jobs, one at a time.
- **Raster ingestion checks the layer's data.** Nodata cannot be `1` (it would read
  as loss). What it can't check is the polarity: nodata and the area outside the
  raster count as `0`, which hides findings under an `avoid` category and creates them
  under a `required` one, with no error either way (`docs/maps.md`, "Categories"). The area of the configured `pixel_size` must be within 5% of the raster's cell
  area at every latitude it covers. The same size check applies when an admin edits
  a layer with a raster.
- **Silently swallowed errors**: the analysis catches per-farm/per-map exceptions and returns `value: null` instead of failing; `calculate_polygon_area` returns `-1` for invalid geometries. A `null`/`-1` in the results means "could not be computed", not a crash.

---

## 3. Repository structure

It is a monorepo **without a workspace manager** (no Turborepo/Nx, no `pnpm-workspace.yaml`): each app is independent, with its own `package.json` and lockfile. Both apps are versioned together, which suggests joint releases.

```
monbo/
├── apps/
│   ├── api/            # Backend  — FastAPI / Python (package `monbo-api`)
│   └── web/            # Frontend — Next.js / React / TypeScript (package `monbo-front`)
├── tools/
│   ├── update-gfw-tmf/ # Offline script (Google Earth Engine) that generates the .tif rasters
│   └── layers-ops/     # Seed the Azure share, manage countries, fill coverage periods, clean layer texts (operators only)
├── infra/              # Terraform for Azure (terraform/platform, terraform/apps) and deploy.sh
├── docs/               # Documentation (partial — several files still empty/WIP)
├── pyproject.toml      # Python linter config (black, isort, ruff, mypy) for apps/api
├── .gitattributes      # Declares Git LFS for the *.tif rasters
├── CHANGELOG.md · LICENSE.txt (LGPL v3) · README.md
```

### 3.1 Tech stack

| | Backend (`apps/api`) | Frontend (`apps/web`) |
|---|---|---|
| **Language** | Python 3.13 | TypeScript |
| **Framework** | FastAPI + Uvicorn | Next.js 15 (App Router) + React 19 |
| **Core** | Geospatial: `shapely`, `rasterio`, `geopandas`, `pyproj`, `mercantile`; images: `pillow` | UI: MUI 6 + Emotion; maps: `@vis.gl/react-google-maps` |
| **i18n** | bilingual metadata (en/es) | `i18next` (`[locale]` routes, en/es) |
| **Data/docs** | — | `@react-pdf/renderer`, `exceljs`/`xlsx`, `jszip`, `file-saver` |
| **Packages** | `pip` (there is a `package.json` "wrapper" only to expose scripts) | `pnpm` |
| **Tests** | `pytest` (in `tests/`) | Vitest + Testing Library (`src/**/*.test.ts(x)`, helpers in `src/test/`) |
| **Container** | `Dockerfile.dev` / `Dockerfile.prod` (Python 3.13) | `Dockerfile.dev` / `Dockerfile.prod` (Node 24) |

### 3.2 Backend — `apps/api/app/`

```
main.py                    # FastAPI bootstrap: CORS, router registration, endpoints /, /health, /health/live, /download-geojson
modules/                   # One package per module, each with router.py + helpers.py + models.py
├── farms/                 #   POST /farms/parse — parses and normalizes uploaded farms (locale-aware); POST /farms/import — reads a geo file (GeoJSON, KML, KMZ, zipped Shapefile) into features with WKT geometries
├── polygons_validation/   #   POST /polygons_validation/validate — overlaps, invalid geometries and country alerts (Shapely)
├── layer_analysis/        #   POST /layer_analysis/analyze, GET /tiles/..., POST /generate-image (rasterio + Pillow)  ← core
├── maps/                  #   GET /maps (?country=), GET /countries, GET /categories and GET /fields — the published layers, their countries, categories and upload fields
├── layers/                #   LayersRoot/LayerStore (read/write MAPS_ROOT), raster checks + COG conversion, seed and migration commands
├── usage/                 #   POST /events (report events from the browser), the middleware that records uploads, validations and analyses, the USAGE_DIR writer and the monthly rollups
└── admin/                 #   /admin/* — per-country passkey login, layer, category and upload field CRUD, raster uploads (only when configured); GET /admin/usage and GET /admin/usage/events (CSV), every country's usage; countries CLI
maps/                      # Git-tracked layers: index.json, .tif rasters (Git LFS), bilingual metadata per layer
models/                    # Shared Pydantic schemas (farms, maps, polygons)
data/country_boundaries.geojson  # Every country's border (Natural Earth 1:50m) for the country alerts; a plain Git file, not LFS
helpers/GeometryCalculator.py  # Geodesic area computation (WGS84 ellipsoid, pyproj.Geod)
utils/image_generation/    # Image generation (raster + geometry + Google Maps)
config/                    # env.py, constants.py, logger.py
tests/                     # pytest, mirrors the modules/ structure; tests/regression/ runs the ten EUDR test farms end to end (see CLAUDE.md, "Testing")
```

### 3.3 Frontend — `apps/web/src/`

```
app/[locale]/              # App Router; the language is a route segment (en/es)
├── page.tsx               #   Start page: the 3 steps and the country pills (/home redirects here, in proxy.tsx)
├── polygons-validation/   #   Module 1 (+ its own upload-data)
├── territorial-analysis/  #   Module 2: upload-data/, layers/ and the results; /deforestation-analysis redirects here, in proxy.tsx
├── report-generation/     #   Module 3: one page with the choices and the preview
└── admin/                 #   Admin: layers (login, layer list, create/edit, raster upload), fields/ (the country's upload fields) and usage/ (every country's usage figures, a country filter, the events CSV and the PDF report); not linked from the public pages
api/                       # fetch clients to the backend (farms.ts, polygonValidation.ts, layerAnalysis.ts)
context/DataContext.tsx    # Shared state for the ENTIRE flow (in memory)
components/
├── page/<module>/         #   Screen-specific components
├── page/flow/             #   The flow shell shared by the module pages: flow header and stepper, StepFooter, FlowDataTable and its column filters
└── reusable/              #   Generic inputs, modals, tables
config/env.ts              # Resolves API URLs and feature flags from NEXT_PUBLIC_* variables
config/theme.ts            # MUI theme: the palette, the look of buttons and fields, and the focus ring; every result color (ok / flagged / no data, map legend) lives in its `result` palette, exported as RESULT_COLORS for the PDF
config/colors.ts           # MONBO_COLORS: the shared colors, defined once (see "Colors, fields and keyboard focus" below)
config/focusRing.ts        # The one keyboard focus ring; the theme gives it to every control
config/typeScale.ts        # The six font sizes (12, 14, 16, 20, 28, 42 px); typeScale.test.ts fails on any other size in src/ (the PDF in utils/report/ is exempt)
config/mapStyles.ts        # Farm, neighbour and overlap colours of every map built on components/reusable/Map.tsx, and the blue of the user's position on the drawing map
hooks/ · interfaces/ · locales/{en,es}/ · utils/  # hooks, domain types, i18n dictionaries, utilities
```

> 🔎 **Important configuration detail:** in `config/env.ts` **each endpoint has its own environment variable** (`NEXT_PUBLIC_FARMS_PARSER_URL`, `NEXT_PUBLIC_POLYGON_VALIDATION_URL`, `NEXT_PUBLIC_LAYER_ANALYSIS_URL`, …), each falling back to `${NEXT_PUBLIC_API_URL}/...`. In other words, **each module can point to a different backend**. In production, placeholders (`__NEXT_PUBLIC_API_URL__`) are used and replaced at container runtime — it is not pure build-time (see `docs/nextjs_production_start.md`).

#### Colors, fields and keyboard focus

A component that sets no style of its own already has Monbo's look, because the theme (`config/theme.ts`) gives it. The rules are in the `interface-style` spec (`openspec/specs/interface-style/spec.md`).

**Color roles.** Blue operates: buttons, links, fields, checks and chosen options. Green reports: progress, completed stages, good states and the brand, which includes the chosen country. Red is for errors and destructive actions. The results (`RESULT_COLORS`) and the maps (`config/mapStyles.ts`) keep their own colors.

**Where a color lives.** `MONBO_COLORS` (`config/colors.ts`) defines every color the start page and the flow share. `theme.palette.landing` (start page) and `FLOW_COLORS` (`components/page/flow/flowStyles.ts`) keep their own names and read the shared values from it, so the same color can have two names (`landing.blueTint` is `FLOW_COLORS.blue50`). Change a shared value only in `colors.ts`; a color that only one of them uses stays there.

**What the theme gives:**

- `primary` is the blue `#0d64a0`, `text.primary` the ink `#0b2545` and `text.secondary` the muted `#546a80`. Each has at least 4.5:1 contrast on the app's light backgrounds (`config/theme.test.tsx`, which also fails on the old `#03689E` and `#3A3541` outside the PDF).
- Every outlined field has a white background, 10 px corners, a border that turns blue on focus, and red for an error, also while focused. A box drawn by hand to match a field uses `MONBO_COLORS.fieldLine` and `FIELD_RADIUS` (from `theme.ts`), as the considerations' preview in `LayerForm.tsx` does.
- A disabled button, filled or outlined, has muted text on the hairline color (`line`).

**Keyboard focus** is one ring: 3 px, blue, only for `:focus-visible` (or MUI's `Mui-focusVisible`), never for a click. MUI's focus pulse is hidden; the click's ripple stays. A text field shows its blue border instead. What Google Maps draws inside `.gm-style` keeps Google's own focus. A MUI control, a native link or button, and an element with `tabindex="0"` get the ring with no code; `config/focusRing.ts` has the variants for the cases the theme can't know:

| Constant | Use it when |
|---|---|
| `FOCUS_RING` | a control the theme rings on the inside needs the ring outside, such as a checkbox with almost no padding |
| `FOCUS_RING_INSET` | the container would cut the ring, or the ring would sit on a photo |
| `FOCUS_RING_ON_DARK` | spread it on the root of a dark surface: every ring inside turns white (the start page's header and hero, and the flow header). A menu opened from there is drawn on the page, so its ring is blue |

---

## 4. Running it locally (step by step)

This is a generic walkthrough, from `git clone` to seeing the app at `http://localhost:3000`. There is **no `docker-compose` or `Makefile`**: you run the backend and the frontend separately, in two terminals.

### 4.0 Prerequisites

Install these on your machine first (examples for Fedora; adjust for your OS):

| Tool | Version | Why |
|---|---|---|
| **git** + **git-lfs** | any recent | git-lfs is required to download the rasters (it is **not** installed by default) |
| **Python** | **3.13** | backend |
| **Node.js** | **24.15 or later** | The frontend package requires Node 24.15 or later (`engines.node >=24.15` in `apps/web/package.json`, because jsdom 31, its test DOM, needs it); the root orchestrator needs ≥22 (the pinned `concurrently`). Docker images are `node:24-alpine` and CI pins `actions/setup-node` to 24, both the newest 24.x, so 24 is what the app is built and shipped on. `engine-strict` is off, so an older interpreter warns rather than fails — but the warning is the only thing standing between you and a mismatch, so match it: on 24.0–24.14 the install only warns and the web tests can break in ways that are hard to trace back. |
| **pnpm** | latest | package manager for both apps |
| A **Google Maps Platform API key** | — | so the map actually renders in module 2/3 |

```bash
# Fedora           # Debian/Ubuntu            # macOS (Homebrew)
sudo dnf install \  sudo apt install \         brew install \
  git git-lfs        git git-lfs                git git-lfs python@3.13 node pnpm
# Python 3.13 + Node 24.15+ + pnpm: install via your OS package manager, pyenv/nvm, or corepack
```

### 4.1 Clone the repo and download the rasters (Git LFS)

```bash
git clone https://github.com/undp/monbo.git
cd monbo

git lfs install          # one-time: registers the git-lfs hooks for your user
git lfs pull             # downloads the real .tif rasters (pointers → ~hundreds of MB)
```

> 🔴 **This step is mandatory.** The `.tif` files committed to the repo are ~130-byte LFS pointers. Without `git lfs pull`, module 2 fails when it tries to open the rasters.
> If `git lfs pull` prints `'lfs' is not a git command`, git-lfs is not installed — go back to 4.0.

**Branches.** A fresh clone checks out `dev`, the default and integration branch. Branch from `dev`, and open pull requests against `dev`: that is GitHub's default, and both `dev` and `main` reject direct pushes. `main` holds the latest release and only changes through a release or a hotfix ([`branch_protection.md`](branch_protection.md#release-and-hotfix-flow)). If you cloned before `dev` became the default, point your clone at the new default once:

```bash
git remote set-head origin -a   # origin/HEAD → origin/dev
```

**Clones from before `apps/`.** The apps used to live in `monbo-api/` and `monbo-front/`, and the GFW/TMF script in `scripts/update-gfw-tmf/`. Git moves the tracked files, but your ignored ones stay in the old folders. Move your `.env` files to `apps/api/` and `apps/web/`, delete the old folders, and reinstall: `uv sync` in `apps/api` and `pnpm install` in `apps/web`. A virtualenv can't be moved, because it records its absolute path.

**Worktrees.** A new `git worktree` (or a Conductor or T3 Code workspace) starts without the git-ignored env files and local layers. Once the main checkout has them (4.2, 4.3 and `infra/envs/dev.secrets.env`), run `pnpm setup:worktree` from the worktree: `scripts/setup-worktree.sh` copies `apps/api/.env`, `apps/web/.env.development` and `infra/envs/dev.secrets.env` from the main checkout, and `apps/api/.local-maps` (§4.8) when it has one, keeping what already exists unless you pass `--force`. Then install dependencies and pull the rasters as usual.

### 4.2 Backend — terminal 1 (`apps/api`, port 8000)

```bash
cd apps/api

# 1. Create the .env from the template
cp .env.template .env
#    Then edit .env:
#      GCP_MAPS_PLATFORM_API_KEY=<your Google Maps key>       # needed for the satellite background
#      GCP_MAPS_PLATFORM_SIGNATURE_SECRET=<your secret>       # optional for local dev
#      OVERLAP_THRESHOLD_PERCENTAGE=1
#      DEFORESTATION_THRESHOLD_PERCENTAGE=0                   # 0 flags any loss, as in dev and prod
#    The frontend reads both thresholds from the API (GET /config); they are set only here.

# 2. Install dependencies and run the dev server (hot reload).
#    Dependencies are managed with uv (https://docs.astral.sh/uv/). uv creates and
#    manages the Python 3.13 virtual environment automatically (pinned via
#    .python-version), so no manual `venv` step is needed.
pnpm install                        # this simply runs: uv sync
pnpm dev                            # → uv run fastapi dev ./app/main.py  (http://localhost:8000)
```

> `pnpm` in the backend is just a thin wrapper over `package.json` scripts, which delegate to uv. If you'd rather skip it: `uv sync` then `uv run fastapi dev ./app/main.py`.
> Verify the backend is up: open **`http://localhost:8000/docs`** (interactive Swagger UI).

### 4.3 Frontend — terminal 2 (`apps/web`, port 3000)

```bash
cd apps/web

# 1. Create the .env.development from the example (keep the exact name — Next.js loads it by convention)
cp .env.development.example .env.development
#    Minimum required values:
#      NEXT_PUBLIC_API_URL=http://localhost:8000
#      NEXT_PUBLIC_GCP_MAPS_PLATFORM_API_KEY=<your Google Maps key>
#    The rest have safe defaults for local dev.

# 2. Install dependencies and run the dev server
pnpm install
pnpm dev                            # → next dev --turbo  (http://localhost:3000)
```

### 4.4 Open the app

Go to **`http://localhost:3000`**. You should see the start page with the three steps and the Colombia, Costa Rica and Ecuador pills; pick one and press "Empezar en …" to open module 1. To exercise the full flow, download the Excel template or one of the example files from module 1's upload step, list it, and press the step's button.

> If the maps show Google's "Oops! Something went wrong" instead of the base map (and the console logs `InvalidKeyMapError`), your `NEXT_PUBLIC_GCP_MAPS_PLATFORM_API_KEY` is missing or invalid. A missing key is the same case: `config/env.ts` falls back to the `__NEXT_PUBLIC_GCP_MAPS_PLATFORM_API_KEY__` placeholder, which Google rejects. Google then disables its Maps API in that tab, but the rest of the flow keeps working: leaving module 2's map view for the results table, or picking another layer on it, must not take the page down. If module 2 errors out computing deforestation, you probably skipped `git lfs pull` (4.1).

### 4.5 Suggested reading order

Before changing code, read the root `CLAUDE.md`: it lists the conventions, the invariants and the commands CI runs, with links back to these docs.

The backend is smaller and concentrates the product logic; start there:

1. `apps/api/app/main.py` → the endpoint map.
2. `apps/api/app/maps/index.json` → what a "map"/raster is (pixel_size, baseline, countries).
3. `layer_analysis/router.py` → `helpers.py` → `helpers/GeometryCalculator.py` → **the core** (§2.3).
4. `tools/update-gfw-tmf/run.py` → where the rasters come from and why `==1` means deforestation.
5. Frontend: `context/DataContext.tsx` (the state) → `api/*.ts` (the contracts) → one full screen end to end.

### 4.6 A good first exercise (low risk, high learning)

Trace a single farm through the whole pipeline to internalize §2.2 and §2.3 — this touches the core paths without changing any behavior, so it's safe on day one:

1. Run the backend test suite (`pnpm test` in `apps/api`) and read `tests/modules/layer_analysis/test_helpers.py` to see the deforestation math exercised in isolation.
2. From Swagger (`http://localhost:8000/docs`), call `POST /farms/parse` with one farm, then feed its output into `POST /polygons_validation/validate` and `POST /layer_analysis/analyze`, watching how the payload changes at each step.
3. In the frontend, add a log (or breakpoint) in `context/DataContext.tsx` and follow the same farm across the three screens.

### 4.7 Gotchas (things that surprise newcomers)

- 🔴 **Deforestation analysis won't work without the Git LFS rasters.** git-lfs is not installed by default: install it, then run `git lfs install` and `git lfs pull` (see 4.0–4.1).
- 🔄 **Refreshing the browser wipes the whole flow** (state lives only in frontend memory), justifications included.
- 🧩 **Each frontend module can point to a different backend** (one env var per endpoint, all falling back to `NEXT_PUBLIC_API_URL`).
- 🤫 A `value: null` (or area `-1`) in the results means "could not be computed", not a crash.
- 🌐 **An in-app navigation to a literal path fails `pnpm test`.** Every `router.push` / `router.replace` to an internal page builds its path with `localizedPath(path, i18n.language)` (or the page's `locale`) from `utils/languageChange.ts`, so the page never leaves its language to the cookie. `utils/localizedNavigation.test.ts` scans `apps/web/src` and flags any `router.push("/…")` or ``router.replace(`/${locale}/…`)`` written by hand. A path the caller already built (a query change, `pathname`) is fine.
- 🛰️ **Some routing bugs only show in a production build.** `next dev` doesn't prefetch links, so prefetch and cookie bugs need `pnpm build` and `next start`. One of them is why `next.config.ts` sets `experimental.optimisticRouting: false`: the default locale has no prefix, so a one-segment Spanish path like `/documentation` looks like `/[locale]` to the client's route predictor, and after a switch from English to Spanish the browser prefetched `/documentation` without end (hundreds of requests a second). `config/nextConfig.test.ts` pins the flag; don't turn it back on, or upgrade Next, without counting the RSC requests after a language change in a production build.
- 🗂️ **The upload depends on the selected country.** The template, the required columns, the examples, the report's fields and the exports' columns all come from the country's upload fields (`GET /fields?country=`). A country without `fields.json` uses the default configuration, so testing only with the default misses what a configured country changes: see "Upload fields" in `docs/maps.md`.
- 📄 **Row 3 of an uploaded Excel is never read.** It is the template's example row, so the reader drops it by position, even when it is empty or holds a farm; the farms go from row 4. A test Excel with a farm on row 3 loses that farm (with a warning when its production date is valid), and one with an empty row 3 keeps every farm from row 4. See "In the template and the Excel reader" in `docs/maps.md`.
- 🔢 **Text numbers follow the page language.** On the Spanish page a text cell `3.50` is an error of its row ("en español los decimales se escriben con coma…"), and on the English page `3,50` is; a number cell is read as it is. The same file can pass in one language and fail in the other, so test an upload in both. `NUMBER_FORMATS` in `apps/web/src/utils/fieldValues.ts` must stay identical to the API's in `apps/api/app/utils/numbers.py`. See "In the template and the Excel reader" in `docs/maps.md`.
- 📍 **"Mi ubicación" needs HTTPS or `localhost`.** Over plain HTTP, such as a phone opening the dev server at `http://192.168.x.x:3000`, the browser refuses the position without asking, and the app says the permission is missing whatever the settings are. Try it on a phone in a deployed environment (its ingress only takes HTTPS). A `Permissions-Policy` header that blocks `geolocation` would break it the same way; Monbo sends none today.
- 🗣️ **In Spanish the unit is a "parcela", never a "finca".** The Spanish interface, the in-app methodology (`src/content/documentation/es/`), the template's coordinates header ("Coordenadas parcela") and the Spanish example files (`ejemplo-parcelas-*`) say "parcela", the EUDR's own Spanish word; English keeps "farm", and code identifiers (`farm`, `farmId`, `manualFarm`) don't change. `src/locales/locales.test.ts` fails on "finca" in any `es/` locale and `utils/documentation.test.ts` on "finca" in the Spanish documentation. On the methodology page, "polígono" / "polygon" is only the shape ("una parcela puede ser un polígono o un punto") or a name quoted from the app ("Validación de polígonos"), never the unit; the same test checks it in the summaries of the calculation and area sections, the calculation's main formulas and the area's headings. The rest of the app and the PDF report still say "polígono" for the unit in places ("Valida tus polígonos"). The Excel reader still accepts the old header "Coordenadas finca" (see "How farms come in" in `docs/architecture.md`).
- 🔠 **A font size off the scale fails `pnpm test`.** `config/typeScale.test.ts` scans every `fontSize` and `font:` shorthand in `apps/web/src` (except the PDF report in `utils/report/` and the tests) and accepts only the six sizes of `config/typeScale.ts`. Use `FONT_SIZE` or a theme variant; size an illustration with `width`/`height`, not `fontSize`.
- ⌨️ **A component with its own `outline` fails `pnpm test`.** `config/focusRing.test.tsx` scans `apps/web/src` (same exceptions as the font sizes) and names the file. Use the constants of `config/focusRing.ts` (see "Colors, fields and keyboard focus" in §3.3). The two exceptions are listed in the test: `StepCard.tsx`, where the card shows the ring for its button, and `CategoryForm.tsx`, where the outline marks the chosen color and not the focus.
- 🟢 **A dependency that needs a newer Node 24 than the floor fails `pnpm test`.** `config/nodeEngines.test.ts` reads the `engines.node` of every direct dependency installed in `apps/web/node_modules` and fails, naming the package and the release it needs, when one admits Node 24 only from a release above `engines.node` in `apps/web/package.json`, or doesn't admit Node 24 at all. When a Dependabot bump trips it, raise the floor (`>=24.m`) in the same PR, with the root `README.md` and §4.0. It parses only the shapes in use (`^M.m.p`, `>=M[.m[.p]]`, joined by `||`) and throws on any other, such as `24.x`, so extend the parser then. Transitive dependencies aren't checked.

### 4.8 Trying the layers admin locally

The admin is off unless the API has a session secret and a layers root in the per-country layout. To try it without touching the Git-tracked layers (flat layout), migrate a copy:

```bash
cd apps/api
uv run python -m app.modules.layers.migrate_countries --source app/maps --target .local-maps
```

It writes the per-country layout to `.local-maps` (ignored by Git), with each country's `categories.json` holding the Deforestación category and no `fields.json`, so every country starts with the default upload fields, and prints one passkey per country (EC, CO, CR): keep them in a password manager, not in a file. Put these settings in `apps/api/.env` and restart the backend:

```bash
MAPS_ROOT=.local-maps
ADMIN_SESSION_SECRET=<a random string of 32+ characters>
ADMIN_ALLOWED_ORIGIN=http://localhost:3000
```

Then open **`http://localhost:3000/admin`** and log in with one country's passkey: the admin only shows that country's layers, categories and upload fields (the **Layers**, **Categories** and **Fields** pages). Passkeys never go in `.env`; only their hashes, in `.local-maps/countries.json`. To add a country or get a new passkey, use `uv run python -m app.modules.admin.countries add|rotate <CC>` (see `docs/maps.md`). The frontend needs no extra setting (it calls `${NEXT_PUBLIC_API_URL}/admin`). `http://localhost:8000/health` shows which `mapsRoot` the API is using.

To test raster uploads, use a binary GeoTIFF (see the requirements in `docs/maps.md`). To start over, delete `.local-maps` and migrate again.

The **Usage** page (`/admin/usage`, in the admin sidebar) shows every country's figures, whatever the country you logged in with. It needs `USAGE_DIR=.usage` (ignored by Git) in `apps/api/.env`; without it the page says metrics aren't configured. Uploading farms or running an analysis in the public app records events there (see `docs/maps.md` for the folder's layout). A country selector ("All countries" by default) narrows the figures to one country and hides the per-country breakdown. "Download events (CSV)" saves the raw events of the range and country (`GET /admin/usage/events`), and "Download report (PDF)" builds a PDF of the figures on screen in the browser (`utils/report/usage/`).
