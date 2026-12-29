# interface-style Specification

## Purpose
TBD - created by archiving change v2-buttons-and-modals. Update Purpose after archive.
## Requirements
### Requirement: Buttons share the v2 look

Every button of the web SHALL show its label in sentence case, never in uppercase, with round corners and no shadow. A contained primary button SHALL be the flow's blue with white text, and an outlined primary one SHALL be blue text on white with a border. A screen MAY style a button its own way, but SHALL NOT fall back to the framework's uppercase look.

#### Scenario: A stage's main action

- **WHEN** the user has loaded farms on the upload page
- **THEN** the button to validate them reads "Validar polígonos", in sentence case, on the flow's blue

#### Scenario: A modal's actions

- **WHEN** the user opens the report's download modal
- **THEN** "Descargar GeoJSON" and "Descargar PDF" are in sentence case, in a footer under the content

### Requirement: Modals share one heading

Every modal SHALL open with the same heading: the title in the heading font, an optional icon in a tinted tile (blue, amber for a warning, red for an error), an optional subtitle, a line under it, and a close button unless the modal closes from its own button. The dialog SHALL be named by its title alone, without the subtitle or the close button. Tables inside a modal SHALL use the stage pages' table look.

#### Scenario: Changing country after an analysis

- **WHEN** the user picks another country after an analysis
- **THEN** the modal that warns about restarting shows an amber tile and is named "Cambiar de país reinicia el análisis"

#### Scenario: A farm's detail

- **WHEN** the user opens a farm of the validation results
- **THEN** the modal's heading shows the polygon or point icon and "Polígono · ID <id>", and its points are in the stage pages' table

### Requirement: Feedback and waits share the v2 look

The web's notices (snackbars), its loading screen and its progress dialogs SHALL use the stage pages' look: white cards with the stage pages' hairline and shadow, ink texts, and the flow's colors for their accents. A notice SHALL show its type (success, information, warning, error) through its icon and edge color, not through a filled background. The loading screen SHALL fit under the flow header without making the page scroll in a viewport of 1366×768.

#### Scenario: A notice after the validation

- **WHEN** the validation finishes with every polygon ready and the page says "Validación lista: …"
- **THEN** the notice is a white card with a green check and a green left edge

#### Scenario: Waiting for the validation

- **WHEN** the user sends the farms to validate and the API takes a while
- **THEN** a white card with a blue spinner and "Cargando los datos" shows under the flow header, as wide as the page's body

### Requirement: Icon-only controls are named

Every control that shows only an icon SHALL have an accessible name in the user's language. The
download of the validation results and of the analysis results SHALL be an outlined button that
shows only the download icon, named "Descargar" ("Download" in English), with that name in a
tooltip, and SHALL open the list of formats. The report page's "Descargar" SHALL keep its text.

#### Scenario: Downloading the results

- **WHEN** the user looks for the download on the validation or analysis results
- **THEN** an outlined button shows only the download icon, a screen reader announces it as
  "Descargar", hovering it shows "Descargar", and pressing it opens the list of formats

#### Scenario: The report's download

- **WHEN** the user is on the report page
- **THEN** its download button reads "Descargar" in its text

#### Scenario: The detail map's controls

- **WHEN** a screen reader reaches the controls of a farm's detail map
- **THEN** they are announced as "Centrar el mapa", "Acercar" and "Alejar"

### Requirement: Result colors come from the theme

The result-class colors of `utils/styling.ts` (ok, flagged and no data, as text and background),
the no-data chip, the background of the neutral chip and the layer's swatch in the map legend SHALL
be defined once, in the theme's `result` palette, and components SHALL read them from there. The
PDF report SHALL use the same values.

#### Scenario: A no-data chip

- **WHEN** a layer has no result for any farm and its counter chip is shown
- **THEN** the chip's background and text use the theme's no-data colors

#### Scenario: Changing a result color

- **WHEN** the theme's no-data background color is changed
- **THEN** the no-data counter chip paints its background in the new color, with no other file
  edited

### Requirement: The page eyebrow is legible

The eyebrow above a page's title SHALL have a contrast of at least 4.5:1 against white and against
the stage pages' light blue (`#f4f9fd`).

#### Scenario: Methodology page

- **WHEN** the user opens the methodology page
- **THEN** the "Metodología" eyebrow is painted in a green with at least 4.5:1 contrast on its background

### Requirement: Secondary and status texts meet AA contrast

The web's secondary text color (subtitles, table headers, helper texts), the "Listo" status text,
the overlap warning text and the start page's category chips SHALL have a contrast of at least
4.5:1 against every background the app draws them on. They SHALL be defined once, as tokens, and
components SHALL read them from there.

#### Scenario: A table header

- **WHEN** the validation results table shows its column headers in the secondary color
- **THEN** the headers have at least 4.5:1 contrast against the table's white background

#### Scenario: The "Listo" badge

- **WHEN** a farm passes the validation and its status reads "Listo"
- **THEN** the green text has at least 4.5:1 contrast against the badge's light green background

#### Scenario: The start page's category chips

- **WHEN** the start page shows "Deforestación", "Áreas protegidas" and "Frontera agrícola"
- **THEN** each chip's text has at least 4.5:1 contrast against its tint

### Requirement: The six type sizes are defined once

The web SHALL define its six font sizes (12, 14, 16, 20, 28 and 42 px) in one module, and every
text variant of the theme SHALL resolve to one of them. A test SHALL fail when a swept source file
sets a font size outside the six.

#### Scenario: A theme heading

- **WHEN** a component renders `Typography` with the `h1` variant and no size of its own
- **THEN** its font size is 42 px

#### Scenario: A size off the scale

- **WHEN** a swept file sets `fontSize: 13.5`
- **THEN** the type-scale test fails and names the file, the line and 13.5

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

### Requirement: Text uses a six-size type scale

Every text size of the web app SHALL be one of six sizes: 12, 14, 16, 20, 28 and 42 px. This holds
for the start page, the flow, the methodology page and the admin, and for the size of an icon glyph
set through `fontSize`. A decorative illustration larger than 42 px SHALL be sized by its width and
height, not by its font size. The PDF report built in the browser is outside this rule: it keeps its
own scale in points. A guard test SHALL fail when a swept source file sets a size off the scale,
whether through `fontSize` (a number, a `"<N>px"` string, or a responsive object) or through a
`font:` shorthand.

#### Scenario: A page title

- **WHEN** the user opens the validation results on a 1366 px wide screen
- **THEN** the page title "Valida tus polígonos" is 28 px

#### Scenario: A table header

- **WHEN** the user looks at a results table's column headers
- **THEN** they are 12 px

#### Scenario: An off-scale size in a swept file

- **WHEN** a developer writes `fontSize: 13` in a component of the flow and runs the web tests
- **THEN** the type-scale test fails and names that file, line and value

#### Scenario: The PDF report

- **WHEN** the user downloads the PDF report
- **THEN** its texts keep the report's own sizes in points

### Requirement: The start page keeps its fit on the type scale

The start page and the shared components SHALL use only the six sizes of the type scale. The start
page's headline SHALL be 42 px from the `md` breakpoint up and 28 px below it. Its lead paragraph
and its step cards' titles SHALL be 16 px, so the hero, the three step cards and the
"Empezar en {país}" button still fit a 1366×768 viewport without scrolling. On a roomy screen
(at least 1440×860) the lead SHALL be 20 px and the headline SHALL stay at 42 px.

#### Scenario: Laptop screen

- **WHEN** the start page is opened at a 1366×768 viewport
- **THEN** the headline is 42 px, the lead 16 px, and the three step cards and the
  "Empezar en …" button are visible without scrolling

#### Scenario: Phone

- **WHEN** the start page is opened at a 390×844 viewport
- **THEN** the headline is 28 px

#### Scenario: A chip of a layer category

- **WHEN** the methodology page shows a category chip
- **THEN** its text is 12 px

### Requirement: The upload step is on the type scale

The upload step of stages 1 and 2 and the manual drawing modal SHALL use only the six sizes of the
type scale. A method card's description and its "selected" badge SHALL be 12 px, the drawing toolbar's
buttons 14 px, and the small uppercase labels over a group of controls 12 px.

#### Scenario: Method cards

- **WHEN** the user opens `/polygons-validation/upload-data`
- **THEN** each method card's title is 14 px, and its description and "selected" badge 12 px

#### Scenario: The drawing modal

- **WHEN** the user opens "Dibujar en el mapa"
- **THEN** the toolbar's buttons are 14 px and the coordinate list's part headings 12 px

### Requirement: The results screens are on the type scale

The validation results and the territorial analysis pages (layer selection, results table and map
view) SHALL use only the six sizes of the type scale. A validation results summary card's main
number SHALL be 28 px. A layer card's resolution and period tags SHALL be 12 px. An illustration
larger than 42 px, such as the empty results' Monbo icon, SHALL keep its size through its width and
height.

#### Scenario: Summary cards

- **WHEN** the user opens the validation results
- **THEN** each summary card's main number is 28 px

#### Scenario: A layer card's tags

- **WHEN** the user opens `/territorial-analysis/layers`
- **THEN** each layer's resolution and period tags are 12 px

#### Scenario: Empty results

- **WHEN** a search leaves the validation results empty
- **THEN** the Monbo illustration is still 64 px wide and tall

### Requirement: The report page and the methodology page are on the type scale

The report page (`/report-generation`, its controls and preview panel) and the methodology page
(`/documentation`) SHALL use only the six sizes of the type scale. The methodology page's title SHALL
be 28 px below the `md` breakpoint and 42 px from it up. Its section headings SHALL be 28 px. The
preview panel's empty-state illustration SHALL keep its 56 px through its width and height. The PDF
report the page downloads SHALL keep its own sizes.

#### Scenario: Methodology title

- **WHEN** the user opens `/documentation` on a 1366 px wide screen
- **THEN** the page title is 42 px and each section heading 28 px

#### Scenario: Methodology on a phone

- **WHEN** the user opens `/documentation` on a 390 px wide screen
- **THEN** the page title and the section headings are 28 px

#### Scenario: The preview's empty state

- **WHEN** the user opens the report page before generating a preview
- **THEN** the document illustration is 56 px wide and tall

### Requirement: The admin is on the type scale and the guard covers the whole web

The admin (`/admin` and its sections) SHALL use only the six sizes of the type scale. The type-scale
guard test SHALL scan every source file of the web app except test files and the PDF report's
`utils/report` folder. A new component anywhere else in the web source that sets a size off the
scale SHALL make it fail.

#### Scenario: The usage dashboard

- **WHEN** an admin opens `/admin/usage`
- **THEN** the headline count is 42 px and the section titles 20 px

#### Scenario: A new screen off the scale

- **WHEN** a developer adds a component under `apps/web/src/hooks` or a new page folder with
  `fontSize: 15` and runs the web tests
- **THEN** the type-scale test fails and names that file, line and value

#### Scenario: The PDF report

- **WHEN** the web tests run
- **THEN** the sizes in `utils/report` (in points) are not checked against the scale

### Requirement: Search fields are named

Every search field of the web SHALL have an accessible name, not only a placeholder. A search field
without its own name SHALL be named by its placeholder.

#### Scenario: The results search

- **WHEN** a screen reader reaches the stage 1 results search, whose placeholder reads "Buscar
  polígono o productor"
- **THEN** it announces the field as "Buscar polígono o productor"

### Requirement: Maps share one style

Every map that shows farms as results, the validation modals' maps and the stage 2 results map,
SHALL use satellite imagery. A farm SHALL be drawn with a thick dark outline under a light stroke,
and the farm a modal is about SHALL also have a translucent fill. Neighbours SHALL take their
colours from one shared palette, in which every colour has at least 4.5:1 contrast against the
dark outline; overlap areas SHALL be red and filled. The colour dots of a modal's list SHALL use
the same colours as its map, with the same dark edge.

#### Scenario: Reviewing an overlap

- **WHEN** the user opens the overlaps of CO-007, which overlaps CO-002
- **THEN** the map is satellite imagery, CO-007 is drawn with a dark outline and a translucent
  fill, CO-002 in the palette's first colour, the overlap in red, and CO-002's dot in the list has
  the colour of its outline on the map

#### Scenario: Same farm, same style

- **WHEN** the user opens a farm's detail in stage 1 and later finds it on the stage 2 map
- **THEN** both maps are satellite imagery and draw the farm with the same outline

### Requirement: Removing has one look, and a destructive answer is not blue

Every text action that removes something from the user's list ("Quitar todos", "Quitar archivo")
SHALL use one style: a small text button in the error colour with a delete icon, at least 32 px
high, with at least 4.5:1 contrast. In a confirmation dialog, the answer that discards the user's
work SHALL use the error colour, never the primary blue.

#### Scenario: Removing on the upload step

- **WHEN** the list has a KMZ with problems
- **THEN** "Quitar todos" and the notice's "Quitar archivo" look the same: red text with a delete
  icon

#### Scenario: Changing the country after an analysis

- **WHEN** the user picks another country after an analysis and the confirmation opens
- **THEN** "Empezar de nuevo" is drawn in the error colour and "Cancelar" stays outlined

### Requirement: Keyboard focus has one ring

Every control that can receive the keyboard focus SHALL show the same focus ring: a solid 3 px
outline in the site's blue (`#0d64a0`), separated from the control, or drawn just inside its edge
where the control touches a container that clips it. On the dark surfaces (the start page's header
and hero, and the flow header) the ring SHALL be white. The ring SHALL have at least 3:1 contrast
against the surface it is drawn on.

The ring SHALL show only for keyboard focus (`:focus-visible` or MUI's `Mui-focusVisible`), never
for a mouse click. A text field SHALL keep its blue border as its focus, without the ring. The ring
SHALL be defined once, and no component SHALL define a focus outline of its own or remove the ring
without drawing it on another element.

#### Scenario: The header's country selector

- **WHEN** a keyboard user tabs to the country selector on `/territorial-analysis`
- **THEN** it shows the 3 px blue ring

#### Scenario: The start page's header

- **WHEN** a keyboard user tabs through the header and the hero's link on the start page
- **THEN** each control shows the 3 px ring in white

#### Scenario: A completed stage in the stepper

- **WHEN** a keyboard user tabs to stage 1 in the flow header
- **THEN** it shows the 3 px ring in white

#### Scenario: A mouse click

- **WHEN** the user clicks a button, a card or a checkbox with the mouse
- **THEN** no ring shows

#### Scenario: The download dialog's cards

- **WHEN** a keyboard user moves through the formats of the "Formato" dialog with the arrow keys
- **THEN** the focused card shows the 3 px blue ring, and not a pale shadow

#### Scenario: An item inside a menu

- **WHEN** a keyboard user opens the language menu and moves to "English"
- **THEN** the ring is drawn inside the item, whole, not cut by the menu's edge

#### Scenario: A text field

- **WHEN** a keyboard user tabs to a text field
- **THEN** its border turns blue and no ring shows around it

#### Scenario: A component with its own focus outline

- **WHEN** a developer adds a component with its own focus outline and runs the web tests
- **THEN** a test fails and names that file

### Requirement: Blue operates and green reports

Blue SHALL be the color of everything the user operates: buttons, links, fields, checkboxes, radio
buttons, switches and chosen options. Green SHALL be the color of progress, completed stages, good
states and the brand. The country chosen for the analysis or for the methodology SHALL stay green,
as part of the brand. Destructive actions keep the error color, and the results keep their own
colors.

#### Scenario: A ticked layer

- **WHEN** the user ticks a layer on `/territorial-analysis/layers`
- **THEN** its checkbox and its card's border are blue

#### Scenario: A completed stage

- **WHEN** stage 1 has results and the user is on stage 2
- **THEN** stage 1's dot and the bar after it are green

#### Scenario: The chosen country

- **WHEN** the user chooses Colombia on the start page
- **THEN** its pill is dark green, and "Empezar en Colombia" is blue

### Requirement: Components inherit Monbo's colors

The web's theme SHALL carry Monbo's colors, so a component that sets none of its own takes them: the
site's blue as the primary color, its ink as the text color and its muted color as the secondary
text. The colors shared by the start page and the flow SHALL be defined once. The previous blue
(`#03689E`) and the previous text color (`#3A3541`) SHALL NOT appear in the web's source outside the
PDF report.

Each text color of the theme SHALL have at least 4.5:1 contrast against the backgrounds the app
draws it on: white, the page background, the theme's default background, the light blue and the mint.

#### Scenario: A component with no style of its own

- **WHEN** a screen shows a checkbox, a link or a spinner without setting its color
- **THEN** it is painted in `#0d64a0`

#### Scenario: A secondary text on light blue

- **WHEN** an unstyled secondary text is drawn on the light blue (`#e8f1fa`)
- **THEN** its contrast is at least 4.5:1

#### Scenario: The PDF report

- **WHEN** the user downloads the PDF report
- **THEN** its colors are the same as before

### Requirement: Every field shares one look

Every outlined field of the web (text, select, autocomplete and search) SHALL have 10 px round
corners, a white background and the site's field border, without the screen asking for it. The border
SHALL turn blue on focus. A field with an error SHALL be red (border, label and helper text), also
while it is focused.

#### Scenario: An admin field

- **WHEN** an admin opens the form of a new layer
- **THEN** its fields look like those of the manual farm form

#### Scenario: An error while typing

- **WHEN** a field has an error and the user focuses it to fix it
- **THEN** its border and its label are red, not blue

### Requirement: A disabled button is legible

A disabled button SHALL use Monbo's colors, not the framework's gray: muted text, on the hairline
color whether the button is filled or outlined, and a hairline border when it is outlined, so it
never looks pressable. Its text SHALL have
at least 4.5:1 contrast against its background. A button that shows a spinner in its center while it
loads SHALL keep its text hidden under it.

#### Scenario: A stage that can't go on yet

- **WHEN** the user opens the layers page and ticks no layer
- **THEN** the footer's main button is light bluish gray with muted text that reads at 4.5:1

#### Scenario: A download in progress

- **WHEN** the user presses "Descargar" in the "Formato" dialog and the PDF renders
- **THEN** the button shows only its spinner, without the label under it

### Requirement: Monbo's Excel files share one look

Every Excel file the web makes SHALL look the same, for every country and in both languages: the
upload templates of methods 1 and 3, their Excel examples, and the Excel downloads of the validation
results and of the analysis results. Its colors SHALL be Monbo's shared ones (see "Components inherit
Monbo's colors"), read from where the web defines them, not written again:

- Row 1 (the mandatory marks) SHALL be Monbo's blue over every column, with white text, the columns
  only an export has included. The "OBLIGATORIO" / "MANDATORY" text SHALL be what tells a mandatory
  column from any other.
- Row 2 (the headers) SHALL be the light blue tint with bold text in Monbo's ink, the columns only an
  export has included. A header longer than its column SHALL wrap, not be cut.
- In the upload templates and their Excel examples, the header of a column marked for the EUDR SHALL
  instead be Monbo's light leaf green (`leafLight`) with bold text in the color made for it
  (`onLeafLight`), so the EUDR columns stand out. The results downloads SHALL NOT mark the EUDR
  columns: their rows 1 and 2 stay as above.
- Row 3 (the example) SHALL be the page background's color with italic text in Monbo's secondary text
  color.
- The borders SHALL be thin, in the fields' border color, down to row 940 in a template or an
  example, and to the last farm in a download.

Each text color SHALL have at least 4.5:1 contrast against its fill. The look SHALL NOT change any
cell's value, its column, its row or a date column's text format, so every file reads the same when it
is uploaded.

#### Scenario: A country's template

- **WHEN** the user downloads CO's template for method 1 in Spanish
- **THEN** "OBLIGATORIO · EUDR" over "Nombre productor" is white on Monbo's blue (`#0D64A0`), the cell over
  "Región" is empty on the same blue, the headers not marked for the EUDR ("Región", "Superficie [hectáreas]")
  are ink on the light blue tint (`#E8F1FA`), the EUDR headers ("Nombre productor", "Fecha producción",
  "Cantidad producción") are `#06301F` on `#5CC08A`, with "Unidad cantidad producción" whole in two lines,
  and the example row is muted on `#F6FAF8`

#### Scenario: A country that requires a custom field

- **WHEN** CO requires "Certificación RFA", not marked for the EUDR, and its template is downloaded
- **THEN** the cell over "Certificación RFA" reads "OBLIGATORIO" in white on blue, as the other
  mandatory columns, and its header is on the light blue tint

#### Scenario: The analysis results in Excel

- **WHEN** the user downloads the analysis results in Excel
- **THEN** rows 1 to 3 look like the template's without the EUDR marks: no "EUDR" in row 1 and every
  header on the light blue tint; the layers' result columns have the blue in row 1 and the tint in
  row 2, and each farm's row has the thin borders

#### Scenario: Uploading a file with the new look

- **WHEN** a filled template, an Excel example or an Excel download with this look is uploaded
- **THEN** its farms are read with the same values as from a file with the earlier look

### Requirement: A search keeps the page where it is

Typing in a search field of the web, and clearing it, SHALL update the page's `?search=` without
scrolling the page, without fetching the page again from the server and without changing the text
in the field. A selector that keeps its value in the URL, such as the results map's layer
(`?selectedMap=`), SHALL update it the same way. A change of the URL from outside the field, such
as the browser's back button, SHALL still show in the field.

#### Scenario: Typing on a phone

- **WHEN** at 375 px, with the page scrolled down to stage 2's results, the user types "Ana" in the
  search
- **THEN** the page keeps its scroll position, the list narrows to the matching farms, and the
  field reads "Ana"

#### Scenario: Clearing

- **WHEN** the user presses "Borrar la búsqueda"
- **THEN** the field empties, `?search=` leaves the URL and the page keeps its scroll position

#### Scenario: Choosing the map's layer

- **WHEN** the user chooses another layer in the results map's selector
- **THEN** `?selectedMap=` takes its id and the page keeps its scroll position

#### Scenario: Back button

- **WHEN** the URL's `?search=` changes from outside the field
- **THEN** the field shows the URL's search

### Requirement: Screen-reader-only text takes no room

Text that only screen readers read SHALL be drawn in a box of 1 px by 1 px, clipped, and SHALL NOT
widen or lengthen the page on any screen. Every such text of the web SHALL use one shared style.
At 375 px the report page SHALL NOT scroll horizontally.

#### Scenario: The report page on a phone

- **WHEN** at 375 px the user opens `/report-generation` with analysis results
- **THEN** the page is 375 px wide, with no horizontal scroll and no blank strip at its right

#### Scenario: The preview's stale notice is announced

- **WHEN** at 375 px the user changes the choice after the preview is shown
- **THEN** screen readers hear "La vista previa no refleja los últimos cambios." from a status
  region of 1 px by 1 px, and the page still has no horizontal scroll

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

