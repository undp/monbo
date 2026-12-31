## Farm upload

:::summary
- There are four ways to upload farms, and they can be combined.
- A farm can be a polygon (its boundary) or a point (its location).
- A point takes its declared area, or 4 ha if none is given.
:::

### Which way should I use?

- **Excel template:** you have each farm's coordinates as text (WKT or GeoJSON).
- **Geo file:** your farms are in a GeoJSON, KML/KMZ or Shapefile with their data.
- **Geo file + Excel:** your farms are in a geo file (for example, from Google Earth) and their data in an Excel; they are joined by ID.
- **Draw on the map:** your farms aren't in a file, or there are only a few.

In the upload you choose a method, and the "How to do it" panel shows its steps, its template and an example. The required data depend on the country.

### Which geometries are accepted?

- **Polygons** without **holes**, in one or **several parts**. With holes they are read, but they are a geometry error and are not analysed ([Polygon validation](#validation)).
- **Points**, when only the farm's location is known.

Coordinates are longitude and latitude in degrees (WGS84, the GPS system). A polygon must end on its first coordinate. A line, or a coordinate out of range, is rejected on upload.

### What area does a point have?

The **area declared** in the Excel or in the geo file, or **4 ha** if none is given. When drawing a point, its area is required. See [Farm area](#area).

### How do I write numbers?

In English, decimals take a **point** (`3.5`); in Spanish, a **comma** (`3,5`).

:::details[More detail: numbers and errors]
In a file, a number in another format is an error, and the message explains the rule of the page's language; the template's example row shows the format. A number in a file that can be read as a thousand or as a decimal, such as "1.200" or "1,200", is rejected too: write it without a thousands separator (1200). A group of thousands never starts with zero: "0,500" is an error, and a half is written "0.5". The area and the production quantity can't be negative. When drawing, the number is read in the format of the page's language. Numbers in an Excel number cell, and decimals with a point in a geo file, are read as they are.

A row with a problem of its own says **Error**, and its icon explains what to fix. A file with any error is not uploaded: its other rows are **Excluded**, and an error of the whole file, such as a missing column, is listed in the file's errors. Only the rows of a file without errors say **Loaded**. If a farm is refused when validating, the notice says which one and what to fix.
:::

:::details[More detail: attribute names, coordinate systems and limits]
**Data by country.** The template and the examples of each method are made for the country you chose at the start: its columns, which of them are "MANDATORY", and the fields the country added. A country can require region, association or documents, or turn them off; a turned-off one is not read. The downloads wait for the country's fields to load and, if they fail, ask you to reload the page.

**Attribute names.** In "Geo file", each farm's data is read from these attributes (in GeoJSON, KML or KMZ · in a Shapefile). Case doesn't matter.

- Required: producer (`producerName` · `PRODUCTOR`), production date (`productionDate` · `FECHA_PROD`), quantity (`productionQuantity` · `CANTIDAD`), unit (`productionQuantityUnit` · `UNIDAD`) and crop (`cropType` · `CULTIVO`), and those your country marks as required.
- Optional: production end date (`productionDateEnd` · `FECHA_FIN`), only for a range; ID (`id` · `ID`), area in hectares (`area` · `AREA_HA`), region (`region` · `REGION`), association (`association` · `ASOCIACION`) and country (`ProducerCountry` · `PAIS`), which is only checked against the selected country; documents (`documentName1` to `documentName3` · `DOC1_NOM` to `DOC3_NOM`, `documentUrl1` to `documentUrl3` · `DOC1_URL` to `DOC3_URL`). Region, association and documents are read only if your country has them on.

A field your country added is read by its key or its name (in a Shapefile, the key in capitals), and the "Geo file" panel lists the names your country accepts.

The Excel template's headers and the EUDR GeoJSON names (`ProducerName`, `Area`, `ProducerCountry`) are accepted too. A GeoJSON downloaded from Monbo can be uploaded again as it is. In a KML or KMZ with no ID attribute, the farm's ID is the placemark's name. An area of 0 counts as not given. Dates are written `dd/mm/yyyy` or `yyyy-mm-dd`, day first.

**Coordinate systems.** A geo file in another system (UTM, for example) is converted to WGS84 when it is read. A GeoJSON, KML or KMZ with no declared system is read as WGS84. A Shapefile **without its `.prj` file is rejected**, because without it there is no way to know where its coordinates are. Heights (Z) are dropped.

**Limits.** A geo file can weigh up to 20 MB, and a `.zip` or `.kmz` can take up to 200 MB uncompressed. A `.zip` can hold several Shapefiles, for example one of polygons and one of points. Each upload takes up to 5,000 farms, and each farm up to 10,000 ha, 50,000 vertices and 50 km from side to side. A larger farm is refused, and the notice says which one.
:::

[Technical detail of the upload](https://github.com/undp/monbo/blob/dev/docs/architecture.md#how-farms-come-in)
