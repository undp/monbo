## Context

The PDF is rendered in a web worker. The data path is the one the country alerts already follow,
which this change copies:

1. `ReportProvider` builds a `Selection` from `DataContext` (`context/ReportContext.tsx:231-286`).
   Its `key` (`:251-261`) identifies what a render is reused for (it includes `countryAlerts` at
   `:259` and the run at `:260`); its `imagesKey` (`:243-250`) only what the images depend on.
2. The request to the worker carries `countryAlerts: s.countryAlerts` (`:326`, `:358`), and a large
   report's ZIP start carries it too (`:406`).
3. `ReportPdfRequest` and the ZIP `start` command declare it
   (`workers/reportPdfProtocol.ts:31`, `:49`).
4. The worker passes it to `ReportDocument` (`workers/reportPdf.worker.tsx:84`, `:98`, `:124`,
   `:147`, `:168`, `:203`).
5. `ReportDocument` gives each farm's sheet its own alert
   (`utils/report.tsx:152`: `countryAlert={countryAlertOf(countryAlerts, farm.id)}`).
6. `FarmSheetPage` (`utils/report/sections.tsx:386`) prints the sheet; its last element before the
   footer is the category cards, then `<Footer t={t} runId={runId} />` (`:593`).

## Goals / Non-Goals

**Goals:**
- Print the comment on its farm's sheet in every PDF shape.
- Keep a report without comments identical, so the EUDR acceptance cases stay green unchanged.

**Non-Goals:**
- Cover, methodology or map pages; the per-farm GeoJSON link; the report page's polygon list.

## Decisions

### D1. Only the ticked farms' comments travel

The `Selection` gets `comments: ResultComments`, picked from `DataContext.resultComments` for
`selectedFarms` only (a small `pick` over their IDs, sorted keys for a stable key). It joins `key`
right after `countryAlerts` (`comments, // a comment prints on its farm's sheet`), not
`imagesKey`. The worker requests and the ZIP start get `comments: s.comments`.

Alternatives rejected:
- *Send every comment.* An unticked farm's comment would make the preview stale for nothing.
- *Put the comment on each `FarmData` in `selectedFarms`.* `FarmData` is the API's type (see
  `add-result-comments` D1), and `selectedFarms` is a copy made when the report page seeds, so it
  would go stale when a comment changes.

### D2. Protocol and worker

`ReportPdfRequest.comments: ResultComments` and the ZIP `start` command's `comments:
ResultComments` (a plain object: structured-cloneable). The worker's `renderDocument` params and
its ZIP job state carry `comments` and pass `comments={params.comments}` to `ReportDocument`.

### D3. `ReportDocument` and `FarmSheetPage`

`ReportDocument` takes `comments?: ResultComments` (default `{}`) and passes
`comment={comments[farm.id] ?? null}` to `FarmSheetPage`, which takes `comment?: string | null`
and renders, after the category cards and before the footer:

```tsx
{!!comment && (
  <View style={styles.card} wrap={false}>
    <Text style={styles.sectionTitleText}>{t("reportGeneration:farmSheet:comment")}</Text>
    <Text style={styles.bodyText}>{comment}</Text>
  </View>
)}
```

Both styles exist (`utils/report/styles.ts:147`, `:176`, `:201`), so `styles.ts` does not change.
React-pdf's `Text` keeps `\n` as a line break.

### D4. Texts

`reportGeneration:farmSheet.comment`: "Comentario" / "Comment".

## Data shape

`ResultComments` (`Record<string, string>`, from `add-result-comments`), restricted to the ticked
farms, in the `Selection`, the worker request and the ZIP start.

## API contract

N/A: no route; the worker protocol is internal to the web.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `context/ReportContext.tsx` | A value the PDF prints but the `key` omits lets a pre-rendered or previewed PDF be reused after it changed | `:251-261`; spec "A changed choice leaves the preview stale"; tests `ReportContext.test.tsx:262`, `:306` |
| `context/ReportContext.tsx` | Adding it to `imagesKey` instead would refetch every image on a comment change | `:243-250`; test `ReportContext.test.tsx:479` |
| `context/ReportContext.tsx` | The large report's ZIP is built with its own `start` command; forgetting it there prints no comment in a ZIP | `:400-408`; test `ReportContext.test.tsx:245` |
| `workers/reportPdfProtocol.ts` | Everything sent to the worker must be structured-cloneable | `:12-14` |
| `workers/reportPdf.worker.tsx` | Two render paths (request and ZIP job); each must pass the comments | `:114-126`, `:193-205`; test `reportPdf.worker.test.tsx:137` |
| `utils/report.tsx` | Must give each sheet its own farm's comment, never another's | `:142-153` |
| `utils/report/sections.tsx` | The sheet was redesigned to fit one A4 page (PR #231); a breakable card would split across pages | `:549-591` (`wrap={false}` on each category card at `:564`); PR #231 |
| `utils/report/sections.tsx` | EUDR acceptance pins what the sheets print for the 10 farms (PR #225); any output change without comments fails it | `src/utils/reportAcceptance.test.tsx` |
| `locales/*/reportGeneration.json` | A key in one locale only fails `locales.test.ts` | `CLAUDE.md` Testing |

## Signal tracing

N/A: no pipeline signal.

## Risks / Trade-offs

- [A long comment with many categories pushes the card to a second page] → `wrap={false}` moves
  the whole card to the next page under the fixed header and footer; the text is never cut.
- [Characters Roboto lacks (emoji) print as blanks] → Accepted; the fonts already limit every
  other user text (producer, documents) the same way.

## Open Questions

None.
