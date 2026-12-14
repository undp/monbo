## ADDED Requirements

### Requirement: A release command cleans the layers' texts

A command SHALL clean the attributes of every layer of a layers root, flat or per-country (every
registered country), and of every registered country of an Azure Files share. For each layer that
is not a tombstone and has a string `attributes_filename`, and for each of `es` and `en`, it
SHALL:

- strip the years at the end of `alias`: a year (1900–2099) or a range of two years joined by
  `-`, `–`, `—` or `/`, optionally in parentheses, with the spaces around them. "GFW 2020-2023"
  becomes "GFW" and "MOCUPP (2021–2022)" becomes "MOCUPP";
- delete the keys `resolution`, `contentDate` and `publishDate`, whatever their value;
- keep every other key and its order.

It SHALL print one line per change, naming the country, the layer id, the language, the field and
the old and new value, or "removed" for a deleted key. It SHALL leave an alias untouched, with a
warning, when stripping would leave it empty. It SHALL warn about an alias that still contains a
year after stripping ("GFW 2020 v2"), so an admin can fix it. A file shared by two layers SHALL be
handled once. A missing attributes file SHALL be a warning. An unreadable index or a file that
isn't a JSON object SHALL be an error, reported with its country, while the others go on, and the
command SHALL then exit non-zero. With `--dry-run` it SHALL write nothing. Run again, it SHALL
change nothing.

On a share, each changed file SHALL be uploaded under a lease, and only if its ETag is still the
one downloaded. A file that changed meanwhile, or that is still leased, SHALL be reported and
skipped, and the command SHALL exit non-zero. A stale lease SHALL be breakable for one file path
of the form `<CC>/metadata/attributes/<es|en>/<file>`. The command SHALL NOT read or write
`index.json` beyond reading the layers it lists, and SHALL NOT change any other text of a layer.

#### Scenario: The Git-tracked layers

- **WHEN** the command runs on `apps/api/app/maps`
- **THEN** the aliases become GFW, TMF, MAATE (ids 2 and 4), IDEAM and MOCUPP in `es` and `en`; no
  attributes file holds `resolution`, `contentDate` or `publishDate`; and the names, coverages,
  sources and update frequencies are unchanged

#### Scenario: Dry run on a share

- **WHEN** an operator runs `tools/layers-ops/layers-ops.sh dev texts --dry-run`
- **THEN** it prints, for instance, "CO 0 es alias: 'GFW 2020-2023' -> 'GFW'" and "CO 3 es
  contentDate: removed (was '2026')", and uploads nothing

#### Scenario: An admin saved meanwhile

- **WHEN** `CO/metadata/attributes/es/gfw.json` changes on the share between the download and the
  upload
- **THEN** that file is not uploaded, the line names it, the other files are uploaded, and the
  command exits non-zero

#### Scenario: Idempotent

- **WHEN** the command runs a second time on the same root
- **THEN** it prints no change and writes nothing

#### Scenario: An alias that is only years

- **WHEN** a layer's alias is "2023"
- **THEN** the alias is left as it is and the command warns that it must be fixed in `/admin`
