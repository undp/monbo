# web-security-headers Specification

## Purpose
TBD - created by archiving change web-security-headers. Update Purpose after archive.
## Requirements
### Requirement: The web app sends security headers

Every response of the web app SHALL carry `X-Frame-Options: DENY`, an enforced
`Content-Security-Policy: frame-ancestors 'self'`, `X-Content-Type-Options: nosniff`,
`Strict-Transport-Security: max-age=31536000` and
`Referrer-Policy: strict-origin-when-cross-origin`, and SHALL NOT carry
`X-Powered-By`. It SHALL also carry a `Content-Security-Policy-Report-Only` policy that
blocks nothing and reports violations in the browser console, including
`default-src 'self'` and `object-src 'none'`.

#### Scenario: Another site frames a page

- **WHEN** another site loads any Monbo page, `/admin` included, in an iframe
- **THEN** the browser refuses to render it, while Monbo itself can still frame its own
  documents, such as the report preview

#### Scenario: A resource breaks the report-only policy

- **WHEN** a page loads a resource the report-only policy does not allow
- **THEN** the resource still loads and the browser reports the violation in its
  console

