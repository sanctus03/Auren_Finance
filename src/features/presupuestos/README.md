# Presupuestos por categoría

Un **límite al mes** para las categorías de gasto que quieras vigilar («Restaurantes: 60 € al mes»). Llega en la **1.7**. **Se suma** a la capacidad de gasto del mes (no la sustituye): la capacidad dice cuánto puedes gastar en total y los presupuestos, cuánto quieres gastar en cada cosa.

## Dónde se ve

- **Pantalla de presupuestos** (`/presupuestos`, desde «+» → «Presupuesto» o tocando la tarjeta de Resumen): cómo vas este mes con cada límite; tocar uno lo cambia o lo quita, y «Añadir límite» pone uno nuevo.
- **Resumen** (con un solo mes elegido): barras de progreso de cada límite ese mes.
- **Movimientos**: un aviso naranja al llegar al **80 %** y uno rojo al **pasarte**, solo del mes en curso.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `tipos.ts` | Tipo `Presupuesto` y el umbral del aviso (80 %). |
| `calculos.ts` | Lo gastado por categoría en un mes, la situación (bien, cerca, pasado), los avisos y poner o quitar un límite. |
| `PantallaPresupuestos.tsx` | La pantalla con la lista y la hoja de poner, cambiar o quitar. |
| `FilaPresupuesto.tsx` | Icono, «45 € de 60 €», barra que cambia de color y lo que queda. |
| `TarjetaPresupuestos.tsx` | La tarjeta de Resumen. |
| `AvisosPresupuesto.tsx` | Los avisos de Movimientos. |
| `calculos.test.ts` | Pruebas de los cálculos. |

## Datos

Se guardan con el resto de los datos (`presupuestos` en `src/datos/almacen.ts`, cifrados) y van en la copia de seguridad (al leer una copia: sin categorías repetidas y con límite mayor que 0). Si se borra una categoría propia, su límite desaparece. Todo se calcula en el dispositivo.
