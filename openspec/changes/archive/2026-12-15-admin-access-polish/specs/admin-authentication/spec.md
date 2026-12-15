## ADDED Requirements

### Requirement: The passkey can be shown while typing

The admin login's passkey field SHALL hide what is typed, and SHALL have a button that shows it and
hides it again, named "Mostrar clave" / "Ocultar clave" ("Show passkey" / "Hide passkey" in English)
for what it does next. Using it SHALL NOT send the form or change what was typed. The passkey SHALL
be hidden again when the form is sent. The browser SHALL be asked not to spell-check the field, so a
shown passkey is not sent to a spelling service.

#### Scenario: Checking a pasted passkey

- **WHEN** an admin pastes the passkey and presses "Mostrar clave"
- **THEN** the field shows the passkey, the button is now named "Ocultar clave", and nothing is sent

#### Scenario: Sending a shown passkey

- **WHEN** the passkey is shown and the admin presses "Ingresar"
- **THEN** the field hides it again and the passkey is sent as typed

### Requirement: The login form explains its errors

The admin login's "Ingresar" ("Log in") button SHALL be active except while a login is being sent.
Sending the form without a passkey SHALL NOT call the API: it SHALL show "Ingresa la clave." ("Enter
the passkey.") under the field. A passkey the API rejects (401, or 422 when it is too long) SHALL
show "La clave no es correcta." under the field. An error under the field SHALL be tied to it for
assistive technologies (`aria-invalid` and `aria-describedby`), SHALL move the focus to the field,
and SHALL go away when the admin types.

An error that is not about the passkey (too many attempts, the admin not enabled, an origin that is
not allowed, or no answer from the server) SHALL show as an alert between the field and the button,
without marking the field as invalid.

The passkey SHALL stay only in the field: it SHALL NOT be logged, stored or shown in a message. It
SHALL be cleared once the login succeeds.

#### Scenario: Nothing typed

- **WHEN** an admin opens the login and presses "Ingresar" without typing
- **THEN** "Ingresa la clave." shows under the field, the field has the focus and is marked as
  invalid, and no request is sent

#### Scenario: Wrong passkey

- **WHEN** an admin sends a passkey that the API answers with 401
- **THEN** "La clave no es correcta." shows under the field, the field has the focus and is marked
  as invalid, and what was typed is still there

#### Scenario: Fixing it

- **WHEN** the field shows an error and the admin types
- **THEN** the error goes away

#### Scenario: Too many attempts

- **WHEN** the API answers the login with 429 and a `Retry-After` of 600 seconds
- **THEN** an alert above the button says to try again in 10 minutes, and the field is not marked as
  invalid

#### Scenario: No connection

- **WHEN** the request fails without an answer
- **THEN** an alert says that the server could not be reached, and "Ingresar" is active again

#### Scenario: While it is sent

- **WHEN** the login is being sent
- **THEN** "Ingresar" is disabled, and it can't be sent twice

#### Scenario: Logged in

- **WHEN** the API accepts the passkey
- **THEN** the field is empty, and the layers list opens
