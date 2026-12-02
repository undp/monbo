Every tripwire names its mutant for `falsify.mjs` (`--find` / `--replace`, on the
post-change tree). A **fix tripwire** must be seen red on the pre-change tree before its
fix is applied; a **regression guard** is green pre-change and is falsified by its mutant.
Run the web commands from `apps/web`. Groups 1, 2 and 3 write disjoint files.
Depends on the archived change `usage-country-filter-and-events-api` (its `schema.d.ts`).

## 1. API client

Files: apps/web/src/api/adminLayers.ts, apps/web/src/api/adminUsage.ts, apps/web/src/api/adminUsage.test.ts

- [x] 1.1 Tripwires first in a new `src/api/adminUsage.test.ts` (API-client tests stub `fetch` with `vi.stubGlobal`, as `src/api/usageEvents.test.ts:7-8` does; restore it after each test). Observe red pre-change:
  - `getAdminUsage("t", "2026-11-01", "2026-11-30")` requests `<ADMIN_API_URL>/usage?from=2026-11-01&to=2026-11-30` (no `country`) with `Authorization: Bearer t`; with `"PE"` the URL adds `&country=PE`. Mutant: `--find 'if (country !== null) params.set("country", country);' --replace ''`.
  - `downloadAdminUsageEvents("t", from, to, "CR")` requests `/usage/events?from=…&to=…&country=CR` with the bearer and resolves to the response's `Blob`; a 503 response rejects with an `AdminApiError` of status 503. Mutant: `--find "return response.blob();" --replace "return response.json();"`.
- [x] 1.2 Implement design D5: `requestBlob` in `adminLayers.ts` beside `request` (keep `request` unchanged; the literal `return response.blob();`), and in `adminUsage.ts` the `usageQuery` helper with the literal `if (country !== null) params.set("country", country);`, `getAdminUsage(token, from, to, country: string | null = null)` and `downloadAdminUsageEvents`. Update the doc comments.

## 2. Downloads component

Files: apps/web/src/components/page/admin/UsageDownloads.tsx, apps/web/src/components/page/admin/UsageDownloads.test.tsx

- [x] 2.1 Tripwires first in `UsageDownloads.test.tsx` (mock `@/api/adminUsage` and `file-saver`; provide `AdminSessionContext` with `withToken: (call) => call("token")` and `I18nextProvider` with `createTestI18n` as the page test does). Observe red pre-change (component missing):
  - `usageEventsFileName("2026-11-01", "2026-11-30", null)` is `monbo-usage-events_2026-11-01_2026-11-30.csv`, and with `"PE"` ends `_PE.csv`. Mutant: `--find '${country ? \`_${country}\` : ""}' --replace ''`.
  - Clicking "Download events (CSV)" calls `downloadAdminUsageEvents("token", from, to, "PE")` and `saveAs(blob, "monbo-usage-events_…_PE.csv")`. Mutant: `--find "saveAs(blob, usageEventsFileName(from, to, country));" --replace ""`.
  - A rejected download shows the `eventsError` alert, does not call `saveAs`, and the button is enabled again. Mutant: `--find "setDownloading(false);" --replace ""`.
  - `disabled` disables the button; while a download is pending the button is disabled (second click does not call the API twice).
- [x] 2.2 Implement design D4 in `UsageDownloads.tsx`, keeping the literals above. No `fontSize` (type scale).

## 3. Page: selector, breakdown, downloads; copy

Files: apps/web/src/components/page/admin/AdminUsagePageContent.tsx, apps/web/src/components/page/admin/AdminUsagePageContent.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 3.1 Add the keys of design D6 to both `admin.json` files under `usage`.
- [x] 3.2 Tripwires first in `AdminUsagePageContent.test.tsx` (add `downloadAdminUsageEvents: vi.fn()` to the `@/api/adminUsage` mock; give the `report()` fixture `country` and `countries`). Observe red pre-change:
  - The selector, labelled "Country", starts on "All countries" and lists the countries of `countries` by name ("Peru", "Unknown country" for `unknown`).
  - Picking "Peru" calls `getAdminUsage("token", from, to, "PE")`; the "Country shares" section and the countries table are gone; the tiles show the mocked PE report. Mutants: `--find 'const queryKey = \`${range.from}/${range.to}/${country ?? ""}\`;' --replace 'const queryKey = \`${range.from}/${range.to}/\`;'` (a stale answer stays: assert the tiles change after the second answer) and `--find "{showCountryBreakdown && (" --replace "{true && ("` (apply to both occurrences, or keep one literal per card and list both mutants).
  - Picking "All countries" again calls it with `null` and the breakdown returns.
  - With "Peru" selected, picking "Last 90 days" calls it with the 90-day range and `"PE"`; a report whose `countries` lacks PE still shows "Peru" selected.
  - The "Download events (CSV)" button is present and disabled when the range is invalid and when the API answered 503.
  - Update the existing assertions at `:174` and `:204` to the four-argument call (`null` for all countries).
- [x] 3.3 Implement design D1–D3 in `AdminUsagePageContent.tsx` and place `<UsageDownloads from to country disabled />` at the end of the filter row. Keep the literals `const queryKey = \`${range.from}/${range.to}/${country ?? ""}\`;` and `{showCountryBreakdown && (` (mutants above).
- [x] 3.4 Run `pnpm exec vitest run src/api src/components/page/admin src/locales src/config/typeScale.test.ts`, `pnpm exec tsc --noEmit` and `pnpm run lint`. Run every mutant above with `falsify.mjs` and record that each turns its test red and the tree is restored.
- [ ] 3.5 Manual check (needs a running API with `USAGE_DIR` and events; not automatable end to end): with `pnpm dev`, log in to `/admin`, open the usage page, pick a country, download the CSV and open it.
