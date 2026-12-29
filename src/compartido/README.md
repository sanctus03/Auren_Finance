# Compartido

Piezas reutilizables que usan todas las funcionalidades.

| Archivo | Qué hace |
| --- | --- |
| `entorno.ts` | App real o de prueba: **todos** los nombres de almacenamiento y lo que cambia entre ellas. Los nombres reales no se tocan (hay una prueba). |
| `tema.ts` | Colores (paletas clara y oscura y sus versiones **sólidas**, con los mismos nombres: `fondo`, `tarjeta`, `material`, `elevada`, `texto`, `textoSecundario`, `separador`, `relleno`...), `espacio`, `radio` (12/18/26/32/999), `tipografia`, `fuenteCifras`, `curvas` y las ayudas del diseño 1.7.6: `material`, `elevacion`, `vidrio`, `azulejo`, `tinte`, `rellenoBarra`, `desenfoque`, `fondoAura` y `sombraDeColor` (sombra de color que en oscuro es negra con un toque tenue de color). Los alias antiguos ya se han borrado. `useTema()` da los colores del modo actual y `crearEstilos(...)` crea estilos que cambian solos con el modo. Cambia aquí el aspecto de la app. Ver `docs/diseno/README.md`. |
| `modoSistema.ts` | Si el móvil está en claro u oscuro (`useModoSistema()`), con una sola escucha para toda la app y relectura al volver a ella. Sustituye a `useColorScheme` (ESLint impide importarlo). |
| `efectos/` | Preferencias de **animaciones** y **transparencia** (`efectos.ts`, con `useMovimientoReducido()`), la entrada en cascada (`Aparecer.tsx`: sube 12 px y se funde, solo la primera vez), la inclinación 3D que sigue al dedo (`useInclinacion3D.ts`) y el **efecto de pulsar** (`presion.ts`: las medidas y el cálculo puro del estilo, `estiloPulsado`, con sus pruebas; **no se usa a mano**, lo usa `Pulsable`). |
| `cristal/` | Las piezas flotantes de cristal: la **barra de pestañas** con su pastilla única que se desliza (`BarraPestanas.tsx`), la **cabecera** que se vuelve de cristal al desplazar (`CabeceraCristal.tsx`) y el **fondo de luz** del móvil (`FondoAura.tsx`). |
| `rendimiento/` | Fluidez de las pestañas: `PestanaCongelable` (con `<Activity>` de React, la pestaña que no se ve no se redibuja y sale de la página) y `usePrecargarPestanas` (prepara las demás pestañas en los ratos libres para que el primer toque sea instantáneo). `Pantalla` recuerda dónde te quedaste al desplazar y lo recupera al volver. |
| `fechas.ts` | Trabajar con meses (`AAAA-MM`) y fechas (`AAAA-MM-DD`): sumar meses, días del mes, nombres de meses y días en el idioma elegido... |
| `formato.ts` | Mostrar dinero (`1.234,56 €`, con el punto de los miles también en las cifras de 4 cifras desde la 1.7.5), porcentajes (el único sitio que los escribe, con un espacio fijo antes del «%»), cifras abreviadas para los ejes (`10,5 mil €`) y para el calendario (`1,2k`), y entender importes escritos por el usuario. El formateador de cada moneda se crea una sola vez. |
| `utilidades.ts` | Crear ids únicos (aleatorios e imposibles de adivinar, con `crypto.randomUUID`), limitar números y pedir confirmación antes de borrar. |
| `historialWeb.ts` | Solo web: ignora un `history.go` que sacaría de la app (Expo Router repite a veces el salto atrás). Se carga desde `index.js`; se puede quitar cuando Expo Router proteja `go`. |
| `idioma/` | Traducción de la app al inglés: `t('texto')` y el diccionario. Ver su `README.md`. |
| `componentes/` | Componentes visuales: `Pantalla`, `Tarjeta`, `Boton`, `CampoTexto`, `CampoNumero`, `Interruptor`, `SelectorOpciones`, `SelectorFecha` (campo de fecha que abre las ruedas), `Barras`, `Listas`, `Pulsable` (**la única forma de dibujar algo que se toca**: `variante` `'boton'`, `'fila'` o `'tarjeta'`; ver más abajo), `Icono` (iconos Ionicons y, con el prefijo `mi:`, Material) y los gráficos `GraficoLineas` (puntos y líneas interactivo), `GraficoQuesitos` (gráfico circular siempre en 3D: al tocar un sector se eleva y se separa con una animación) y `GraficoAnillo` (el mismo efecto en forma de anillo). `TarjetaDesplegable` es una tarjeta que se abre y se cierra al tocar su cabecera. `GemaIcono` es el único sitio que dibuja un icono dentro de un azulejo de color (`azulejo` del tema). |
| `componentes/geometria3d.ts` | Los cálculos de la perspectiva 3D del gráfico circular (sin dibujar nada), con sus pruebas en `geometria3d.test.ts`. |
| `componentes/Rueda.tsx` | Una rueda estilo iPhone: una columna que se desliza y se para en una opción. |
| `componentes/RuedaFecha.tsx` | `RuedasFecha` (ruedas Día · Mes · Año o Mes · Año juntas) y `HojaFecha` (ventana con esas ruedas, la fecha en palabras y "Hoy"/"Ayer"). |
| `componentes/HojaInferior.tsx` | Hoja de cristal grueso que sube desde abajo con "Cancelar", un título y "Hecho" (o solo una X si es un menú) y deja libre la barra de inicio del iPhone. |
| `componentes/BaldosaAcceso.tsx` | Baldosa de material pequeña (azulejo, nombre, explicación y cifra) que abre otra pantalla. Se usan de dos en dos. |
| `componentes/SelectorIcono.tsx` y `componentes/SelectorColor.tsx` | Rejilla de iconos (cuadrados grises) y fila de colores (discos lisos) para elegir uno. Los usan los formularios de categoría propia y de objetivo de ahorro (1.7). |
| `componentes/CampoBusqueda.tsx` | Buscador en forma de píldora con lupa y una X para borrar (como el del iPhone). |
| `accesibilidad.test.ts` | Prueba que lee el código (1.7.5): ningún componente usa `accessibilityState` (la web lo ignora; se usan `aria-checked`, `aria-selected`, `aria-expanded` y `aria-disabled`) y `aria-checked` solo va en casillas, interruptores y opciones. |

## Diseño de la 1.7.6: material, cristal solo donde flota y profundidad real

La guía completa está en [`docs/diseno/README.md`](../../docs/diseno/README.md). Resumen de lo que hay en esta carpeta:

- **Tarjetas de material** (`material(c, nivel)` + `elevacion(c, nivel, pulsado)`): relleno casi opaco, filo de luz de medio píxel arriba, contorno de medio píxel, sombra de contacto corta y sombra ambiental amplia. **Sin desenfoque** en las tarjetas.
- **Cristal de verdad** (`vidrio(c, 'fino' | 'grueso')`): solo para lo que flota (barra de pestañas, cabecera, hojas). Desenfoque + saturación en la web; con «Sin transparencias» pasa a opaco.
- **Azulejos de icono** (`azulejo(color, lado)`, usado por `GemaIcono`): cuadrado redondeado con un degradado muy ligero y sombra pequeña. Sin brillos.
- **Campos y carriles**: `c.relleno`, sin bordes ni sombras hundidas; al escribir, anillo del color de la marca. **Botones y chips secundarios**: `tinte(color, oscuro)`. **Barras**: `rellenoBarra(color)`.
- **Movimiento**: `Pulsable` (se hunde un 3 % en 100 ms y vuelve con un muelle de ~380 ms; las filas se resaltan con `relleno` sin hundirse; con *Reducir movimiento* solo se aclara), inclinación 3D de las tarjetas pulsables (máx. 3°, perspectiva 900 px), pastilla única de la barra de pestañas (420 ms, `curvas.ios`) y entrada de hojas con `curvas.ios` (460 ms). No hay animaciones decorativas que se repitan solas: **el «Destello» ya no existe**.
- **Tarjeta de color** (`tarjetaDeColor`, `sombraTarjetaDeColor`, `circuloTranslucido`, `capsulaTranslucida`, `blancoTranslucido`, `alfa`): la «tarjeta de pago» del Dinero total y del detalle de cuenta. Reflejo suave en el 40 % de arriba, filo de luz y sombra de su color; los alfas, el degradado y la sombra son parámetros.
- **Cifras de dinero**: `fuenteCifras` (redondeada) y los estilos de texto `texto.cifra` / `texto.dinero` (números de ancho fijo).

En **Ajustes → Apariencia → Efectos** se pueden dejar las animaciones al **mínimo** (también si el móvil tiene *Reducir movimiento*) y poner las superficies **sólidas** (paletas opacas sin aura: más contraste y menos trabajo para móviles antiguos). Estas dos preferencias se guardan aparte (`auren-efectos`) y no contienen datos personales.

## Pulsable: el efecto de pulsar en un solo sitio

`componentes/Pulsable.tsx` es un módulo profundo: una interfaz pequeña que esconde todo el efecto de pulsar. Nadie escribe `style={({ pressed }) => ...}` a mano.

```tsx
// Botón, chip, baldosa: se hunde un 3 %.
<Pulsable onPress={abrir} accessibilityRole="button" accessibilityLabel={t('Abrir')} style={estilos.chip}>...</Pulsable>
// Fila de una lista: se resalta con el gris `relleno`, sin escala (como iOS).
<Pulsable variante="fila" onPress={abrir} style={estilos.fila}>...</Pulsable>
// Tarjeta: se hunde y se inclina hacia el dedo (`grados`, 3° por defecto; el Dinero total usa 5°).
<Pulsable variante="tarjeta" sombraPulsada onPress={abrir} style={estilos.tarjeta}>...</Pulsable>
```

- `style` y `children` pueden ser una función de `pulsado` (por ejemplo, el día del calendario cambia su fondo al pulsar).
- `sombraPulsada`: `true` acorta la sombra de material; un texto pone esa sombra (el botón principal, el Dinero total).
- `escala`, `grados` y `duracionVuelta` solo se tocan en casos especiales; `sinEfecto` quita el efecto (los segmentos de un selector segmentado).
- Pasa tal cual `accessibilityRole` (`button`, `tab`, `radio`, `checkbox`, `switch`...), `aria-*`, `hitSlop`, `disabled`... La prueba `accesibilidad.test.ts` sigue vigilando que no se use `accessibilityState`.
- Con *Reducir movimiento* no hay escala ni giro: botones y tarjetas se aclaran; las filas siguen resaltándose.
- Los cálculos puros (`estiloPulsado`) están en `efectos/presion.ts`, con pruebas en `presion.test.ts`.

## Modo claro y oscuro

Ningún componente escribe colores a mano: todos los piden al tema.

```tsx
// Colores y estilos de texto del modo actual.
const { colores, texto } = useTema();
// Estilos que se recalculan al cambiar de modo (se declaran fuera del componente).
const useEstilos = crearEstilos((c) => ({ caja: { backgroundColor: c.tarjeta } }));
```

## Gráfico circular en 3D

`GraficoQuesitos` dibuja el gráfico circular **siempre** inclinado hacia atrás y con un grosor fino, con una única luz arriba a la izquierda: la cara de arriba lleva un degradado leve (más clara hacia la luz), la pared de fuera (mitad de delante) y la del hueco (mitad de atrás) se sombrean según hacia dónde miran (`luzPared`/`oscuridadLuz` de `geometria3d.ts`, tipo Lambert) y son más oscuras abajo, el canto de arriba lleva un filo de luz finísimo, y debajo hay una sombra de contacto desenfocada (degradado radial, sin filtros SVG). Al tocar un sector, el disco se inclina un poco más y el sector se eleva y se separa del resto con una animación de 0,38 s que frena al final; los demás se atenúan al 72 % de opacidad (siguen con color). Las medidas (inclinación, grosor, altura del levantamiento y alto del dibujo) están en `TARTA` y `medidasTarta()`. Si el móvil tiene activado *Reducir movimiento* (o las animaciones están en «Mínimas»), el cambio es inmediato.

`GraficoLineas` dibuja una línea limpia de 2,5 px con extremos redondos, una zona debajo con degradado vertical que se desvanece, rejilla con `separador` y puntos blancos con aro de color (el seleccionado, más grande y con una guía vertical fina).

Los cálculos están en `componentes/geometria3d.ts`: cada punto se describe por su ángulo, su radio y su altura, y la inclinación aplasta la parte vertical (los círculos se ven como elipses).
