## MODIFIED Requirements

### Requirement: Notices close on their own and stay clear of the footer

A success or information notice SHALL close by itself after 6 seconds; a warning or an error SHALL
stay until the user closes it, except an error notice that only summarizes what the page already
shows next to it (the upload step's "N errores en <archivo>", and its "<archivo> no tiene
coordenadas" for an Excel without coordinates on method 1), which SHALL also close by itself after
6 seconds. Notices SHALL show above the flow's step footer, never over it. Success and information
notices SHALL be announced politely (`role="status"`), and warnings and errors as alerts
(`role="alert"`), whether or not they close by themselves, inside a live region that exists before
any notice opens.

#### Scenario: A success notice

- **WHEN** a success notice opens and the user does nothing
- **THEN** it closes after 6 seconds

#### Scenario: A warning notice

- **WHEN** a warning notice opens and the user does nothing for a minute
- **THEN** it is still open

#### Scenario: An error that summarizes the page

- **WHEN** the upload step opens "3 errores en fincas.xlsx" and the user does nothing
- **THEN** it is announced as an alert and closes after 6 seconds

#### Scenario: A page with a step footer

- **WHEN** a notice opens on a page whose step footer is 72 px tall
- **THEN** the notice's bottom edge is above the footer

#### Scenario: An Excel without coordinates on method 1

- **WHEN** the upload step opens "fincas.xlsx no tiene coordenadas" and the user does nothing
- **THEN** it is announced as an alert and closes after 6 seconds
