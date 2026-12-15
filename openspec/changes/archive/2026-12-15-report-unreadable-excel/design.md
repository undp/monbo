## Context

Every Excel goes through `loadExcelFileFarmsData` (`apps/web/src/utils/excel.ts:889`), called by
`readExcelSource` and `attachExcel` (`apps/web/src/utils/uploadSources.ts:121` and `:234`). The hook
that calls them has a `try`/`finally` and no `catch`
(`components/page/uploadData/useUploadSources.ts`, `addSources`), so a rejection ends the reading
silently. A geo file doesn't have the problem: `readGeoSource` catches its request and lists the file
with the reason.

## Decisions

**D1. `readExcel` rejects when the parse throws.** The parse runs in a `FileReader` event, outside the
promise, so its exception has to be passed to `reject`.

**D2. A blank sheet throws `EmptyExcelError`.** Blank means no cell with text in the whole first sheet;
a 0-byte file also gets here, since SheetJS opens it as an empty sheet. A sheet with some text but no
header row isn't blank: its headers are read as none, so it reports every missing column.

**D3. The sources catch, as `readGeoSource` does.** One helper in `uploadSources.ts` reads the Excel
for both callers and turns any exception into the file's error: "empty" for `EmptyExcelError`,
"unreadable" for the rest, logged with `console.error`. The error is not a missing column, so the
block doesn't offer the template under it.
*Rejected:* a `catch` in the hook with a notice. The file would leave no trace in the list, and the
re-read after a country change goes through another path. *Rejected:* returning the error from
`loadExcelFileFarmsData`, whose result shape several tests and the exports' round trip pin.

## Failure modes

- A bug of ours inside the reader would read as "unreadable file". Better than silence, and the console
  keeps the cause.
- Reading the file again after a country change fails the same way and gives the same error.

## Hazards

- `utils/excel.ts`: row 3 is the example and is dropped by position (#275); the blank check looks at it
  too, so a template with only its header rows is not blank. Covered by a test.
- `utils/uploadSources.ts`: an Excel without coordinates is offered to option 3 only when it has rows
  (`hasNoCoordinates`), so a blank file must not be taken for one. Covered by a test.
- `locales/*/common.json`: parity test.

## API contract / data / signals

N/A: the change is in the browser and adds no signal.
