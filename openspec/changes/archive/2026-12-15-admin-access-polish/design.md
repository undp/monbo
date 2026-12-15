## Context

Applies after `design-tokens`, which removes `FIELD` from the login and gives the theme the field
look and the focus ring. All paths are under `apps/web/src/`.

**Header.** `MainNavigation` (`components/reusable/Header/MainNavigation.tsx`) builds `links`
(`:84-107`): on an admin page (`isAdminPath(pathname)`) only `methodology`. The bar (`:116-144`) and
the menu below 900 px (`:155-187`) draw the same list; the menu puts the session's country and the
admin sections before it and "Log out" after it (`:160-186`). `isAdminPath` covers `/admin`, the
login (`utils/paths.ts`). The tests pin the admin's links (`MainNavigation.test.tsx:120-127`,
`:145-190`).

**Login.** `AdminLoginPageContent.tsx`: one `error` string for every failure (`:26`, `:41-58`), shown
in an `Alert` under the field (`:137-141`); the button is off with an empty field (`:146`). It has no
test today. `login` (`context/AdminSessionContext.tsx:103-107`) calls `createAdminSession` and stores
the session; the passkey is never stored. The API takes 1 to 1024 characters
(`apps/api/app/modules/admin/router.py:21`) and answers 401, 429 (`Retry-After`), 403, 404 or 422.

**Specs.** "Minimal header", "Navigation on a phone" and "No navigation before login"
(`layer-administration`, "Admin UI") describe the header. `site-navigation`, "Header navigation
links", still says the admin sections are in the header, which stopped being true with
`admin-v2-redesign`; the delta corrects it, keeping the scenario's name.

## Goals / Non-Goals

**Goals:** a visible way back from the admin, and a login that says what is wrong where it is wrong.

**Non-Goals:** those of proposal.md.

## Decisions

### D1. "Back to home" is one more link of the list

In the admin branch of `links`, instead of `[]`:

```ts
? [
    {
      key: "back-home",
      label: t("common:header:admin:backHome"),
      href: localizedPath("/", locale),
      current: false,
    },
  ]
```

The bar and the menu take it from there, in this order: "Volver al inicio", "Metodología". It has the
look of the other links, with no icon. New key `header.admin.backHome` in `common.json`: "Volver al
inicio" / "Back to home". The component's comment (`:56-61`) is updated.

The admin session is kept: it lives in `sessionStorage` and its provider wraps the whole app
(`app/[locale]/layout.tsx`), so coming back goes straight in.

Rejected: reusing "Inicio" (the user asked for a name that says it leaves the admin); putting it in
the sidebar (the login has none).

### D2. Two kinds of error in the login

State: `passkey`, `shown` (boolean), `fieldError` (`"required" | "invalid" | null`), `formError`
(the translated text or `null`) and `submitting`.

| Case | Where | Text |
|---|---|---|
| empty or only spaces | under the field, no request | `admin:login:errors:required` (new): "Ingresa la clave." / "Enter the passkey." |
| 401, 422 | under the field | `admin:login:errors:invalid` |
| 429 | alert | `admin:login:errors:tooManyAttempts` |
| 404 / 403 | alert | `notEnabled` / `forbiddenOrigin` |
| anything else | alert | `network` |

429 is not about the field: the API answers it even with the right passkey, so marking the field as
invalid would send the admin to fix something that may be right. A 422 only means a passkey over 1024
characters, and today it wrongly reads as a connection problem.

```ts
const failField = (kind: "required" | "invalid") => {
  setFieldError(kind);
  inputRef.current?.focus();
};

const onSubmit = async (event: React.FormEvent) => {
  event.preventDefault();
  if (submitting) return;
  setShown(false);
  setFormError(null);
  if (!passkey.trim()) return failField("required");
  setFieldError(null);
  setSubmitting(true);
  try {
    await login(passkey);
    setPasskey("");
    // The effect above redirects once the session is stored.
  } catch (e) {
    const status = e instanceof AdminApiError ? e.status : 0;
    if (status === 401 || status === 422) failField("invalid");
    else setFormError(formErrorText(e, t));
  } finally {
    setSubmitting(false);
  }
};
```

- `formErrorText` is today's mapping (`:45-58`) without the 401 branch, in the same file.
- The passkey is sent as typed, never trimmed: the API compares its hash.
- The button is `disabled={submitting}`. The field stays enabled, so it can take the focus.
- The `TextField` gets `error={!!fieldError}`, the message as `helperText`, `inputRef`, and
  `slotProps.formHelperText: { role: fieldError ? "alert" : undefined }`: sent with Enter, the focus
  is already in the field and only a live region is announced. MUI ties the helper text with
  `aria-describedby` and sets `aria-invalid`.
- `onChange` clears `fieldError`. The alert stays until the next attempt.
- No `required` on the field: the browser's own bubble would stop `onSubmit`.

### D3. Showing the passkey

`slotProps.input.endAdornment`: an `InputAdornment` with an `IconButton` (`edge="end"`), icons
`VisibilityOutlined` / `VisibilityOffOutlined`, `aria-label` `admin:login:show` ("Mostrar clave" /
"Show passkey") or `admin:login:hide` ("Ocultar clave" / "Hide passkey"), and
`onMouseDown={(event) => event.preventDefault()}` so the field keeps its focus and caret. No
`aria-pressed`: the name already changes. The field's `type` is
`shown ? "text" : "password"`.

Two protections while it is shown, as `slotProps.htmlInput`:
`{ spellCheck: false, autoCapitalize: "none" }`, because a browser's enhanced spell check sends the
text of a `type="text"` field to a service; and `setShown(false)` when the form is sent, so the
browser doesn't keep the passkey as form history. `autoComplete="current-password"` stays.

### Data, wiring, signals

N/A: no route, request, response, stored data or environment variable changes. The change introduces
no signal between stages.

## Hazards

| File | Known failure mode | Evidence |
|---|---|---|
| `MainNavigation.tsx` | The bar and the menu must not diverge: both draw `links` | `:116`, `:165` |
| `MainNavigation.test.tsx` | jsdom applies no media query: the bar's links are found with `hidden: true` | `:30-33` |
| `AdminLoginPageContent.tsx` | The redirect comes from the effect on `session` (`:29-31`), not from `onSubmit`: keep it | the file |
| `AdminLoginPageContent.tsx` | The passkey must not reach a log, a message or the storage | `CLAUDE.md`, "Security"; `admin-authentication`, "Admin session handling in the frontend" |
| `locales/*/admin.json`, `common.json` | A key in only one language fails `locales.test.ts` | `CLAUDE.md`, "Testing" |

## Documentation (for the documenter, not the coder)

- `docs/architecture.md:791-793`: the admin's header shows "Back to home", "Methodology" and the
  language.

## Risks / Trade-offs

- [Someone reads the passkey over the admin's shoulder while it is shown] → it starts hidden, and
  hides again when the form is sent.
