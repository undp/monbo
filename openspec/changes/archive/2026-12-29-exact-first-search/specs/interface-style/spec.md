## ADDED Requirements

### Requirement: Searches find exact matches first

Every farm search of the web (the stage 1 results, stage 2's results table and cards, stage 2's map
list and the report's farm list) SHALL search the same three fields of each farm: its ID, its
producer and its crop type. It SHALL compare the query and those fields in lower case, without
accents and with runs of spaces read as one, and SHALL split the query into words at its spaces. A
farm SHALL match exactly when every word of the query appears inside at least one of its three
fields; different words MAY appear in different fields. When at least one farm matches exactly,
the search SHALL list only the exact matches, in the order the list had without the search. Only
when no farm matches exactly SHALL the search list the farms similar to the query (an approximate
search that also ignores accents), most similar first, with no notice. An empty query SHALL list
every farm. The column filter menus SHALL NOT change.

#### Scenario: An ID that shares a prefix

- **WHEN** the stage 1 results hold CO-LIBRE and CO-MEDIA and the user searches "co-libre"
- **THEN** only CO-LIBRE is listed

#### Scenario: Numbered IDs

- **WHEN** the list holds F-001, F-010 and F-100 and the user searches "F-001"
- **THEN** only F-001 is listed

#### Scenario: Accents

- **WHEN** the list holds a farm whose producer is "Juan Pérez" and the user searches "perez"
- **THEN** that farm is listed

#### Scenario: Words in different fields

- **WHEN** the list holds a farm of producer "Juan Pérez" with crop "Café" and a farm of producer
  "Ana Soto" with crop "Café", and the user searches "juan café"
- **THEN** only Juan Pérez's farm is listed

#### Scenario: A typo

- **WHEN** the list holds CO-LIBRE and no farm contains "co-librx", and the user searches "co-librx"
- **THEN** the similar farms are listed, CO-LIBRE first, and no notice is shown

#### Scenario: The crop on every screen

- **WHEN** one of the farms has the crop "Cacao" and the others "Café", and the user searches
  "cacao" in the stage 1 results, stage 2's results, stage 2's map list or the report's farm list
- **THEN** that screen lists only the farm with the crop "Cacao"

#### Scenario: The list's order is kept

- **WHEN** the list shows F02 before F01, both of producer "Ana", and the user searches "ana"
- **THEN** both are listed, F02 before F01
