# Compartido

Piezas reutilizables que usan todas las funcionalidades.

| Archivo | Qué hace |
| --- | --- |
| `tema.ts` | Colores (paletas clara y oscura de **cristal** y sus versiones **sólidas**, todas con los mismos nombres), espacios, bordes y tamaños de letra, y las ayudas del cristal y del relieve 3D (`superficieCristal`, `sombraCristal`, `reflejoCristal`, `desenfoque`, `relieveInterior`, `relieveTintado`, `hueco`, `sombraLente`, `burbujaColor`, `tuboGel`, `sombraGel`, `sombraTecla`, `bloqueColor`, `canica`, `fondoAura`). `useTema()` da los colores del modo actual y `crearEstilos(...)` crea estilos que cambian solos con el modo. Cambia aquí el aspecto de la app. |
| `efectos/` | Preferencias de **animaciones** y **transparencia** (`efectos.ts`, con `useMovimientoReducido()`), la animación de entrada en cascada (`Aparecer.tsx`), la inclinación 3D que sigue al dedo (`useInclinacion3D.ts`), el **rebote elástico** al pulsar (`gelatina.ts`, con `transicionGelatina()`) y el **destello de luz** que recorre una tarjeta al aparecer (`Destello.tsx`). |
| `cristal/` | Las piezas flotantes de cristal: la **barra de pestañas** con su burbuja que se desliza (`BarraPestanas.tsx`), la **cabecera** que se vuelve de cristal al desplazar (`CabeceraCristal.tsx`) y el **fondo de luz** del móvil (`FondoAura.tsx`). |
| `rendimiento/` | Fluidez de las pestañas: `PestanaCongelable` (con `<Activity>` de React, la pestaña que no se ve no se redibuja y sale de la página) y `usePrecargarPestanas` (prepara las demás pestañas en los ratos libres para que el primer toque sea instantáneo). `Pantalla` recuerda dónde te quedaste al desplazar y lo recupera al volver. |
| `fechas.ts` | Trabajar con meses (`AAAA-MM`) y fechas (`AAAA-MM-DD`): sumar meses, días del mes, nombres de meses y días en el idioma elegido... |
| `formato.ts` | Mostrar dinero (`1.234,56 €`, con el punto de los miles también en las cifras de 4 cifras desde la 1.7.5), porcentajes (el único sitio que los escribe, con un espacio fijo antes del «%»), cifras abreviadas para los ejes (`10,5 mil €`) y para el calendario (`1,2k`), y entender importes escritos por el usuario. El formateador de cada moneda se crea una sola vez. |
| `utilidades.ts` | Crear ids únicos (aleatorios e imposibles de adivinar, con `crypto.randomUUID`), limitar números y pedir confirmación antes de borrar. |
| `idioma/` | Traducción de la app al inglés: `t('texto')` y el diccionario. Ver su `README.md`. |
| `componentes/` | Componentes visuales: `Pantalla`, `Tarjeta`, `Boton`, `CampoTexto`, `CampoNumero`, `Interruptor`, `SelectorOpciones`, `SelectorFecha` (campo de fecha que abre las ruedas), `Barras`, `Listas`, `Icono` (iconos Ionicons y, con el prefijo `mi:`, Material) y los gráficos `GraficoLineas` (puntos y líneas interactivo), `GraficoQuesitos` (gráfico circular siempre en 3D: al tocar un sector se eleva y se separa con una animación) y `GraficoAnillo` (el mismo efecto en forma de anillo). `TarjetaDesplegable` es una tarjeta que se abre y se cierra al tocar su cabecera. `GemaIcono` es el único sitio que dibuja un icono dentro de una gema de cristal de color. |
| `componentes/geometria3d.ts` | Los cálculos de la perspectiva 3D del gráfico circular (sin dibujar nada), con sus pruebas en `geometria3d.test.ts`. |
| `componentes/Rueda.tsx` | Una rueda estilo iPhone: una columna que se desliza y se para en una opción. |
| `componentes/RuedaFecha.tsx` | `RuedasFecha` (ruedas Día · Mes · Año o Mes · Año juntas) y `HojaFecha` (ventana con esas ruedas, la fecha en palabras y "Hoy"/"Ayer"). |
| `componentes/HojaInferior.tsx` | Ventana de cristal que sube desde abajo con "Cancelar", un título y "Hecho" (o solo una X si es un menú) y deja libre la barra de inicio del iPhone. |
| `componentes/BaldosaAcceso.tsx` | Baldosa de cristal pequeña (gema, nombre, explicación y cifra) que abre otra pantalla. Se usan de dos en dos. |
| `componentes/SelectorIcono.tsx` y `componentes/SelectorColor.tsx` | Rejilla de iconos (teclas de cristal) y fila de colores (canicas) para elegir uno. Los usan los formularios de categoría propia y de objetivo de ahorro (1.7). |
| `componentes/CampoBusqueda.tsx` | Buscador en forma de píldora con lupa y una X para borrar (como el del iPhone). |
| `accesibilidad.test.ts` | Prueba que lee el código (1.7.5): ningún componente usa `accessibilityState` (la web lo ignora; se usan `aria-checked`, `aria-selected`, `aria-expanded` y `aria-disabled`) y `aria-checked` solo va en casillas, interruptores y opciones. |

## Interfaz de cristal en 3D (versiones 1.6.5 a 1.6.8)

La app tiene una interfaz de cristal (glass design) que no gasta de más. Desde la 1.6.6 todo tiene volumen y, desde la 1.6.7, forma de **burbuja**: ninguna pieza tiene cantos planos, todas tienen los bordes redondeados. La luz viene siempre de **arriba a la izquierda**:

- **Fondo con luz**: cuatro manchas de color muy difusas (verde, azul, morado y ámbar) y una quinta muy suave en el centro. En la web se pintan **una sola vez** en el fondo de la página; en el móvil, con SVG (`cristal/FondoAura.tsx`). Son estáticas: no cuestan nada al desplazar.
- **Tarjetas como burbujas de cristal** (`superficieCristal`): relleno blanco (o azul noche) translúcido, un brillo fino siguiendo la curva de arriba, un **halo claro por dentro de todos los bordes** (el borde curvo del cristal brilla más, token `burbujaBorde`), la curva de abajo algo más oscura, la luz que atraviesa concentrada en el borde de abajo, una cúpula de reflejo arriba (`reflejoCristal`) y por fuera solo sombras difuminadas. Las esquinas (`radio`) son más redondas desde la 1.6.7. **No** llevan desenfoque de fondo: es lo más caro para el móvil y, como el fondo ya es difuso, no se nota.
- **Tres alturas** para lo que va dentro de una tarjeta: en **relieve** (`relieveInterior`, o `relieveTintado` con un color, para cajas, avisos y opciones), **hundido** en el cristal (`hueco`, para campos, buscador, carriles de barras y casillas) y, para los iconos, **gemas de cristal de color** (`GemaIcono` con `burbujaColor`, desde la 1.6.8: degradado del color, cúpula de reflejo, franja de luz a la derecha, borde luminoso y sombra del mismo color).
- **Desenfoque real** (`backdrop-filter`) solo en lo que flota encima del contenido: la barra de pestañas, la cabecera al desplazar y las hojas que suben desde abajo.
- **Botones de gel y teclas**: el botón principal es una gota de gel de color (`degradadoGel` + `sombraGel`); los secundarios y las pastillas son burbujas de cristal (`sombraTecla` + `BRILLO_TECLA`). Al pulsarlos se hunden. Las barras de progreso son tubos de gel (`tuboGel`) y el dinero total, una burbuja de color gruesa (`bloqueColor`).
- **Franja de luz** (1.6.8): tarjetas (`reflejoCristal`), botones (`degradadoGel`, `BRILLO_TECLA`) y el dinero total (`RAYA_BLOQUE`) llevan una franja vertical de luz a la derecha, como el reflejo de una ventana en el cristal.
- Todo el relieve son **sombras y degradados** (sin imágenes ni desenfoque): cuesta lo mismo que la 1.6.5.
- **3D**: el bloque del dinero total y todas las tarjetas pulsables se inclinan siguiendo el dedo, con un brillo en el punto tocado (`efectos/useInclinacion3D.ts`).
- **Animaciones**: las tarjetas de cada pantalla entran en cascada (`efectos/Aparecer.tsx`), las pestañas cambian con un deslizamiento corto y la burbuja de la barra se desliza a la pestaña elegida. Desde la 1.6.8, botones, pestañas, pastillas, días del calendario y tarjetas pulsables **rebotan** al soltarlos (`transicionGelatina()`: una transición CSS con una curva que se pasa un poco y vuelve) y una **franja de luz** recorre cada tarjeta una vez al aparecer (`Destello`, que se retira al terminar para no quedarse animando). En la web son animaciones CSS (las hace la tarjeta gráfica, sin JavaScript); en el móvil, `Animated` con el controlador nativo.

En **Ajustes → Apariencia → Efectos** se pueden dejar las animaciones al **mínimo** (también si el móvil tiene *Reducir movimiento*) y poner las superficies **sólidas** (paletas opacas sin aura: más contraste y menos trabajo para móviles antiguos). Estas dos preferencias se guardan aparte (`auren-efectos`) y no contienen datos personales.

## Modo claro y oscuro

Ningún componente escribe colores a mano: todos los piden al tema.

```tsx
// Colores y estilos de texto del modo actual.
const { colores, texto } = useTema();
// Estilos que se recalculan al cambiar de modo (se declaran fuera del componente).
const useEstilos = crearEstilos((c) => ({ caja: { backgroundColor: c.tarjeta } }));
```

## Gráfico circular en 3D

`GraficoQuesitos` dibuja el gráfico circular **siempre** inclinado hacia atrás, con grosor: la cara de arriba (con la luz de arriba a la izquierda y un brillo en el borde de atrás), la pared de fuera (mitad de delante, sombreada como un cilindro), la pared del hueco (mitad de atrás), las caras de corte del sector elegido y una sombra en el suelo. Desde la 1.6.7 los bordes de cada cara están redondeados (unas franjas recortadas a la cara, claras atrás y oscuras delante). Al tocar un sector, el disco se inclina un poco más y el sector se eleva y se separa del resto con una animación de 0,38 s que frena al final. Las medidas (inclinación, grosor, altura del levantamiento y alto del dibujo) están en `TARTA` y `medidasTarta()`. Si el móvil tiene activado *Reducir movimiento* (o las animaciones están en «Mínimas»), el cambio es inmediato.

`GraficoLineas` dibuja cada línea como una **cinta** con grosor (su canto más oscuro, un brillo arriba y una sombra) y los puntos como esferas.

Los cálculos están en `componentes/geometria3d.ts`: cada punto se describe por su ángulo, su radio y su altura, y la inclinación aplasta la parte vertical (los círculos se ven como elipses).
