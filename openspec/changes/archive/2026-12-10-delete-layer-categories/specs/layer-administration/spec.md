## ADDED Requirements

### Requirement: Delete a category

`DELETE /admin/categories/{id}` SHALL delete a category of the country in the admin's session by replacing its entry in `categories.json`, in place, with the tombstone `{"id": "<id>", "deleted": true}` (the `admin-deletion` spec). The write SHALL keep every other entry of the file as it was stored, rejected entries and tombstones included. The response SHALL be 200 with the country's categories as `GET /admin/categories` returns them after the deletion. The id SHALL stay reserved: no category of the country SHALL get it again, and no route SHALL list, edit, enable or resolve it.

The request SHALL be refused, with the file unchanged:

- with 400 for `deforestation`, stored or built in, which is never deleted;
- with 409 while any layer of the country, published or hidden, has that `category_id`; the message SHALL name those layers; a deleted layer's tombstone SHALL NOT count;
- with 400 for an id the file holds only as a rejected entry, which must be repaired with `PUT` first;
- with 404 for an id that is not a category of the session's country, including one already deleted and one that only another country has;
- with 409 when the country's `categories.json` can't be read.

The request SHALL NOT accept a country. Like every admin route it SHALL require an admin session (401 without one).

#### Scenario: Delete an empty category

- **WHEN** CO has the category `frontier` with no layers and a CO admin deletes it
- **THEN** the response is 200 without `frontier`, `GET /admin/categories` and `GET /categories?country=CO` don't list it, and CO's `categories.json` has `{"id": "frontier", "deleted": true}` where `frontier` was

#### Scenario: Deforestation is never deleted

- **WHEN** a CO admin deletes `deforestation`, stored or built in
- **THEN** the response is 400 and CO's `categories.json` is unchanged

#### Scenario: A category with a hidden layer

- **WHEN** CO's hidden layer 8 has `category_id: "wetlands"` and a CO admin deletes `wetlands`
- **THEN** the response is 409, its message names layer 8, and CO's `categories.json` is unchanged

#### Scenario: Another country's category

- **WHEN** EC has the category `snap`, CO has none with that id, and a CO admin deletes `snap`
- **THEN** the response is 404 and EC's `categories.json` is unchanged

#### Scenario: Deleted twice

- **WHEN** a CO admin deletes `frontier` and then deletes, edits or enables `frontier` again
- **THEN** each later request answers 404 and the tombstone is unchanged

#### Scenario: Later writes keep the tombstone

- **WHEN** CO deleted `frontier` and a CO admin then creates a category, edits `deforestation` and disables `wetlands`
- **THEN** `{"id": "frontier", "deleted": true}` is still in CO's `categories.json`, in its position

## MODIFIED Requirements

### Requirement: List categories for administration

`GET /admin/categories` SHALL return the categories of the country in the admin's session, enabled or not, and no category of any other country. The response SHALL contain `categories`, `readable` and `errors`. `categories` SHALL hold the country's effective categories in the order `GET /categories` uses (the built-in `deforestation` first when it is not stored), each in camelCase with `id`, `name`, `description`, `icon`, `color`, `polarity`, `thresholdPercentage`, `resultLabels`, `temporal`, `enabled`, `layerCount` and `publishedLayerCount`, all always present. `thresholdPercentage` SHALL be the category's own threshold, or `null` when it uses the global one. `layerCount` SHALL count the country's layers whose `category_id` is that id, and `publishedLayerCount` those of them that are enabled. A deleted layer (a tombstone in `index.json`, the `admin-deletion` spec) SHALL NOT be counted, nor SHALL it count as a layer of any category in the other category routes. `readable` SHALL be `false` when the country's `categories.json` can't be parsed or read, and `errors` SHALL list the problems of the file (an unreadable file, rejected entries) without any path of the share. A rejected category SHALL NOT be listed.

#### Scenario: Country without stored categories

- **WHEN** a CO admin calls `GET /admin/categories` and CO has no `categories.json` and three enabled layers
- **THEN** the response lists only `deforestation`, with `thresholdPercentage: null`, `enabled: true`, `layerCount: 3` and `publishedLayerCount: 3`, `readable: true` and no errors

#### Scenario: Other countries' categories excluded

- **WHEN** EC has a category `protected_areas_ec` and a CO admin calls `GET /admin/categories`
- **THEN** `protected_areas_ec` is not in the response

#### Scenario: Rejected entry reported

- **WHEN** CO's `categories.json` has a `frontier` entry with `polarity: "inside"`
- **THEN** `frontier` is not listed, `readable` is `true`, and `errors` names the entry and the reason

#### Scenario: Unreadable file reported

- **WHEN** CO's `categories.json` is not valid JSON
- **THEN** the response is 200 with no categories, `readable: false`, and an error saying the file is not valid JSON

#### Scenario: A deleted layer isn't counted

- **WHEN** CO's `index.json` has the published layer 1 in `deforestation` and the tombstone `{"id": 4, "deleted": true}`, and a CO admin calls `GET /admin/categories`
- **THEN** `deforestation` has `layerCount: 1` and `publishedLayerCount: 1`

### Requirement: Create a category

`POST /admin/categories` SHALL create a category in the country of the admin's session from the fields `name`, `description`, `icon`, `color`, `polarity`, `thresholdPercentage` (optional, `null` for the global threshold), `resultLabels` and `temporal`, validated with the rules of the per-country category file. The request SHALL NOT accept an `id`: the API SHALL make it from the Spanish name, in lowercase ASCII letters, digits and underscores, starting with a letter and at most 50 characters ("Frontera agrícola" → `frontera_agricola`), and SHALL use `category` when the name has no letter to start one with. When that id is already used in the country, by a valid or a rejected entry or by a deleted category's tombstone, or is `deforestation` or `new` (the path of the admin's create page), the API SHALL add `_2`, `_3` and so on, so category ids are never reused. The response SHALL return the id. The new category SHALL start enabled and SHALL be added at the end of the country's `categories.json`. Invalid fields SHALL be rejected with 422. When layers of the country already point at the id (for example after a hand edit), the request SHALL be rejected with 400, naming those layers, while any of them is published or has years that don't fit the new `temporal` (a temporal category needs both years, any other none); those layers SHALL become public only by being enabled afterwards. When the country's `categories.json` can't be read, the request SHALL be rejected with 409 and the file SHALL NOT be changed. The request SHALL NOT accept a country.

#### Scenario: Create protected areas

- **WHEN** a CO admin posts the Spanish name "Protected areas", `polarity: "avoid"`, `temporal: false`, `thresholdPercentage: 0` and valid texts
- **THEN** the response is 201 with `id: "protected_areas"`, `GET /admin/categories` lists it enabled with no layers, and `GET /categories?country=CO` lists it with `thresholdPercentage: 0`

#### Scenario: Used id

- **WHEN** CO already has a disabled category `frontier` and a CO admin posts the Spanish name "Frontier"
- **THEN** the response is 201 with `id: "frontier_2"`, and `frontier` is unchanged

#### Scenario: Reserved id

- **WHEN** a CO admin posts the Spanish name "New"
- **THEN** the category is created with `id: "new_2"`, so its edit page isn't hidden by the create page

#### Scenario: An id sent by the client

- **WHEN** an admin posts `id: "frontier"`
- **THEN** the response is 422 and nothing is written

#### Scenario: Invalid polarity

- **WHEN** an admin posts `polarity: "inside"`
- **THEN** the response is 422 and nothing is written

#### Scenario: Create a category that published layers already point at

- **WHEN** CO's layer 8 is enabled with `category_id: "wetlands"`, CO has no `wetlands` category, and a CO admin posts the Spanish name "Wetlands"
- **THEN** the response is 400 naming layer 8, nothing is written, and `GET /maps?country=CO` still doesn't list layer 8

#### Scenario: Create a category over hidden layers

- **WHEN** CO's hidden layer 8 has `category_id: "wetlands"` and both years, and a CO admin posts the Spanish name "Wetlands" with `temporal: true`
- **THEN** the category `wetlands` is created, layer 8 stays hidden, and enabling it publishes it

#### Scenario: Same id in another country

- **WHEN** EC has `protected_areas` and a CO admin posts the Spanish name "Protected areas"
- **THEN** the category `protected_areas` is created in CO and EC's is unchanged

#### Scenario: A deleted category's id

- **WHEN** CO deleted its category `frontier` and a CO admin posts the Spanish name "Frontier"
- **THEN** the response is 201 with `id: "frontier_2"`, and the tombstone of `frontier` is still in CO's `categories.json`
