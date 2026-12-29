## Context

`DownloadFormatModal` (`apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx`) builds its options from `isLarge` and the selection (`pdfOptions`, lines 106-111). It resolves the chosen `option` (lines 112-116) and renders one `BaseModal` action, "Descargar" (lines 211-219). `BaseModal` accepts any node as `actions` (`components/reusable/BaseModal.tsx:18,57`). The PDF download goes through `useReportDownload().downloadCompleteReport`, which calls `getCompleteReport()` and saves the blob as `COMPLETE_REPORT_FILE_NAME = "monbo-report.pdf"` (`hooks/useReportDownload.tsx:13,65-81`). The hook ignores `ReportPdfWorkerTerminatedError` and turns a `MapLayerChangedError` into `invalidateAnalysis()` (lines 71-72).

`ReportContext.getCompleteReport` (`context/ReportContext.tsx:641-649`) returns the background pre-render's promise for the current choice (finished or not), or starts a new render. It rejects for a large report and without a selection. `useTouchScreen` (`hooks/useTouchScreen.ts:4-5`) answers `(hover: none) and (pointer: coarse)`. Usage events go through `sendUsageEvent(event, country)` (`api/usageEvents.ts:15`), which never throws.

The Web Share API (`navigator.share({ files })`, guarded by `navigator.canShare({ files })`) needs **transient user activation**: the call must happen inside the tap's handler. A share started after waiting on a render is rejected with `NotAllowedError`, and Safari is the strictest browser here. So the file must exist **before** the tap.

## Goals / Non-Goals

**Goals:** share the complete PDF from the modal on touch screens, reliably within the activation window, with the same file and name as the download.

**Non-Goals:** sharing ZIPs, large reports or GeoJSON; sharing on computers; a share outside the modal.

## Decisions

### D1. A hook, `useReportShare({ enabled })`, owns preparation and sharing

New file `apps/web/src/hooks/useReportShare.tsx`:

```ts
type ShareStatus = "off" | "preparing" | "ready";
export const useReportShare = ({ enabled, onShared }: { enabled: boolean; onShared: () => void }):
  { status: ShareStatus; share: () => void }
```

- `off` unless `enabled`, `typeof navigator.share === "function"` and `typeof navigator.canShare === "function"`. Then it never calls `getCompleteReport`.
- When on, an effect (deps: `enabled`, `getCompleteReport`) sets `preparing` and awaits `getCompleteReport()`. It builds `const file = new File([blob], COMPLETE_REPORT_FILE_NAME, { type: "application/pdf" });` and sets `ready` (keeping the file in a ref or state) when `navigator.canShare({ files: [file] })` is true, otherwise `off`. An `active` flag drops results after cleanup. `getCompleteReport` changes identity when the selection changes (`useCallback([selection, render])`), so a new choice prepares a new file.
- Preparation errors: `ReportPdfWorkerTerminatedError` → `off`, silently. `MapLayerChangedError` → `invalidateAnalysis()` from `DataContext`, as the download does. Anything else → `off`, silently: the download path renders again and shows its own error. A share button that errors before it is pressed would be noise.
- `share()` calls `navigator.share({ files: [file] })` **synchronously**: nothing awaits before the call. It chains `.then` to send `{ type: "report_shared", outcome: "ok", farms: selectedFarms.length }` and call `onShared`, and `.catch` to ignore `error?.name === "AbortError"`. Any other error calls `openSnackbar({ message: t("common:snackbarAlerts:errorSharingReport"), type: "error" })` and sends outcome `error`. The country comes from `DataContext.selectedCountry`, as in `useReportDownload` (`useReportDownload.tsx:18-37`).
- `COMPLETE_REPORT_FILE_NAME` is exported from `useReportDownload.tsx` and imported here, so the shared and the downloaded file keep one name ("Report downloads are named for Monbo").

*Alternative rejected:* rendering on the tap and then sharing. It fails the activation window whenever the pre-render isn't finished. *Alternative rejected:* a two-tap flow ("Preparar" then "Compartir"). The pre-render usually makes the file ready before the user even opens the modal, so a disabled "Preparando…" state is enough.

### D2. The modal decides `enabled`; the hook checks the browser

In `DownloadFormatModal`: `const touch = useTouchScreen();` and `const shareEnabled = isOpen && touch && (option === "single" || option === "combined");`. A large report never has those options (`pdfOptions` is `["separated"]`), so `getCompleteReport` never rejects for being large. `onShared` is `handleClose`.

`actions` becomes two buttons. A text button "Compartir" with a share icon (`IosShareRoundedIcon` from `@mui/icons-material`) is rendered only when `status !== "off"`, disabled and labelled "Preparando…" while `preparing`, and also disabled while `isDownloading`. Then the existing contained "Descargar". The theme's button styles apply (blue for actions, `config/focusRing.ts` focus; no `outline`), and only "Descargar" is contained, so the footer keeps one primary button.

### D3. Copy

- `reportGeneration:downloadFormatModal.share`: "Compartir" / "Share"
- `reportGeneration:downloadFormatModal.preparing`: "Preparando…" / "Preparing…"
- `common:snackbarAlerts:errorSharingReport`: "No se pudo compartir el reporte" / "The report couldn't be shared"

### API contract

N/A: no route changes here. The event's contract is `report-shared-usage-event`'s. The web's `UsageEvent` type (`api/usageEvents.ts:8`) comes from the regenerated `schema.d.ts`.

### Data shape

N/A: no stored data. The event body is `{ type: "report_shared", outcome, farms, session, country }`.

### Cross-stack wiring

`useReportShare` → `sendUsageEvent` → `POST /events` (accepted after `report-shared-usage-event`). Tests mock `@/api/usageEvents`, never `fetch`.

## Signal trace: `report_shared` (web side)

- **Emitter:** `useReportShare.share()`, after `navigator.share` resolves (`ok`) or rejects with a non-abort error (`error`).
- **Consumer:** `POST /events` → `DaySummary.add` → `reports.shared` / `shareErrors` on `/admin/usage` (change `report-shared-usage-event`).
- **State change:** none in the web beyond closing the modal on `ok`. API counters as in that change.
- **External record:** the event line under `USAGE_DIR`, and the "compartidos" figure on `/admin/usage`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/reportGeneration/DownloadFormatModal.tsx` | The single-list dialog's radio group uses one Tab stop and arrow keys. A new button must not join the radiogroup or break `onKeyDown`. `onAfterClose` resets `isGeoJson`, and share state must not survive a close (the hook goes `off` with `isOpen` false). | `onKeyDown` at line 184, the radiogroup at line 222, `onAfterClose` at line 207; PR #283 introduced the single-list dialog |
| `hooks/useReportShare.tsx` (new) | Any `await` before `navigator.share` loses the user activation, and Safari then rejects with `NotAllowedError`. An unguarded `navigator.canShare` crashes Firefox and desktop browsers without it. | Web Share API Level 2; design D1 |
| `hooks/useReportDownload.tsx` | Only exports the constant. Renaming or duplicating it would break "Report downloads are named for Monbo" (D1 of undp/monbo#172). | `useReportDownload.tsx:11-13` |
| `context/ReportContext.tsx` | Not touched. `getCompleteReport` rejects for large reports and without a selection, which D2's gate avoids. It returns the cached promise, so preparing never starts a second render. | `ReportContext.tsx:641-649` |
| `components/page/reportGeneration/DownloadFormatModal.test.tsx` | Existing tests don't mock the new hook. With a real hook and a `getCompleteReport: vi.fn()` that returns `undefined`, the effect would crash, so the test mocks `@/hooks/useReportShare` by default. | Lines 22-23 (hook mocks), the `getCompleteReport: vi.fn()` in its `ReportContext` value |
| `locales/{es,en}/reportGeneration.json`, `common.json` | Keys must exist in both locales. | CLAUDE.md "Translation parity" |

## Risks / Trade-offs

- [The pre-render isn't finished, so the button stays "Preparando…" for seconds] → The download keeps working meanwhile. The spec states the disabled state.
- [`canShare` answers true but the target app rejects the PDF] → It counts as a failure, with a message and an `error` event.
- [A user on a touch laptop gets "Compartir"] → It is accepted: `useTouchScreen` is the repo's rule for touch wording (CLAUDE.md, "click wording follows `useTouchScreen`").
- [Preparing on open renders the report even if the user then downloads the ZIP] → The render is the same cached pre-render the download reuses. The extra cost appears only when no preview ran first, and only on touch screens.
- [The activation window can't be tested in jsdom] → The tests assert that `navigator.share` is called before `share()` returns (no await). A manual check on an iPhone (Safari) and an Android (Chrome) goes in the PR's manual steps.

## Migration Plan

Ship after or with `report-shared-usage-event`, in the same batch. Rollback: revert. No data.

## Open Questions

None.
