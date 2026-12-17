## Context

Three items of the design review of 2026-11-27 (items 4, 5 and 7 of the feedback). Each one is
local to one component:

- **Download (item 4).** `DownloadButton` (`apps/web/src/components/reusable/DownloadButton.tsx:53-68`)
  is an outlined `Button` with a download `startIcon`, a chevron `endIcon` and the text
  `t("common:download")` (`:67`). It is used only by the two results pages'
  `DownloadPageData` (`components/page/polygonsValidation/DownloadPageData.tsx:90` and
  `components/page/territorialAnalysis/DownloadPageData.tsx:104`). The report page's "Descargar"
  is a different button (`components/page/reportGeneration/ReportActions.tsx:77-85`) and keeps its
  text. The spec says "a button that opens a menu of formats SHALL say what it does in its text"
  (`openspec/specs/interface-style/spec.md:50`), so the spec changes with it.
- **Counter chip (item 5).** `NoObservationsCounterChip`
  (`components/page/territorialAnalysis/NoObservationsCounterChip.tsx:42-56`) is a green `Chip`
  whose `icon` is a `LayerCategoryIcon` with `sx={{ fontSize: 14, "&&": { color: "white" } }}`
  (`:47`). MUI's Chip colours its icon from the chip root with a `& .MuiChip-icon` rule when the
  icon's colour equals the chip's (`node_modules/@mui/material/Chip/Chip.js:186-192`, grey for the
  `default` colour). Both selectors weigh two classes, so the one inserted last wins. When a chip
  with a different `sx` renders after another counter chip (the closed layer selector passes
  `sx={{ marginLeft: 2 }}`, `ResultsMapSelector.tsx:84-90`), its root class is inserted after the
  icon's cached class and the icon turns grey. Reproduced in jsdom during planning: two chips, the
  second with `sx={{ marginLeft: 2 }}`, give `rgb(97, 97, 97)` for the second icon; with
  `"& .MuiChip-icon": { color: "inherit" }` in the chip's `sx` both are `rgb(255, 255, 255)`.
- **Tooltip (item 7).** `CategoryResultIcon` (`components/page/reportGeneration/ReportFarmList.tsx:37-89`)
  builds `findings` as `"<short label> <text>"` strings (`:46-50`) and shows them joined with
  " · " under the category name (`:55-64`). The same strings, joined with ", ", are the icon's
  accessible name (`:69-74`), which `ReportPageContent.test.tsx:176-182` pins.

## Goals / Non-Goals

**Goals:**
- The stage 1 and 2 download is an icon-only button named "Descargar"/"Download", with a tooltip.
- The counter chip's icon is white wherever the chip renders.
- The report tooltip reads as a two-column table, one row per layer.

**Non-Goals:**
- The report's "Descargar", "Cambiar capas", or any other button's look.
- The chip's colours, label or tooltip; the tooltip's content or the icon's accessible name.

## Decisions

1. **Icon-only `DownloadButton`, same outlined frame.** The `Button` keeps `variant="outlined"`,
   its `id`, `aria-controls`, `aria-haspopup`, `aria-expanded`, `disabled={isLoading}` and the
   menu. Its content becomes only the icon:
   `{isLoading ? <CircularProgress size={18} color="inherit" /> : <DownloadRoundedIcon />}`, with
   no `startIcon` and no `endIcon`. It is square: `width: PAGE_ACTION_HEIGHT`,
   `minWidth: 0`, `padding: 0`, `height: PAGE_ACTION_HEIGHT`, `flexShrink: 0`. The label is read
   once, `const label = t("common:download");`, and set as `aria-label={label}` on the button and
   as `title={label}` of a MUI `Tooltip` with `describeChild` around it. The tooltip wraps a
   `<span>` (`display: "inline-flex"`) holding the button, because MUI's `Tooltip` gets no events
   from a disabled button (the button is disabled while a format downloads). `describeChild` keeps
   the tooltip from also setting `aria-label` on that `<span>`: the button's own `aria-label` is
   its only name.
   - Rejected: an `IconButton`. It has no outlined variant, so it would not match "Cambiar capas"
     beside it, and the menu's `aria-labelledby` (`:75`) already points to the button's id.
   - Rejected: keeping the chevron. The feedback asked for the icon only; `aria-haspopup` already
     tells assistive technology it opens a menu.
2. **The chip colours its own icon.** In the green branch, the `Chip`'s `sx` gets
   `"& .MuiChip-icon": { color: "inherit", fontSize: 14 },` next to `backgroundColor` and
   `color: "white"`, before `...sx`. The icon's `sx` drops `"&&": { color: "white" }` and
   `fontSize: 14` (both move to the chip). A rule inside the chip root's own class comes after
   MUI's variant rule for the same selector in that class, so it wins whatever the insertion order
   of other classes.
   - Rejected: `color="success"` on the `Chip`. It also changes the label colour and the hover and
     focus colours through the palette's `contrastText`, which this change doesn't want to touch.
   - Rejected: a stronger selector on the icon (`"&&&"`). It still depends on specificity games
     against a rule MUI may change.
3. **Tooltip as a description list.** `CategoryResultIcon` builds
   `rows = layers.map(({ layer, value }) => ({ key: layer.id, label: layerLabel(layer, "short"), text }))`
   with `text` computed as today (`:47-48`). The tooltip's `title` becomes the category name in a
   `strong` (block) followed by a `Box component="dl"` laid out as a two-column grid
   (`gridTemplateColumns: "auto 1fr"`, `columnGap: 1.5`, `rowGap: 0.25`, `margin: 0`), with one
   `Box component="dt"` (the short label, `fontWeight: 600`) and one `Box component="dd"` (the
   text, `margin: 0`) per row. The accessible name keeps `findings` as today, built from the same
   rows as `` `${label} ${text}` `` and joined with ", ", so it does not change.
   - Rejected: a MUI `Table` inside the tooltip. A table in a tooltip is heavy for screen readers
     and the tooltip is a description, which `dl` names (`term` / `definition` roles).

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/reusable/DownloadButton.tsx` | A `Tooltip` around a disabled `Button` logs a MUI warning and never opens; the button is disabled while a format downloads. | `DownloadButton.tsx:56` (`disabled={isLoading}`); last changed in #160 (v2 look). |
| `components/reusable/DownloadButton.test.tsx` | Its "is named by its text" cases (`:23-29`) keep passing through `aria-label`, so they no longer prove the text is gone. | `DownloadButton.test.tsx:23-29`. |
| `components/page/territorialAnalysis/NoObservationsCounterChip.tsx` | Fixing only the icon's `sx` keeps the result order-dependent: it only fails when another chip class is inserted later, so a one-chip test stays green on the bug. | `Chip.js:186-192`; `ResultsMapSelector.tsx:84-90`; reproduced in jsdom during planning (see Context). Last changed in 2ec53d4 (theme colours). |
| `components/page/territorialAnalysis/NoObservationsCounterChip.test.tsx` | The no-data tests read the chip root's colours (`:23-38`); they must stay as they are. | `NoObservationsCounterChip.test.tsx:23-38`. |
| `components/page/reportGeneration/ReportFarmList.tsx` | The rows are virtualized at a fixed `FARM_ROW_HEIGHT` (`:29`); a tooltip is portalled, so it can't change a row's height, but the icon's accessible name is pinned by a test and must not change. | `ReportFarmList.tsx:29`, `:69-74`; `ReportPageContent.test.tsx:176-182`. Last changed in #149. |
| `components/page/reportGeneration/ReportPageContent.test.tsx` | Its tooltip assertion (`:187`) expects the " · " line; it is the one to rewrite, the others stay. | `ReportPageContent.test.tsx:184-189`. |

## Contracts and wiring

- API contract: N/A — no route, request or response changes; web components only.
- Data shape: N/A — no state or stored data changes.
- Cross-stack wiring: N/A — nothing crosses to the API or infra.
- i18n: N/A — no new keys; `common:download` already exists in both locales
  (`locales/es/common.json:28`, `locales/en/common.json:28`).
- Signal tracing: N/A — the change introduces no marker, state or verdict for another stage.

## Risks / Trade-offs

- [An icon-only download is less discoverable] → The tooltip shows "Descargar" on hover and focus,
  the icon is the platform's download glyph, and the button keeps its outlined frame next to
  "Cambiar capas".
- [jsdom doesn't lay out] → The chip test reads computed colours, which jsdom does resolve from
  emotion's style tags (proven during planning); the tooltip test reads roles, not layout.
