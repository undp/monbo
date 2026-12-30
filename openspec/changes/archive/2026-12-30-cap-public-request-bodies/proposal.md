## Why

The farm routes read the whole request body before anything checks its size. Only
`POST /events` is capped, at 2 KB, by the usage middleware
(`apps/api/app/modules/usage/tracking.py:35-36`, `:150-175`). `POST /farms/parse`,
`/layer_analysis/analyze` and `/polygons_validation/validate` parse any JSON body, and
measured locally, parsing a JSON farm list takes 6 to 10 times its size in memory (a
28 MB body, about 330 MB). `POST /farms/import` refuses a file over 20 MB
(`apps/api/app/modules/farms/geo_import.py:33-34`), but only after the whole multipart
body has been received: a 120 MB upload to dev was taken in full before its 413. The
Azure ingress does not cap the body either. The farm limits of `limit-farm-size` act
after parsing, so the body size needs its own, earlier bound.

## What Changes

- `POST /farms/parse`, `POST /layer_analysis/analyze` and
  `POST /polygons_validation/validate` answer **413** to a body over **32 MB**, before
  it is parsed: at once when `Content-Length` says so, and as soon as a body sent
  without one goes over. 32 MB admits 5,000 farms of about 100 vertices each.
- `POST /farms/import` answers its existing 413 `file_too_large` (`maxMb` 20) as soon
  as the body is over 20 MB plus 1 MB of multipart allowance, without receiving the
  rest. A file of 20 MB or less is unaffected.
- `POST /events` keeps its 2 KB cap.
- The upload, validation and analysis usage events still record an over-cap request,
  as `invalid_input`.
- `CLAUDE.md` (Security) states the request limits.

## Non-goals

- Edge rate limiting, or a cap at the Azure ingress.
- Declaring the 413 in the OpenAPI of the JSON routes: `/events` does not declare its
  413 either, so the contract does not change.
- Any change to the farm limits (`limit-farm-size`) or to the web.

## Capabilities

### New Capabilities

- `public-request-limits`: the body-size caps of the public routes, in one place.

### Modified Capabilities

None. `usage-tracking` keeps its `/events` requirement unchanged.

## Impact

- API: `apps/api/app/config/constants.py`, `apps/api/app/modules/usage/tracking.py`,
  a new `apps/api/tests/modules/usage/test_body_caps.py`.
- Docs: `CLAUDE.md`, the Security section.
