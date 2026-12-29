# Inicio (página principal)

Es la primera pantalla de la app. Muestra **todo tu dinero de un vistazo**: el total entre todas las cuentas y lo que hay en cada una.

## Qué se ve

Arriba del todo, en la cabecera de cristal, el **logo** de la app centrado (`LogoCabecera.tsx`). Desde la versión 1.6.5 el orden es, de arriba abajo:

1. **Bloque con el dinero total**, una tarjeta de pago de la marca (degradado verde profundo, brillo suave y fijo arriba, sombra del color de la marca; sin círculos ni rayas de luz): al tocarla se inclina un poco hacia el dedo (o el ratón) con la sombra más corta, y vuelve con un muelle al soltar. Muestra la suma de todas las cuentas, en cuántas está repartido, los **intereses ganados este mes** por las cuentas remuneradas y unos recuadros con el dinero por tipo de cuenta (corriente, ahorro, inversión...). Si alguna cuenta está en negativo (por ejemplo, una tarjeta de crédito), se avisa.
   - **Al tocarlo** se abre debajo la **evolución de tu dinero**: un gráfico del dinero total previsto a 6 meses, 1, 3 o 5 años aplicando la TAE de las cuentas remuneradas y la rentabilidad esperada de las inversiones (con sus aportaciones mensuales y el IRPF si se activó), comparado con lo que habría sin intereses ni rentabilidad. Al tocarlo otra vez se cierra.
2. **Accesos rápidos** (`AccionesRapidas.tsx`): cuatro botones cuadrados de esquinas suaves (material con elevación 1 y el símbolo de color) para lo que más se hace sin cambiar de pestaña: **Gasto**, **Ingreso**, **Extracto** (importar el PDF del banco) y **Más** (abre el menú completo «¿Qué quieres apuntar?», ver [`src/features/apuntar`](../apuntar/README.md)).
3. **Tu capacidad este mes** (solo cifras, sin porcentajes): lo que te queda para el día a día en grande y una **barra que se va llenando** con lo gastado hasta el límite del mes. La barra cambia de color según te acercas al límite (verde hasta la mitad, luego amarillo, naranja y rojo al llegar o pasarte) y una rayita marca lo que llevarías gastado a un ritmo constante. Debajo, dos baldosas con lo que deberías **ahorrar** e **invertir** este mes (con sus secciones propias si las hay). Arriba a la derecha se mantiene la valoración: **vas bien**, **vas justo** o **te has pasado**.
4. **Tus cuentas**, en un solo bloque:
   - El **gráfico de anillo** "cómo se reparte tu dinero": cada trozo es una cuenta, con su color, y la leyenda indica su saldo y qué porcentaje del total tiene.
   - La **fila deslizable de cuentas**, ordenadas solas de más a menos dinero. Cada ficha (de material) tiene su saldo, su TAE o rentabilidad esperada (y si descuenta IRPF) y una barra con su parte del total. Al tocar una ficha se abre la **pantalla de la cuenta** (ver [`src/features/cuentas`](../cuentas/README.md)). La última ficha, **Añadir cuenta**, crea una nueva.
5. Dos **baldosas** una al lado de la otra: **Inversión y mercados** (con el dinero invertido) y **Asistente**, el chat de dudas (ver [`src/features/asistente`](../asistente/README.md)). Inicio es el único sitio desde el que se abre el asistente.

Si todavía no hay cuentas, la página invita a empezar por las cuentas (o a probar la app con datos de ejemplo) y debajo ofrece el asistente para ayudar a empezar.

## Novedades de la 1.7

- **Inicio a tu gusto**: los bloques (dinero total, accesos rápidos, tu mes, tus cuentas, objetivos de ahorro, inversión y asistente, y la nota de los saldos) se **ordenan y se ocultan** en la hoja **«Personalizar Inicio»** (`HojaPersonalizarInicio.tsx`). El orden también se cambia **en la propia página de Inicio** (`BloquesInicio.tsx`): cada bloque tiene sus tres rayas en la esquina de arriba a la derecha (las cabeceras de las tarjetas les dejan hueco); al cogerlas el bloque se levanta y, si el dedo se acerca al borde de arriba o de abajo, la página se desplaza sola (en iOS y Android nativos no). Los bloques ocultos conservan su sitio. Para ordenarlos se **arrastran sus tres rayas (≡)**: el bloque sigue al dedo, los demás se apartan para dejarle hueco y al soltarlo cae en su sitio. En la web no se redibuja React mientras se arrastra: se mueven los elementos directamente (una vez por fotograma), los demás se apartan con una transición CSS, en los extremos hay una «goma» y al soltar el bloque se posa con un muelle que hereda la velocidad del dedo; se puede volver a coger antes de que llegue. El orden se ve al momento y se guarda medio segundo después (o al cerrar la hoja u ocultar la página), para que el guardado no coincida con un arrastre. Con un lector de pantalla, las tres rayas ofrecen «Subir» y «Bajar». Se abre manteniendo pulsada la **pestaña Inicio**, con el enlace del final de Inicio o en **Ajustes → Apariencia** (`TarjetaPersonalizarInicio.tsx`). El diseño (`diseno.ts`) se guarda en el dispositivo con el resto de los datos (`inicio`). Las baldosas de **inversión y asistente no se pueden ocultar**: son el único acceso al asistente. Al leer un diseño guardado se quitan los bloques desconocidos o repetidos y los bloques nuevos de versiones futuras entran en su sitio.
- **Objetivos de ahorro**: un bloque nuevo con tus 3 metas más cercanas (ver [`../objetivos`](../objetivos/README.md)).
- **Modo privado**: el **ojo** de la cabecera (está en todas las pantallas) oculta todas las cifras y la app recuerda cómo lo dejas (ver [`../privacidad`](../privacidad/README.md)).

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `calculos.ts` | Ordena las cuentas de más a menos dinero, calcula el porcentaje de cada una, suma lo positivo y lo negativo y calcula la evolución prevista del dinero total. |
| `calculos.test.ts` | Pruebas automáticas de esos cálculos. |
| `PantallaInicio.tsx` | La página completa: junta las partes de arriba y calcula la capacidad del mes en curso. |
| `LogoCabecera.tsx` | El logo centrado en la cabecera (imagen `assets/logo.png`). |
| `TarjetaTotal.tsx` | El bloque con el dinero total (tarjeta de pago con degradado CSS, reflejo arriba hecho por `tarjetaDeColor`, inclinación 3D de 5° con `Pulsable` y sombra que se acorta al pulsar) y las pastillas translúcidas por tipo. Se puede tocar para ver la evolución. Todas sus medidas son un 15 % más pequeñas que las originales (función `r`). |
| `AccionesRapidas.tsx` | Los cuatro accesos rápidos (cuadrados de material con efecto de pulsar): Gasto, Ingreso, Extracto y Más. |
| `TarjetaEvolucion.tsx` | La evolución prevista del dinero total (gráfico y plazos). |
| `TarjetaCuentas.tsx` | El bloque "Tus cuentas": gráfico de anillo y fila de fichas. |
| `FichaCuenta.tsx` | Las fichas de cada cuenta (todas del mismo ancho, `ANCHO_FICHA`) y la ficha de "Añadir cuenta". |
| `GraficoCuentas.tsx` | El gráfico de anillo y su leyenda. |
| `TarjetaCapacidades.tsx` | La tarjeta "Tu capacidad este mes" (barra de gasto con color, ahorro e inversión). Usa el cálculo de [`src/features/resumen/capacidad.ts`](../resumen/capacidad.ts). |
| (de `src/features/inversion`) `TarjetaAccesoInversion.tsx` | Debajo de las cuentas: la baldosa **Inversión y mercados** con el dinero invertido, que abre la pantalla de inversión. |
| (de `src/features/asistente`) `TarjetaAccesoAsistente.tsx` | A su lado: la baldosa **Asistente**, que abre el chat de dudas. |

El gráfico de anillo en sí es un componente reutilizable que vive en [`src/compartido/componentes/GraficoAnillo.tsx`](../../compartido/componentes/GraficoAnillo.tsx).

| `diseno.ts` | Bloques de Inicio, diseño de fábrica, lectura limpia del diseño guardado, mover y ocultar (1.7). Pruebas en `diseno.test.ts`. |
| `personalizar.ts` | Si está abierta la hoja «Personalizar Inicio» y cómo abrirla desde cualquier sitio. |
| `HojaPersonalizarInicio.tsx` | La hoja y sus filas: las tres rayas para arrastrar, el ojo de cada bloque y «Restablecer». |
| `BloquesInicio.tsx` | Los bloques visibles en la página de Inicio, en su orden, que se arrastran allí mismo. |
| `AsaMover.tsx` | Las tres rayas (≡), comunes a la hoja y a Inicio. |
| `useArrastreFilas.web.ts` | El arrastre en la web: eventos de puntero y animaciones del navegador, sin redibujar React. |
| `useArrastreFilas.ts` | El arrastre en iOS y Android nativos (PanResponder y Animated) y los tipos comunes. |
| `useDisenoDiferido.ts` | El diseño que se ve en la hoja y en Inicio y su guardado un momento después. |
| `arrastre.ts` | Cuentas del arrastre: a qué puesto va el bloque, cuánto se apartan los demás, dónde cae al soltarlo, hasta dónde puede llegar, la goma de los extremos, la velocidad del dedo, el muelle y la velocidad del desplazamiento automático (con sus pruebas en `arrastre.test.ts`). |
| `TarjetaPersonalizarInicio.tsx` | La tarjeta de Ajustes → Apariencia que abre la hoja. |

## Cómo se calculan los porcentajes

- El **dinero total** es la suma de todos los saldos, incluidos los negativos.
- Los **porcentajes** de cada cuenta se calculan solo sobre el dinero en positivo, para que siempre sumen 100 %. Una cuenta en negativo aparece con 0 % y su saldo en rojo.
