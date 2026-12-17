## Cómo calculamos

:::summary
- Cada parcela se cruza con cada capa. El resultado es **qué porcentaje de su superficie coincide con la capa**.
- Un píxel que la parcela cubre solo en parte cuenta solo por esa parte.
- La categoría de la capa dice si ese porcentaje es una observación (ver [Categorías de capas](#categories)).
:::

### ¿Qué es una capa?

Una cuadrícula de **píxeles**, por ejemplo de 30 × 30 m, en la que cada píxel marca o no lo que la capa representa: pérdida de bosque, un área protegida o la frontera agrícola. Las capas de cada país, con sus fuentes, fechas y resolución, están en [Capas por país](#layers).

### ¿Cómo se calcula el porcentaje?

```
% = superficie de la parcela que coincide con la capa ÷ superficie total de la parcela × 100
```

Si el borde de la parcela corta un píxel, **cuenta solo la parte que queda dentro**.

Por ejemplo, en una capa de deforestación con píxeles de 30 × 30 m (900 m² cada uno), una parcela de 1 ha (10.000 m²) cubre completos 2 píxeles con pérdida, y su borde deja dentro 300 m² de un tercero:

![Una parcela de 1 ha sobre los píxeles de la capa: cubre completos dos píxeles con pérdida de 900 m² y, de un tercero que corta su borde, quedan dentro 300 m²](/images/documentation/farm_percentage_example.svg)

```
900 + 900 + 300 = 2.100 m² con pérdida
2.100 de 10.000 m² = 21%
```

En una categoría como Deforestación, una parcela sobre el umbral de su categoría se muestra como **«Requiere verificación»** en esa capa; con el umbral o menos, como **«Sin pérdida detectada»**. Los umbrales están en [Capas por país](#layers); sin uno propio, se usa el general, {{deforestationThreshold}}.

### ¿Por qué aparece N/D?

Una parcela queda **sin dato (N/D)**, en lugar de 0%, cuando no se puede medir:

- su superficie es 0;
- está completamente fuera de la zona que cubre la capa;
- la capa no se pudo leer en ese momento.

En el mapa aparece en su propia pestaña, **Sin dato**, y no suma en el contador de parcelas sin observaciones. No es un resultado sin observaciones: no se pudo medir.

:::details[Más detalle: una parcela más chica que un píxel]
Una parcela más chica que un píxel (menos de 900 m² con píxeles de 30 m) queda **No evaluable**: cuenta como sin dato y conviene verificarla con imágenes de mayor resolución.
:::

:::details[Más detalle: cómo se mide la superficie de cada trozo]
La parcela y cada trozo de píxel dentro de ella son polígonos: se definen por sus esquinas. Su superficie se calcula con la **fórmula del área de Gauss** (o del cordón de zapato):

```
A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |
```

Se recorren las esquinas en orden; cada lado forma un triángulo con el origen (0, 0), que suma si el lado avanza en un sentido y resta si vuelve en el otro. Lo de fuera se suma y se resta, así que se anula: solo queda la superficie de adentro. Por eso sirve para cualquier forma, como un píxel cortado.

El trozo de 300 m² del ejemplo tiene sus esquinas en (0, 0), (30, 0), (30, 5) y (0, 15), en metros:

![Un píxel con pérdida de 900 m² cortado por el borde de la parcela: el trozo de adentro, de 300 m², con las coordenadas de sus esquinas](/images/documentation/loss_pixel_partial.svg)

Cada lado aporta un término:

```
lado                xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ
(0, 0)  → (30, 0)    0 · 0  − 30 · 0  =   0
(30, 0) → (30, 5)   30 · 5  − 30 · 0  = 150
(30, 5) → (0, 15)   30 · 15 −  0 · 5  = 450
(0, 15) → (0, 0)     0 · 0  −  0 · 15 =   0
                                 suma = 600

A = ½ · 600 = 300 m²
```

Los dos lados que pasan por el origen no forman triángulo y suman 0. Los otros dos dan los triángulos del dibujo: ½ · 150 = 75 m² y ½ · 450 = 225 m².

![El trozo de 300 m² dividido en los triángulos que forman sus lados con el origen: 75 m² y 225 m²](/images/documentation/gauss_area_formula.svg)

La superficie de la parcela se calcula igual, un contorno cerrado a la vez: la fórmula da la superficie del borde exterior de cada parte y la de cada hueco, los huecos se restan de su parte y las partes se suman. Una parcela de 10 ha con un hueco de 1 ha mide 9 ha.
:::

:::details[Más detalle: el límite del método]
La precisión llega hasta el píxel. Si una capa marca un píxel, todo el píxel cuenta como marcado: el cálculo reparte cada píxel exactamente entre la parcela y su entorno, pero no puede saber en qué parte del píxel está, por ejemplo, la pérdida de bosque. Esa precisión depende de la resolución de cada capa, no del cálculo.

Cada capa tiene además sus propias definiciones y fechas, así que una misma parcela puede tener porcentajes distintos en capas distintas. Los alcances de cada capa están en [Alcances y límites](#limits).
:::

:::details[Más detalle: cómo se escriben los porcentajes]
El informe y las tablas redondean cada porcentaje y, en algunos casos, lo escriben con un signo en lugar de la cifra. En lo que se debe evitar, cada texto dice si la parcela cuenta como parcela con observaciones en esa capa:

- **< X%**, donde X es el umbral de la categoría: la observación está en el umbral o por debajo. La parcela cuenta como sin observaciones en esa capa y no se muestra la cifra exacta.
- **> X%**: la observación supera el umbral, pero al redondear queda en el umbral. Cuenta como observación.
- **< 0,1%**: el umbral de la categoría es 0 y la observación es mayor que 0, pero al redondear queda en 0. Cuenta como observación.
- **> 99,9%**: la observación es menor que 100%, pero al redondear queda en 100%.
- **0%**: nada de la parcela es una observación.

En lo permitido se muestra siempre la parte dentro de la capa: **100%** si la parcela está toda dentro y **> 99,9%** si le falta muy poco. Si X es 100% menos el umbral, **> X%** indica que apenas supera ese mínimo y **< X%**, que no lo alcanza por muy poco: cuenta como parcela con observaciones. **0%** y **< 0,1%** indican que nada, o casi nada, de la parcela está dentro.
:::

:::details[Más detalle: huecos, varias partes y coordenadas de la capa]
- Un polígono inválido, o con huecos, no se analiza, así que no es «sin dato»: es un error de geometría (ver [Validación de polígonos](#validation)). Si tiene varias partes, se suma lo que coincide en todas y se divide por su superficie total. Cada parcela recibe un solo porcentaje por capa.
- Una parcela sin resultado no afecta los resultados de las demás.
- Las dos superficies se miden sobre la propia capa, en sus coordenadas, no con las hectáreas de las tablas (ver [Superficie de las parcelas](#area)). Algunas capas están en metros y otras en grados de latitud y longitud. En grados, un grado de longitud cubre menos terreno lejos del ecuador, pero al tamaño de una parcela esa deformación afecta por igual a las dos superficies del porcentaje, así que se cancela al dividir. La proporción es la misma que sobre el terreno.
:::

[Detalle técnico del cálculo (en inglés)](https://github.com/undp/monbo/blob/dev/docs/deforestation_calculation.md)
