## Context

- `AdminUsagePageContent` (`apps/web/src/components/page/admin/AdminUsagePageContent.tsx`)
  keeps the range in `preset`/`custom` state (`:78-79`) and the last answer in
  `loaded`, tagged with the range it answered (`:72`, `:80`). The figures shown are
  `loaded` only while `loaded.range === rangeKey` (`:88-90`), so a stale answer is
  never shown for a new range. The effect (`:92-111`) calls
  `withToken((token) => getAdminUsage(token, from, to))` and maps a 503 to
  `notConfigured` (`:103-104`).
- The filter row (`:142-182`) holds the presets (`ToggleButtonGroup`) and the custom
  dates. Alerts and the spinner follow (`:184-195`), then `UsageReportView`
  (`:196-203`).
- `UsageReportView` (`:339`) renders the tiles, the "shares" `Card` with
  `CountryShares` (`:411-413`), the funnel and outcomes, the weekly chart (`:433-435`)
  and the per-country table `Card` (`:437-...`). `Card` is a `section` with
  `aria-label={title}` (`:254`).
- `getAdminUsage(token, from, to)` (`apps/web/src/api/adminUsage.ts:9-10`) goes
  through the shared `request` helper (`apps/web/src/api/adminLayers.ts:38-54`),
  which always parses JSON and throws `AdminApiError` built by `toError` (`:22-35`).
- `withToken` (`apps/web/src/context/AdminSessionContext.tsx:109-...`) signs out on a
  missing session and throws `AdminApiError(401)`.
- `countryName(code)` (`AdminUsagePageContent.tsx:131-134`) already maps `unknown`
  and codes to names in the UI language.
- The page test (`AdminUsagePageContent.test.tsx`) mocks `@/api/adminUsage`
  (`:10`) and `./UsageCharts` (`:12`), and provides `AdminSessionContext` with
  `withToken: (call) => call("token")` (`:100-105`).

## Goals / Non-Goals

**Goals:** pick one country or all; download the raw events for what is on screen.

**Non-Goals:** see proposal.md.

## Decisions

### D1. The country is part of the load key

New state `const [country, setCountry] = useState<string | null>(null)`. The key
becomes `const queryKey = \`${range.from}/${range.to}/${country ?? ""}\`;` and
replaces `rangeKey` in `LoadedRange` (rename the field to `key`), in `load`, and in
the effect's dependencies; the effect passes `country` to `getAdminUsage`. This keeps
the existing guarantee: an answer for another country is never shown.

- *Rejected: filter the loaded "all countries" report in the browser.* The weekly
  chart, the sparklines and the distinct sessions are not per country in the
  response (see the API change's design D1).

### D2. The selector's options

`const [countryOptions, setCountryOptions] = useState<string[]>([])`, set to
`report.countries` whenever a report loads (so the options don't empty while the
next range loads). The options shown are `countryOptions`, plus the selected country
when it's not among them (spec: "the selected country SHALL stay selected"). Each is
labelled with `countryName(code)`. The first option is "All countries", with the
value `""` mapped to `null`.

It is an MUI `TextField` with `select`, `size="small"` and
`label={t("admin:usage:country:label")}`, after the range controls in the filter
row. It is not disabled while loading: picking again just changes the key.

### D3. Hide the breakdown under a filter

`UsageReportView` gets `showCountryBreakdown: boolean` (`country === null`); the
shares `Card` and the country table `Card` render only when it's true.

### D4. Events download: `UsageDownloads`

New `apps/web/src/components/page/admin/UsageDownloads.tsx`:

```tsx
export const usageEventsFileName = (from: string, to: string, country: string | null) =>
  `monbo-usage-events_${from}_${to}${country ? `_${country}` : ""}.csv`;

export const UsageDownloads: React.FC<{
  from: string; to: string; country: string | null; disabled: boolean;
}>
```

It renders an outlined `Button` with a download icon, "Download events (CSV)". On
click: `setDownloading(true)`, `withToken((token) => downloadAdminUsageEvents(token,
from, to, country))`, `saveAs(blob, usageEventsFileName(from, to, country))`
(`file-saver`, already a dependency and used by `hooks/useReportDownload.tsx:3`); on
error, an `Alert severity="error"` with `admin:usage:downloads:eventsError` under
the row; `finally` `setDownloading(false)`. The button is disabled while
`disabled || downloading`. The page places it at the end of the filter row
(`marginLeft: "auto"`) and passes `disabled={!validRange || load.state === "notConfigured"}`.
The next change of the batch adds the PDF button to this component.

The web names the file itself so it doesn't depend on reading `Content-Disposition`
across origins (the admin API is cross-origin; CORS would have to expose it).

### D5. API client

- `apps/web/src/api/adminLayers.ts`: add `requestBlob(path, { token })` beside
  `request`, same `fetch` and `toError`, returning `response.blob()`.
- `apps/web/src/api/adminUsage.ts`: a `usageQuery(from, to, country)` helper that
  builds `URLSearchParams` with `country` only when not null;
  `getAdminUsage(token, from, to, country: string | null = null)` and
  `downloadAdminUsageEvents(token, from, to, country)` →
  `requestBlob(\`/usage/events?${usageQuery(...)}\`, { token })`.

### D6. Copy (both locales, `admin.json` → `usage`)

| Key | es | en |
|---|---|---|
| `country.label` | País | Country |
| `country.all` | Todos los países | All countries |
| `downloads.events` | Descargar eventos (CSV) | Download events (CSV) |
| `downloads.eventsError` | No se pudieron descargar los eventos. Intenta de nuevo. | The events couldn't be downloaded. Try again. |

Spanish is neutral with tú (CLAUDE.md, web conventions). Text sizes only from
`config/typeScale.ts` (the new component sets no `fontSize`).

## API contract

N/A here: consumes the routes defined by `usage-country-filter-and-events-api`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/admin/AdminUsagePageContent.tsx` | A load key without the country would show one country's figures under another's name after a quick change. | `:88-90`, `:92-111`; restyled in #151 and #208 |
| `components/page/admin/AdminUsagePageContent.test.tsx` | Asserts `getAdminUsage` called with exactly `("token", from, to)`; it gains a fourth argument. | `:174`, `:204` |
| `api/adminLayers.ts` | `request` is shared by every admin client; changing it instead of adding a sibling risks every admin page. | `:37-54` |
| `api/adminUsage.ts` | None known. | — |
| `components/page/admin/UsageDownloads.tsx` (new) | A `fontSize` off the type scale fails `typeScale.test.ts`. | `config/typeScale.test.ts:9` |
| `locales/{es,en}/admin.json` | A key in one locale only fails translation parity. | `src/locales/locales.test.ts` |

## Signal tracing

N/A: no signal between stages.

## Risks / Trade-offs

- [Large CSV held as a Blob in memory] → Bounded by 366 days of events; same as any
  file download.
- [A country with events only in other ranges disappears from the options] → The
  selected one is always kept (D2).
