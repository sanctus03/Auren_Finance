# Movimientos (gastos e ingresos del día a día)

Un **movimiento** es cualquier gasto o ingreso concreto: la compra del supermercado, una cena, una paga extra, el cobro de la nómina...

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `tipos.ts` | Define un `Movimiento`: tipo, importe, fecha, categoría, cuenta, nota y si viene de un ingreso/gasto fijo. |
| `categorias.ts` | Lista de categorías de gasto e ingreso con su icono y color. Para añadir una, copia una línea. |
| `calculos.ts` | Filtrar por mes, agrupar por día, sumar importes, totales por categoría, los sectores del gráfico circular y los totales de cada día del calendario. |
| `calculos.test.ts` | Pruebas automáticas de los totales por categoría, de los sectores del gráfico, del calendario, del buscador y de los días de la lista. |
| `PantallaMovimientos.tsx` | Pestaña **Movimientos** (reordenada en la 1.6.5): arriba el periodo (ruedas estilo iPhone), los totales del periodo, el calendario, el **buscador** (nota, categoría, cuenta o importe) con los filtros, el historial del periodo agrupado por días y, al final, la tarjeta de **Categorías** propias (ver `src/features/categorias`). El botón **+** abre el menú «¿Qué quieres apuntar?» (ver `src/features/apuntar`). |
| `TarjetaGastosCategoria.tsx` | Tarjeta **¿En qué se va tu dinero?**: gráfico circular con los gastos por categoría y su leyenda. La usa la pestaña Resumen para el periodo elegido. |
| `CalendarioMes.tsx` | Tarjeta **Calendario**: cada día con lo que entró (verde) y salió (rojo); cuanto más gasto, más rojo. Si el periodo tiene varios meses, unas píldoras eligen cuál se ve. |
| `FormularioMovimiento.tsx` | Apuntar, editar o eliminar un gasto o ingreso. |

## Gastos "del día a día" y gastos fijos

- Los movimientos **sueltos** (`recurrenteId = null`) son los gastos del día a día: los que consumen tu capacidad de gasto.
- Los movimientos creados al marcar un ingreso mensual o un gasto fijo llevan su `recurrenteId` y cuentan como ingreso mensual o gasto fijo, no como gasto del día a día.

## Gráfico circular

Está en la pestaña **Resumen**. Reparte **todos los gastos del periodo** (fijos y del día a día) entre sus categorías. Cada sector tiene el color de su categoría y la leyenda indica el dinero y el porcentaje.

- Para que se lea bien, como mucho hay **6 sectores**: si hay más categorías, las más pequeñas se juntan en **«Otras categorías»** (`quesitosPorCategoria` en `calculos.ts`).
- Al **tocar un sector** (o su fila de la leyenda), el sector **se eleva en 3D** y se separa del resto con una animación, y el centro muestra sus datos. Tocarlo otra vez vuelve al total (ver `src/compartido/README.md`).

## Calendario

En la pestaña Movimientos, justo debajo del periodo elegido arriba, el **calendario** muestra el mes con la semana empezando en lunes. Si el periodo tiene varios meses, se elige cuál se ve con las píldoras de arriba de la tarjeta. Cada día indica lo que entró (`+`, en verde) y lo que salió (`−`, en rojo), en cifras cortas (1,2k = 1.200). El fondo es más rojo cuanto más se gastó ese día, y verde suave si solo hubo ingresos. Debajo aparecen el día de más gasto y cuántos días hubo algún gasto.

**Tocar un día** hace que la lista de abajo muestre solo ese día; tocarlo otra vez (o **Ver todos**) vuelve a todo el periodo.

## Movimientos importados de un extracto

Los movimientos que vienen del PDF del banco llevan `origen: 'extracto'` (ver [`src/features/extractos`](../extractos/README.md)). Cuentan como cualquier otro en los resúmenes y gráficos, pero **no cambian el saldo** al editarlos o borrarlos: el saldo de la cuenta ya se puso al día al importar el extracto.

## Fluidez con muchos movimientos

El historial no dibuja todo el periodo de golpe: enseña los **31 días con movimientos más recientes** y un botón **Mostrar más** añade otros 31. Al cambiar de periodo, de filtro o de día del calendario vuelve a empezar por la primera tanda. Los nombres de las cuentas se buscan en un mapa preparado una sola vez, en lugar de recorrer la lista de cuentas en cada fila.

## Categorías

Desde la versión 1.6 las categorías propias se crean, editan y borran **aquí**, al final de la pestaña Movimientos (antes estaban en Ajustes).

## Novedades de la 1.7

- **Tickets adjuntos**: en el formulario de un gasto o ingreso se pueden guardar hasta 3 fotos del ticket o la factura, cifradas (ver [`../tickets`](../tickets/README.md)). Al guardar, primero se cifran las fotos nuevas y después se guarda el movimiento con sus ids (`tickets`). En la lista, los movimientos con foto llevan un icono de ticket.
- **Avisos de presupuesto**: arriba de la pestaña, un aviso por cada categoría que llega al 80 % de su límite del mes o se pasa (ver [`../presupuestos`](../presupuestos/README.md)).
- **Modo privado**: con el modo privado, también las casillas del calendario muestran «••••».

## Transferencias (2.2)

El historial mezcla las [transferencias entre cuentas](../transferencias/README.md) con los gastos e ingresos: salen en su día, se pueden buscar y, si hay alguna, el filtro **Traspasos** las enseña solas. No cuentan en los totales, en el balance del día ni en el calendario.
