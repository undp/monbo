## ADDED Requirements

### Requirement: A drop shows what it added

When the files dropped on a method's drop zone have been read and at least one of them was listed, the step SHALL do two things:

- **Summarize the drop in that method's drop zone**, under its call to action: the file's name, or "N archivos" ("N files") for several, then " · " and the farms they listed ("5 parcelas", with a check) when they can all be uploaded, or "V de N válidas" ("V of N valid") in the warning colour when one of them can't. Method 3 SHALL show the line under its two drop zones. The line SHALL go away when none of those files is in the list any more, and SHALL be replaced by the next drop's. It SHALL show only on the method the files were dropped on.
- **Scroll the page to the block of the first file the drop listed**, smoothly, or without animation when the user's system asks for reduced motion. The block SHALL end up below the application header, not under it.

A file that isn't listed (an Excel without coordinates on method 1) SHALL be left out of the line and SHALL NOT be scrolled to. Opening the page with a list that is already there SHALL NOT scroll it.

#### Scenario: One file

- **WHEN** the user drops `03_fincas.xlsx` with 5 valid farms on method 1
- **THEN** the drop zone reads "03_fincas.xlsx · 5 parcelas" with a check, and the page scrolls smoothly to that file's block

#### Scenario: A rejected file

- **WHEN** the dropped Excel has 5 farms, one of which has an error
- **THEN** the drop zone reads "03_fincas.xlsx · 0 de 5 válidas" in the warning colour

#### Scenario: Several files

- **WHEN** the user drops 3 valid Excel files with 12 farms between them
- **THEN** the drop zone reads "3 archivos · 12 parcelas", and the page scrolls to the first file's block

#### Scenario: Reduced motion

- **WHEN** the user's system asks for reduced motion and a file is dropped
- **THEN** the page moves to the file's block without a smooth scroll

#### Scenario: The file is removed

- **WHEN** the user removes the file the drop zone summarizes
- **THEN** the line goes away

#### Scenario: Back on the page

- **WHEN** the user returns to the upload page with files already listed
- **THEN** the page doesn't scroll and no drop zone shows a summary

### Requirement: Removing several sources asks first

When the list has more than one source (files or drawn farms), "Quitar todos" SHALL open a confirmation dialog in the warning style of the dialog that guards the analysis. It SHALL say how many sources leave the list and that this can't be undone. "Cancelar" SHALL close it and keep the list. "Quitar todos", in the error colour, SHALL empty the list. With one source, "Quitar todos" SHALL remove it at once, without a dialog. Emptying the list SHALL still drop nothing else, as "Confirming the list keeps the results that still describe it" says.

#### Scenario: Several files

- **WHEN** the list has 2 Excel files and a drawn farm and the user presses "Quitar todos"
- **THEN** a dialog asks to confirm removing the 3 sources, and the list is unchanged until the user answers

#### Scenario: Cancelling

- **WHEN** the user presses "Cancelar" in that dialog
- **THEN** it closes and the 3 sources stay

#### Scenario: Confirming

- **WHEN** the user presses "Quitar todos" in that dialog
- **THEN** the list is empty

#### Scenario: One source

- **WHEN** the list has only one Excel and the user presses "Quitar todos"
- **THEN** the Excel leaves the list at once, without a dialog
