## Context

Triage: straight to propose. The QA gives the end state of each finding, every change is local to one component and its texts, and the files and tests are known.

Paths are under `apps/web/src/components/page/` unless they start with `apps/`.

- `admin/FieldRow.tsx:170-193` renders three `FieldSwitch` for every field. For a core field `admin/fieldRules.ts:29-38` locks them, and the reason is only in a tooltip and the accessible description. The API fixes a core field's flags: always enabled, always in the report, required or not by field (`apps/api/app/modules/layers/fields.py:160-168`).
- `admin/CategoryCard.tsx:191-200` writes "N capas · M publicadas: " followed by **all** the category's layers, hidden ones included. Lines 230-239 add one text per lock, each naming layers again through `describeLock` (`admin/categoryRules.ts:89-101`).
- `admin/CategoryForm.tsx:511-513` shows the polarity's lock.
- `admin/AdminUsagePageContent.tsx:482-484` renders the weekly card with a title alone.
- `territorialAnalysis/MapView.tsx:308-319` renders the slider with an `aria-label` and a value bubble that shows only while it is used.

## Goals / Non-Goals

**Goals:** each of the five places says what it shows and, when something is locked, what to do and where.

**Non-Goals:** those of the proposal.

## Decisions

**D1. A core field's state is text.** `FieldRow` sets `const fixed = field.kind === "core";` and, when true, renders one line in place of the three switches: `row:alwaysEnabled`, then `row:required` or the new `row:optional`, then `row:inReport` when `field.inReport`, joined with " · ". The kind decides, not the lock, so the row reads the same when the fields file can't be written (`FILE_LOCK`). The pencil stays, off, with its reason in the tooltip; the legend already explains "Fijo". `fieldRules.ts` doesn't change.
*Rejected:* dimming the switches more (still looks like a setting, and "Required" off on the ID still looks wrong); icons alone (need their own legend).

**D2. One link component.** The new `admin/AdminLayersLink.tsx` is a `next/link` to `localizedPath("/admin/layers", i18n.language)` with the text `admin:categories:locks:goToLayers`, styled like the back link of `AdminPageContainer.tsx:65-83`. It opens in the same tab: the admin session lives in `sessionStorage` (`apps/web/src/context/AdminSessionContext.tsx:19-20`), so a new tab could ask for the passkey again.

**D3. The card names each layer once.** It splits `layers` by `enabled` and writes "2 capas publicadas: A, B · 1 capa oculta: C", leaving out an empty group. The counts come from the category (`publishedLayerCount`, and `layerCount - publishedLayerCount`), as the locks' do. A group without names, because the layer list failed to load, shows its count alone. The keys `card:layers_*` and `card:published_*` become `card:publishedLayers_*` and `card:hiddenLayers_*`.

**D4. The card's locks say only what to do.** `locks:enabled` and `locks:delete` lose `{{layers}}`. One `AdminLayersLink` follows them when either shows.

| Key | es | en |
|---|---|---|
| `locks:enabled` | Oculta las capas publicadas para habilitar o deshabilitar esta categoría. | Hide the published layers to enable or disable this category. |
| `locks:delete` | Para eliminarla, mueve sus capas a otra categoría o elimínalas. | To delete it, move its layers to another category or delete them. |
| `locks:polarity` | No se puede cambiar mientras haya capas publicadas ({{layers}}): una parcela que hoy sale con observaciones podría salir sin ellas, y al revés. Oculta esas capas en Capas y vuelve a esta página. | It can't change while layers are published ({{layers}}): a farm that has findings today could come out without them, and the other way round. Hide those layers in Layers and come back to this page. |
| `locks:goToLayers` | Ir a capas | Go to layers |

**D5. The polarity's lock keeps the names**, because the editor lists the layers nowhere else. It says "could": a farm that is partly inside the layer can have findings under both polarities. It doesn't talk about published results: Monbo stores none, so only new analyses are affected. The link follows the text when the reason is published layers.

**D6. Definitions as visible text.** `Card` of `AdminUsagePageContent.tsx:287-314` doesn't change; the weekly card renders, above the chart, a `<dl>` with the chart's own series names as terms and `admin:usage:weekly:definitions:<metric>` as definitions. It sits outside `UsageWeeklyChart`, so it also shows when the chart has no data.

| Metric | es | en |
|---|---|---|
| `sessions` | Pestañas del navegador que usaron Monbo esa semana. La misma persona en dos pestañas cuenta dos veces. | Browser tabs that used Monbo that week. The same person in two tabs counts twice. |
| `analyses` | Análisis territoriales que terminaron bien. Una sesión puede hacer varios, así que puede haber más análisis que sesiones. | Territorial analyses that finished. One session can run several, so there can be more analyses than sessions. |
| `reportsDownloaded` | Descargas de reportes, en un PDF o en un ZIP. Cada descarga cuenta una vez. | Report downloads, as one PDF or as a ZIP. Each download counts once. |

*Rejected:* a tooltip, which touch screens and keyboards reach badly and which the QA would have to discover.

**D7. The slider's label is visible.** Over the slider, "Opacidad de la capa: 50%": the name in a `<span id={opacityLabelId}>`, and the percentage after it. The slider takes `aria-labelledby={opacityLabelId}`, so its accessible name stays exactly "Opacidad de la capa", and `getAriaValueText` gives the percentage, where a screen reader reads "0.5" today. The value bubble goes away, since the label shows the same number.

**D8. The link warns before losing changes** (asked by the user at plan approval). `AdminLayersLink` takes `confirmLeave?: boolean`; `CategoryForm` passes `formState.isDirty`, and the card passes nothing. With it, a plain click doesn't navigate: it opens a `BaseModal` (`apps/web/src/components/reusable/BaseModal.tsx`) that says the changes will be lost, with "Seguir editando", focused, and "Salir sin guardar", which pushes the layers page. A click with ⌘, Ctrl or Shift opens another tab and loses nothing, so it passes. Every edit has to mark the form dirty, so a `setValue` of the form needs `shouldDirty: true`.

| Key (`admin:categories:leave:`) | es | en |
|---|---|---|
| `title` | ¿Salir sin guardar? | Leave without saving? |
| `description` | Si vas a Capas ahora, se pierden los cambios que hiciste en esta categoría. | If you go to Layers now, the changes you made to this category are lost. |
| `stay` | Seguir editando | Keep editing |
| `leave` | Salir sin guardar | Leave without saving |

*Rejected:* warning on every exit. "Cancel" already says it discards, and guarding the sidebar and the browser's back button needs a navigation guard the App Router doesn't offer.

**API contract, data, auth, cross-stack wiring:** N/A, only web components and texts change. **Signal tracing:** N/A, the change adds no marker, state or verdict that another stage reads.

## Hazards by file

- `admin/FieldRow.tsx`: #274 moved the lock reasons out of the row's visible text. The new text is the state, not the reason. `AdminFieldsPageContent.test.tsx:97-116` expects the three switches of a core field and is rewritten.
- `admin/CategoryCard.tsx`: names come from admins, so texts with a name go through `AS_TEXT` or plain concatenation, never i18next's HTML escaping (`AdminCategoriesPageContent.test.tsx:291`).
- `admin/categoryRules.ts`: `describeLock`'s comment says every sentence names the layers; it must stop saying so.
- `admin/CategoryForm.tsx`: the link leaves the form, so unsaved edits are at risk (D8). A `setValue` without `shouldDirty` would leave the form clean after an edit and skip the warning.
- `admin/AdminUsagePageContent.tsx`: its test mocks `./UsageCharts` (`AdminUsagePageContent.test.tsx:15`), another reason for the definitions to live in the page.
- `territorialAnalysis/MapView.tsx`: #285 set the slider's focus ring, checked in `MapView.test.tsx:263-272`; it must stay green.
- `admin/AdminLayersLink.tsx` (new): a path without `localizedPath` drops the language (`apps/web/src/utils/localizedNavigation.test.ts`).
- `apps/web/src/locales/{es,en}/admin.json`: `locales.test.ts` fails on a key in only one language.

## Risks / Trade-offs

- [An admin with unsaved edits leaves by the sidebar and loses them] → as today; only the new link warns (D8).
- [A long list of layers in a card] → it wraps, as today, and is now shorter.
- [The legend grows by one line on a phone] → it folds already.
