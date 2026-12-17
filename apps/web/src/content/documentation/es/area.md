## Superficie de las parcelas

:::summary
- La superficie de una parcela se **calcula** a partir de las coordenadas de su borde, sobre la forma real de la Tierra.
- Si la parcela es un punto, se usa la **superficie declarada**.
- Es la superficie en hectáreas de las tablas y del reporte, y con ella se miden los traslapes.
:::

### ¿Cómo se calcula la superficie de una parcela?

A partir de sus coordenadas, no de la superficie declarada. Se mide sobre el **elipsoide terrestre** (WGS84, el modelo de la Tierra del GPS), sin pasar por un mapa plano, que deformaría las superficies según la zona. El cálculo suma, por cada lado del borde, la superficie entre ese lado y el ecuador: la misma idea que la fórmula de Gauss (ver [Cómo calculamos](#calculation)), sobre la Tierra curva.

Se **restan los huecos** y se **suman las partes**: una parcela de 10 ha con una laguna de 1 ha mide 9 ha.

### ¿Y si la parcela es un punto?

Usa la **superficie declarada** (ver [Carga de las parcelas](#upload)). Para los traslapes y el análisis territorial se trata como un **círculo** con esa superficie: un punto de 1 ha recibe un radio de unos 56 m.

:::details[Más detalle: polígonos inválidos, el círculo de un punto y el porcentaje de cada capa]
- Un polígono inválido (ver [Validación de polígonos](#validation)) no tiene superficie, así que no recibe un porcentaje en ninguna capa.
- Las tablas y el reporte muestran la superficie declarada del punto, no la del círculo.
- El orden en que se escribieron los puntos del borde (en el sentido del reloj o al revés) no cambia el resultado.
- El círculo de un punto es una **aproximación** de la superficie declarada. Se dibuja en grados de latitud y longitud, y un grado de longitud cubre menos terreno mientras más lejos se está del ecuador. Por eso el círculo queda más angosto de este a oeste y cubre algo menos de terreno que el declarado: 1,5% menos a 10° de latitud y 13% menos a 30°.
- El porcentaje de cada capa no divide por esta superficie. Compara dos superficies medidas sobre la propia capa (ver [Cómo calculamos](#calculation)). Esta superficie solo decide si la parcela se puede analizar.
:::

[Detalle técnico del cálculo de superficie (en inglés)](https://github.com/undp/monbo/blob/dev/docs/polygon_area_calculation.md)
