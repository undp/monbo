## ADDED Requirements

### Requirement: The report lists the farms left out of the analysis

When the analysis left farms out, the report SHALL have a "Polígonos excluidos del análisis" section
right after the cover. It SHALL list every farm the analysis left out, in upload order, one row per
farm, with its ID, its producer and the reason in words: for a geometry error, the same words as
the stage 1 status (for example "El polígono se cruza consigo mismo" or "El polígono tiene
huecos"); for an overlap left out by the valid subset, that it overlaps another polygon and was not
validated manually. The section SHALL say that these farms have no results per layer. It SHALL list
them whatever farms are ticked on the report page; a farm the user unticks there SHALL NOT be
listed. The cover's index SHALL list the section and link to it. With no excluded farm, the report
SHALL have no such section and the index SHALL NOT list it. The section SHALL be in the single PDF
and in every PDF of a large report's ZIP, and SHALL read in the report's language.

#### Scenario: A self-intersecting farm

- **WHEN** 10 farms were uploaded, F10 crosses itself and the analysis left it out
- **THEN** the report has the excluded section after the cover, with one row for F10 whose reason
  reads "El polígono se cruza consigo mismo", and F10 has no farm sheet

#### Scenario: Holes and an overlap

- **WHEN** the analysis of the valid polygons left out F07 for its holes and F03 for an overlap not
  validated manually
- **THEN** the section lists F03 and F07, in upload order, with "Se superpone con otro polígono y
  no se validó manualmente" and "El polígono tiene huecos"

#### Scenario: A farm unticked for the report

- **WHEN** the analysis left nothing out and the user unticked F05 on the report page
- **THEN** the report has no excluded section and does not mention F05

#### Scenario: Nothing left out

- **WHEN** the analysis left no farm out
- **THEN** the report has no excluded section, and the cover's index doesn't list it

#### Scenario: A large report's ZIP

- **WHEN** a large report is downloaded as a ZIP and the analysis left F10 out
- **THEN** every PDF of the ZIP has the excluded section listing F10

#### Scenario: Report in English

- **WHEN** the report is generated in English and F10 was left out for a self-intersection
- **THEN** the section's title, texts and the reason read in English
