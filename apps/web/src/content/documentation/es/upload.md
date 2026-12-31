## Carga de las parcelas

:::summary
- Hay cuatro formas de cargar las parcelas, y se pueden combinar.
- Una parcela puede ser un polígono (su borde) o un punto (su ubicación).
- Un punto lleva la superficie declarada, o 4 ha si no se indica.
:::

### ¿Qué forma de carga uso?

- **Plantilla Excel:** tienes las coordenadas de cada parcela como texto (WKT o GeoJSON).
- **Archivo geográfico:** tus parcelas están en un GeoJSON, KML/KMZ o Shapefile con sus datos.
- **Archivo geográfico + Excel:** tus parcelas están en un archivo geográfico (por ejemplo, de Google Earth) y sus datos en un Excel; se unen por ID.
- **Dibujar en el mapa:** tus parcelas no están en un archivo, o son pocas.

Al elegir un método, el panel «Cómo hacerlo» muestra sus pasos, su plantilla y un ejemplo. Los datos obligatorios dependen del país.

### ¿Qué geometrías se aceptan?

- **Polígonos** sin **huecos**, de una o **varias partes**. Con huecos se cargan como error de geometría y no se analizan ([Validación de polígonos](#validation)).
- **Puntos**, cuando solo se conoce la ubicación de la parcela.

Las coordenadas son longitud y latitud en grados (WGS84, el sistema del GPS). Un polígono debe terminar en su primera coordenada. Una línea, o una coordenada fuera de rango, se rechaza al cargar.

### ¿Qué superficie tiene un punto?

La **superficie declarada** en el Excel o en el archivo geográfico, o **4 ha** si no se indica. Al dibujar un punto, la superficie es obligatoria. Ver [Superficie de las parcelas](#area).

### ¿Cómo escribo los números?

En español, los decimales van con **coma** (`3,5`); en inglés, con **punto** (`3.5`).

:::details[Más detalle: números y errores]
En un archivo, un número con otro formato es un error, y el mensaje explica la regla del idioma de la página; la fila de ejemplo de la plantilla muestra el formato. También se rechaza un número de un archivo que puede leerse como mil o como decimal, como «1.200» o «1,200»: escríbelo sin separador de miles (1200). Un grupo de miles nunca empieza con cero: «0.500» es un error, y medio se escribe «0,5». La superficie y la cantidad de producción no pueden ser negativas. Al dibujar, el número se lee en el formato del idioma de la página. Los números de una celda numérica de Excel, y los decimales con punto de un archivo geográfico, se leen tal cual.

Una fila con un problema propio dice **Con error**, y su ícono explica qué corregir. Un archivo con algún error no se carga: sus demás filas quedan **Excluidas**, y un error del archivo entero, como una columna que falta, se lista en los errores del archivo. Solo las filas de un archivo sin errores dicen **Cargada**. Si la validación rechaza una parcela, el aviso dice cuál y qué corregir.
:::

:::details[Más detalle: nombres de atributos, sistemas de coordenadas y límites]
**Datos por país.** La plantilla y los ejemplos de cada método se hacen para el país que elegiste al comienzo: sus columnas, las que son «OBLIGATORIO» y los campos que el país agregó. Un país puede exigir región, asociación o documentos, o desactivarlos; un dato desactivado no se lee. Las descargas esperan a que carguen los campos del país y, si fallan, piden recargar la página.

**Nombres de atributos.** En «Archivo geográfico», los datos de cada parcela se leen de estos atributos (en GeoJSON, KML o KMZ · en Shapefile). Las mayúsculas no importan.

- Obligatorios: productor (`producerName` · `PRODUCTOR`), fecha de producción (`productionDate` · `FECHA_PROD`), cantidad (`productionQuantity` · `CANTIDAD`), unidad (`productionQuantityUnit` · `UNIDAD`) y cultivo (`cropType` · `CULTIVO`), y los que tu país marque como obligatorios.
- Opcionales: fecha de fin de producción (`productionDateEnd` · `FECHA_FIN`), solo si es un rango; ID (`id` · `ID`), superficie en hectáreas (`area` · `AREA_HA`), región (`region` · `REGION`), asociación (`association` · `ASOCIACION`) y país (`ProducerCountry` · `PAIS`), que solo se compara con el país elegido; documentos (`documentName1` a `documentName3` · `DOC1_NOM` a `DOC3_NOM`, `documentUrl1` a `documentUrl3` · `DOC1_URL` a `DOC3_URL`). La región, la asociación y los documentos se leen solo si tu país los tiene activos.

Un campo que tu país agregó se lee por su clave o su nombre (en un Shapefile, la clave en mayúsculas), y el panel «Archivo geográfico» lista los nombres que acepta tu país.

También se aceptan los encabezados de la plantilla Excel y los nombres del GeoJSON de la EUDR (`ProducerName`, `Area`, `ProducerCountry`). Un GeoJSON descargado de Monbo se puede volver a cargar tal cual. En un KML o KMZ sin atributo de ID, el ID de la parcela es el nombre del elemento (placemark). Una superficie de 0 cuenta como no indicada. Las fechas se escriben `dd/mm/aaaa` o `aaaa-mm-dd`, con el día primero.

**Sistemas de coordenadas.** Un archivo geográfico en otro sistema (por ejemplo, UTM) se convierte a WGS84 al leerlo. Un GeoJSON, KML o KMZ sin sistema declarado se lee como WGS84. Un Shapefile **sin su archivo `.prj` se rechaza**, porque sin él no se sabe dónde están sus coordenadas. Las alturas (Z) se descartan.

**Límites.** Un archivo geográfico puede pesar hasta 20 MB, y un `.zip` o `.kmz` puede ocupar hasta 200 MB descomprimido. Un `.zip` puede traer varios Shapefiles, por ejemplo uno de polígonos y otro de puntos. Cada carga admite hasta 5.000 parcelas, y cada parcela hasta 10.000 ha, 50.000 vértices y 50 km de lado a lado. Una parcela más grande se rechaza y el aviso dice cuál.
:::

[Detalle técnico de la carga (en inglés)](https://github.com/undp/monbo/blob/dev/docs/architecture.md#how-farms-come-in)
