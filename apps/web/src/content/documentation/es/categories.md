## Categorías de capas

:::summary
- Cada país agrupa sus capas en **categorías**, como Deforestación, Áreas protegidas o Frontera agrícola.
- La categoría dice qué cuenta como **observación**: coincidir con la capa o quedar fuera de ella.
- Una parcela tiene observaciones cuando supera el **umbral** de su categoría.
:::

Cada categoría tiene nombre, ícono, color, umbral y los textos de sus dos resultados, y marca una de dos cosas:

- **Lo que se debe evitar** (pérdida de bosque, áreas protegidas): la observación es el porcentaje de la parcela que coincide con la capa.
- **Lo permitido** (frontera agrícola): la observación es lo que queda fuera. Sin observaciones, se muestra la parte dentro.

### ¿Cuándo una parcela tiene observaciones?

Cuando su observación supera el umbral de la categoría. Si no, queda **sin observaciones**, con el texto de la categoría, como "Sin pérdida detectada". Es un hallazgo técnico sobre lo que las capas detectaron en su período: concluir que el riesgo es despreciable corresponde al operador, no a Monbo. Sin umbral propio, se usa el general, {{deforestationThreshold}}. Una capa **sin dato** (N/D) no es sin observaciones por sí sola (ver [Cómo calculamos](#calculation)).

Categorías y umbrales por país: [Capas por país](#layers).

:::details[Más detalle: la misma parcela en las dos categorías]
Una parcela coincide en un 30% con una capa, y la categoría tiene umbral 0%:

```
lo que se debe evitar:  observación = 30%             → con observaciones
lo permitido:           observación = 100% − 30% = 70% → con observaciones
```

Si la parcela coincidiera en un 100%, en la primera tendría una observación de 100% y en la segunda de 0%: quedaría sin observaciones solo en la segunda.

En lo permitido, el porcentaje que se muestra calza con el resultado: sin observaciones, la parte dentro de la capa (una parcela toda dentro muestra 100%, no 0%); con observaciones, la parte fuera. El Excel y el GeoJSON llevan siempre la parte dentro, para ordenar y filtrar.
:::

:::details[Más detalle: los 0 y 1 de la capa]
Cada capa es un raster: sus píxeles valen **1** donde está lo que la capa representa y **0** en el resto. El raster no dice si eso es bueno o malo; lo dice la categoría:

```
lo que se debe evitar:  observación = parte de la parcela sobre píxeles 1
lo permitido:           observación = parte de la parcela sobre píxeles 0
```

Los píxeles sin dato, y la parte de la parcela fuera de la zona que cubre la capa, cuentan como 0: en lo que se debe evitar nunca suman a la observación, y en lo permitido sí suman. Una parcela completamente fuera de la capa sigue quedando sin dato (N/D).

Con varias capas en una categoría, el resultado sale de las que tienen dato: con observaciones si alguna las tiene; si no, sin observaciones si al menos una capa no las tiene; sin dato solo si ninguna capa tiene resultado.
:::
