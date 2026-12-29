## Why

On a phone, "Descargar" saves the report's PDF to the device's files, and the user then has to find it to send it by WhatsApp or e-mail. Phones offer a system share sheet that sends a file straight to an app. The report page can hand it the same PDF it downloads.

## What Changes

- On a touch screen, the "Formato" modal offers a secondary "Compartir" button beside "Descargar" when the chosen card is a single PDF ("Un PDF con todo" or "Un PDF") and the browser can share that file.
- The modal prepares the complete report when it opens, reusing the background pre-render. While it isn't ready, the button reads "Preparando…" and is disabled, because the browser only allows a share started directly by a tap.
- A completed share closes the modal and sends the `report_shared` usage event (added by change `report-shared-usage-event`). Closing the share sheet does nothing. A failure shows a message and sends the event with outcome `error`.

## Non-goals

- Sharing the ZIP of one PDF per polygon, a large report or the GeoJSON. Phone browsers don't reliably accept those types, and the user asked for the PDF.
- Sharing on computers: the button only appears on touch screens, by the user's decision.
- Sharing from anywhere other than the download modal (stage 2's downloads, the preview).
- Any API change: the event's contract belongs to `report-shared-usage-event`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-generation`: the "Formato" modal may have a second action on touch screens, and a new requirement defines sharing the PDF.

## Impact

- Web only: `components/page/reportGeneration/DownloadFormatModal.tsx`, a new hook `hooks/useReportShare.tsx`, `hooks/useReportDownload.tsx` (exports the PDF's file name), `locales/{es,en}/reportGeneration.json`, `locales/{es,en}/common.json`, and tests.
- Depends on `report-shared-usage-event` (the generated `BrowserEventBody` type must allow `report_shared`).
- Privacy: the PDF may carry the justifications (`resultComments`), as the download does. Sharing hands the file to the target the user picks on the device. No API request carries it, and the event holds only the farm count, so the CLAUDE.md invariant holds.
