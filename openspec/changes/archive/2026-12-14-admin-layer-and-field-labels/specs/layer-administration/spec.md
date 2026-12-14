## ADDED Requirements

### Requirement: The layers list keeps a category on one line

The admin's layers list SHALL show each layer's category on one line, never broken inside a word,
at any screen width; on a narrow screen the table scrolls sideways inside its frame instead. This
SHALL NOT change how the category is shown anywhere else.

#### Scenario: A wide screen

- **WHEN** a CO admin opens the layers list at 1440 px
- **THEN** every "Deforestación" pill is on one line

#### Scenario: A phone

- **WHEN** the same list is opened at 375 px
- **THEN** the pills stay on one line, and the table can be scrolled sideways

### Requirement: The layer editor is titled with the layer's name

The editor of an existing layer SHALL be titled "Editar <name>" / "Edit <name>", with the layer's
saved name in the admin's language (falling back to the other language, then to its id), and
SHALL show "ID de la capa: <id>" / "Layer ID: <id>" as its subtitle. While the layer loads, and when
it isn't found, the title SHALL be "Editar capa" / "Edit layer", with the same subtitle. A name with
`'` or `&` SHALL show as typed. The new-layer form keeps its title "Nueva capa" / "New layer".

#### Scenario: Editing layer 0

- **WHEN** a CO admin opens `/admin/layers/0`, whose Spanish name is "Global Forest Watch"
- **THEN** the page's title reads "Editar Global Forest Watch" and its subtitle "ID de la capa: 0"

#### Scenario: In English

- **WHEN** the admin is in English and layer 6 is named "IDEAM deforestation"
- **THEN** the title reads "Edit IDEAM deforestation" and the subtitle "Layer ID: 6"

#### Scenario: A layer that doesn't exist

- **WHEN** the admin opens the editor of an id the API doesn't know
- **THEN** the title reads "Editar capa", with the not-found warning
