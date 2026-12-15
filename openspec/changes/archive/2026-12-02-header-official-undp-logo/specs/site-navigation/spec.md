## MODIFIED Requirements

### Requirement: Header brand

The header SHALL show, on every page, the Monbo logo followed by a thin separator and UNDP's official logo: the "PNUD" version when the page is in Spanish and the "UNDP" version when it is in English. The Monbo logo SHALL show the wordmark alone, without "By UNDP". Activating the logo SHALL open the start page. On the start page the Monbo logo SHALL be the white version; on every other page, the regular one. The UNDP logo SHALL be the official blue version on both.

#### Scenario: Spanish brand

- **WHEN** a user opens `/polygons-validation` in Spanish
- **THEN** the header shows the Monbo logo without "By UNDP" and the official "PNUD" logo

#### Scenario: English brand

- **WHEN** a user opens `/en`
- **THEN** the header shows the white Monbo logo without "By UNDP" and the official "UNDP" logo

#### Scenario: Language change

- **WHEN** a user on a Spanish page switches the language to English
- **THEN** the "PNUD" logo is replaced by the "UNDP" logo
