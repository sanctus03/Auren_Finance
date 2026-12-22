# Sistema de diseño (desde la 1.7.6)

Cómo se ve Auren Finance y por qué. Sirve de guía para cualquier cambio visual: si algo nuevo no encaja con estas reglas, se cambia el cambio, no las reglas (o se actualiza este documento a propósito).

En la 1.7.6 santiago pidió un rediseño gráfico radical: **estética más Apple, 3D realista, redondeado, agradable, útil y simplificado**, sin el brillo animado que pasaba igual por todas las pantallas. La 1.6.5–1.6.8 había ido acumulando capas de efectos (burbujas, gemas, gel, rayas de luz, halos, destellos); la 1.7.6 los sustituye por **pocos materiales bien hechos**.

## Las cinco ideas

1. **El cristal es para lo que flota.** La barra de pestañas, la cabecera al desplazar, las hojas que suben y el botón flotante son de **cristal de verdad** (desenfoque + saturación + filo de luz). El contenido va en **tarjetas de material**: casi opacas, limpias, con una sombra suave que las despega del fondo. Así se lee mejor y el cristal destaca donde tiene sentido (como en iOS).
2. **Profundidad física, no decoración.** El 3D sale de la luz y la sombra reales: cada superficie tiene una sombra de contacto corta y una sombra ambiental amplia y difusa, y un filo de luz de medio píxel arriba (la luz que pega en el canto). Nada de reflejos pintados, halos ni rayas de luz.
3. **Se mueve cuando lo tocas.** Las animaciones responden al dedo (pulsar, inclinar, deslizar, abrir una hoja), empiezan al apoyar el dedo y vuelven con un muelle suave. **No hay animaciones decorativas que se repitan solas** (el «Destello» de la 1.6.8 ya no existe).
4. **Menos colores, más jerarquía.** Fondo gris muy claro (u oscuro casi negro), tarjetas blancas (o gris grafito), texto en dos niveles y **un solo color de acento por cosa**. Los iconos de las cabeceras de tarjeta son símbolos sencillos del color de su sección; los iconos de las listas van en **azulejos** redondeados (como los de Ajustes de un móvil).
5. **Redondeado y concéntrico.** Esquinas grandes y suaves; lo que va dentro de una tarjeta tiene esquinas algo más pequeñas que la tarjeta, para que los bordes «encajen».

## Fichas de diseño (`src/compartido/tema.ts`)

### Colores

| Ficha | Claro | Oscuro | Para qué |
|---|---|---|---|
| `fondo` | `#F2F2F7` | `#000000` | Fondo de la app (debajo del aura). |
| `tarjeta` | `#FFFFFF` | `#1C1C1E` | Superficie sólida (modo sin transparencias). |
| `material` | `rgba(255,255,255,0.80)` | `rgba(28,28,30,0.80)` | Tarjetas: dejan pasar un poco el aura. |
| `elevada` | `#FFFFFF` | `#2C2C2E` | Lo que va encima de una tarjeta oscura (hojas, pastillas elegidas). |
| `texto` | `#1D1D1F` | `#F5F5F7` | Texto principal. |
| `textoSecundario` | `#6E6E73` | `#98989D` | Texto de apoyo (contraste ≥ 4,5:1 sobre la tarjeta). |
| `separador` | `rgba(60,60,67,0.14)` | `rgba(255,255,255,0.10)` | Líneas finas entre filas. |
| `relleno` | `rgba(118,118,128,0.12)` | `rgba(118,118,128,0.24)` | Carriles de barras, campos, controles segmentados. |
| `primario` | `#0E7C66` | `#34C3A3` | Color de la marca (se mantiene). |

Los colores con significado (`ingreso`, `gasto`, `aviso`, `ahorro`, `inversion`) se mantienen como en la 1.7.5, que ya están revisados para contraste.

**Aura del fondo**: solo dos luces muy suaves arriba (verde de la marca a la izquierda y azul a la derecha) que se funden con el fondo antes de media pantalla. Abajo, el fondo es liso.

### Radios

| Ficha | Valor | Uso |
|---|---|---|
| `radio.s` | 12 | Campos, controles segmentados, celdas del calendario. |
| `radio.m` | 18 | Superficies dentro de una tarjeta, botones de acción rápida. |
| `radio.l` | 26 | Tarjetas. |
| `radio.xl` | 32 | Tarjeta del dinero total, hojas que suben. |
| `radio.total` | 999 | Pastillas y botones con forma de cápsula. |

Los azulejos de icono usan un radio del 27 % de su lado.

### Elevación (`elevacion(c, nivel)`)

Una sola función da todas las sombras, para que la luz venga siempre del mismo sitio (arriba):

- **Nivel 1 — tarjeta**: filo de luz arriba por dentro + contorno de medio píxel + sombra de contacto corta + sombra ambiental amplia y muy difusa.
- **Nivel 2 — destacado** (dinero total, botón flotante, barra de pestañas): lo mismo, más alto y más difuso.
- **Nivel 3 — hoja**: sombra grande hacia arriba.
- **Pulsado**: la sombra se acorta (la superficie se acerca al fondo), y vuelve al soltar.

### Cristal (`vidrio(c, grosor)`)

Solo para lo que flota. Relleno translúcido + `backdrop-filter: blur(…) saturate(180%)` en la web + filo de luz de medio píxel arriba + contorno de medio píxel. Con «Sin transparencias» (Ajustes → Accesibilidad) se vuelve sólido.

### Tipografía

- La fuente del sistema (SF Pro en el iPhone, Roboto en Android).
- **Las cifras de dinero usan la versión redondeada** (SF Pro Rounded en el iPhone y en Safari: `ui-rounded`) con números de ancho fijo, para que no bailen al cambiar.
- Los títulos grandes llevan el espaciado entre letras un poco cerrado; el texto normal, sin tocar.
- Las cabeceras de tarjeta: 17 px seminegrita, con su símbolo del color de la sección delante.

## Componentes

- **Tarjeta**: material + elevación 1 + radio 26. Cabecera = símbolo de color (sin burbuja) + título. Si se puede pulsar: se hunde un 3 % y se inclina un poco hacia el dedo (3D), con la sombra más corta; al soltar vuelve con un muelle.
- **Dinero total** y cabecera del detalle de cuenta: comparten `tarjetaDeColor` (`tema.ts`) con su círculo y cápsulas translúcidos. La tarjeta de la marca, como una tarjeta de pago: degradado verde profundo, filo de luz arriba, sombra de su color. Sin círculos decorativos. Las cuentas van en pastillas de cristal blanco muy suave.
- **Azulejo de icono** (`GemaIcono`): cuadrado redondeado de color con un degradado muy ligero (más claro arriba) y el símbolo en blanco. Sin brillos.
- **Botones**: principal = cápsula del color de la marca con sombra de su color; secundario = cápsula teñida (color al 12 %) con el texto del color; peligro = igual, en rojo.
- **Selector de opciones**: carril gris con la opción elegida en una pastilla blanca que flota (como un control segmentado); si las opciones no caben en una fila, pastillas sueltas y la elegida en el color de la marca.
- **Campos**: relleno gris, sin bordes ni sombras hundidas; al escribir, anillo del color de la marca.
- **Interruptor**: como el de un iPhone (carril verde, bola blanca con sombra).
- **Barras de progreso**: carril gris y relleno de color liso con un degradado muy ligero. Sin brillo de gel.
- **Barra de pestañas**: cristal flotante; la pestaña elegida tiene una pastilla que **se desliza** hasta ella, y su icono pasa a la versión rellena.
- **Hojas**: suben con la curva de las hojas de iOS, cristal grueso, asa arriba y el fondo se oscurece un poco.
- **Gráficos**: el circular sigue en 3D, con luz realista (cara de arriba iluminada, paredes en sombra según hacia dónde miran, sombra suave en el suelo) y colores vivos; las líneas, como en una app de bolsa (línea limpia, área con degradado que se desvanece, puntos blancos con borde de color).
- **Calendario**: celdas planas y redondeadas; solo se tiñen los días con gasto (rojo según la intensidad) o solo con ingresos (verde); los días vacíos son transparentes; hoy, un círculo del color de la marca; el elegido, un anillo; pulsado, el gris de relleno.
- **Título grande**: va dentro del desplazamiento y se va con él. La barra compacta de cristal (muesca + 44 px, título de 17 seminegrita centrado) es transparente en reposo y aparece con un fundido de 180 ms al pasar de 40 px (en Inicio, el logo flota y el cristal sale tras 8 px).
- **Ojo del modo privado**: botón redondo de 40 px arriba a la derecha, en todas las pantallas. En las pestañas va en la barra compacta (`accion={<BotonModoPrivado />}`); en el resto lo pone la pila sola (`AccionesCabecera`), detrás de las acciones propias de la pantalla.
- **Sombras de color en modo oscuro**: sobre negro una sombra verde parece un halo, así que `sombraDeColor` usa una sombra negra y solo un toque tenue del color (opacidad 0,2).

## Movimiento

- Pulsar: lo hace el componente `Pulsable` (`src/compartido/componentes/Pulsable.tsx`), igual en toda la app. Los botones, chips y baldosas se hunden al apoyar el dedo (escala 0,97 en 100 ms) y vuelven con un muelle corto al soltar (sin rebote exagerado); las **filas de lista** se resaltan con el gris de relleno, sin hundirse (como iOS); las **tarjetas** se hunden y se inclinan hacia el dedo.
- Aparecer: al entrar en una pantalla, los bloques suben 12 px y se funden en 380 ms, escalonados 35 ms. Sin giros.
- Pestañas: la pastilla se desliza con la curva de iOS (`cubic-bezier(0.32, 0.72, 0, 1)`).
- Con **«Movimiento: mínimo»** (o el ajuste del móvil) no hay desplazamientos ni inclinaciones: solo cambios de opacidad.

## Lo que se quitó en la 1.7.6

`Destello` (el barrido de luz al montar cada tarjeta), `reflejoCristal`, `REFLEJO_LENTE`, `BRILLO_TECLA`, `RAYA_BLOQUE`, `burbujaColor`, `degradadoGel`, `tuboGel`, `sombraGel`, `sombraTecla`, `sombraLente`, `canica`, `bloqueColor`, `PASTILLA_SOBRE_COLOR`, `relieveInterior`, `relieveTintado`, `hueco`, `superficieCristal`, `sombraCristal` y el brillo que seguía al dedo. Todos se han borrado de `tema.ts` (y `efectos/gelatina.ts`, junto con las claves de paleta sin uso: `cristal`, `cristalBarra`, `cristalBorde`, `cristalBrillo`, `cristalReflejo`, `cristalSombra`, `cristalCaustica`, `aura3`, `aura4`, `relieveLuz`, `relieveBajo`, `cantoSombra`, `burbujaBorde`, `huecoSombra`, `huecoLuz`, `tarjetaSuave`, `avisoSuave`). Se sustituyen por `material`, `elevacion`, `vidrio`, `azulejo`, `relleno` y `tinte`.
