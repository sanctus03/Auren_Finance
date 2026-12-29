# Apuntar (el botón «+» y su menú)

Desde la versión 1.6.5, **todo lo que se puede crear en la app está en un solo menú**: «¿Qué quieres apuntar?». Antes estaba repartido (el «+» de Movimientos solo apuntaba gastos, el ingreso suelto y el extracto eran enlaces pequeños y los fijos y las cuentas se creaban en otras pestañas).

## Dónde se abre

- El **botón «+»** flotante de las pestañas **Movimientos** y **Plan** (justo encima de la barra de pestañas).
- El botón **«Más»** de los accesos rápidos de **Inicio** (los otros tres accesos, Gasto, Ingreso y Extracto, abren su formulario directamente).

## Opciones

| Opción | Abre |
| --- | --- |
| Gasto | El formulario de movimiento, como gasto. |
| Ingreso | El formulario de movimiento, como ingreso. |
| Transferencia (2.2) | El formulario para mover dinero entre tus cuentas (ver [`../transferencias`](../transferencias/README.md)). |
| Gasto fijo | El formulario del plan mensual, como gasto fijo. |
| Ingreso mensual | El formulario del plan mensual, como ingreso mensual. |
| Extracto del banco | La pantalla de importar el extracto en PDF. |
| Cuenta | El formulario de cuenta nueva. |
| Objetivo (1.7) | El formulario de objetivo de ahorro nuevo (ver [`../objetivos`](../objetivos/README.md)). |
| Presupuesto (1.7) | La pantalla de presupuestos por categoría (ver [`../presupuestos`](../presupuestos/README.md)). |

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `opciones.ts` | La lista de opciones: nombre, explicación, icono, color y a qué formulario lleva. |
| `MenuApuntar.tsx` | La hoja de cristal con la rejilla de baldosas elevadas (dos por fila, con su azulejo de icono). |
| `BotonApuntar.tsx` | El botón «+» que abre el menú. |
