## Why

The 10 Dec 2026 design review left two loose ends in the admin:

- **AD1.** The admin's header has the same bar as the rest of the site but only links to
  "Metodología" (`apps/web/src/components/reusable/Header/MainNavigation.tsx:84-107`). Nothing says
  how to go back to the start page except the logo.
- **AD3.** The login takes one long passkey, at least 64 characters, and gives no way to check what
  was pasted. "Ingresar" is off until something is typed, without saying why
  (`apps/web/src/components/page/admin/AdminLoginPageContent.tsx:146`), and a wrong passkey shows in
  a box away from the field, not tied to it.

## What Changes

- The header of every `/admin` page, the login included, and its menu on a phone show "Volver al
  inicio" ("Back to home") before "Metodología". It opens the start page and keeps the session.
- The passkey field gets a button to show and hide it ("Mostrar clave" / "Ocultar clave").
- "Ingresar" is active except while the login is being sent. Sent empty, it says "Ingresa la clave."
  under the field without calling the API.
- A rejected passkey says so under the field, tied to it, with the focus on the field. The errors
  that are not about the passkey (429, 404, 403, no connection) stay in the alert above the button.

## Non-goals

- "Análisis", the analysis country or the admin sections in the admin's header.
- The API, the rate limit, the session or its storage.
- A confirmation before leaving an admin form with unsaved changes: "Metodología" and the logo
  already leave it today without one.
- Remembering the passkey, or recovering it.
- Writing `docs/`: design.md lists what the documenter updates.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `layer-administration`: "Admin UI" — the admin's header and phone menu have "Back to home".
- `site-navigation`: "Header navigation links" — the same, for the header's links.
- `admin-authentication`: adds the passkey's show button and where the login's errors go.

## Impact

- `apps/web/src/components/reusable/Header/MainNavigation.tsx` and its test.
- `apps/web/src/components/page/admin/AdminLoginPageContent.tsx` and a new test.
- `apps/web/src/locales/{es,en}/common.json` and `admin.json`.
- No API, contract, dependency or environment change.
