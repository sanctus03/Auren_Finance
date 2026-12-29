# Cartera de inversión

Una cuenta de tipo **Inversión** puede tener una cartera: fondos, ETF, acciones, cripto u otros. El valor de la cuenta es su **efectivo** (el saldo que se escribe) **más** el valor de sus posiciones a precio de mercado.

Se rellena de dos formas:

1. Importando el PDF **«X-Ray de Cartera»** de Morningstar que da MyInvestor.
2. A mano, con ISIN o símbolo, participaciones y precio medio de compra.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `tipos.ts` | Qué es una `Posicion` y un `PrecioMercado`, y el nombre e icono de cada tipo. |
| `calculos.ts` | Valor de cada posición y de cada cuenta, cambio del último día, ganancia, reparto, participaciones que faltan, fechas de los precios, comprobación del ISIN y el resumen que enseñan las pantallas (`resumirCartera`). |
| `useResumenCartera.ts` | Lee del almacén las inversiones de unas cuentas y las devuelve ya valoradas. |
| `clasificarPdf.ts` | Dice si el PDF elegido es un informe (con posiciones o sin ninguna legible), un extracto u otra cosa. |
| `informeMorningstar.ts` | Lee las líneas del PDF: nombre, tipo, peso, fecha y gastos de cada posición. |
| `catalogo.ts` | Nombres cortos de fondos indexados habituales y su ISIN (el PDF no trae ISIN). |
| `importacion.ts` | Convierte el informe y el valor total en posiciones, reconociendo las que ya había (por ISIN, por el nombre del informe o por el nombre). |
| `mismaInversion.ts` | Las reglas de «es la misma inversión» (código y nombre del informe) que comparten la importación y la primera sincronización. |
| `formulario.ts` | Reglas del alta y la edición a mano (`prepararPosicion`). |
| `precios/` | Consulta de precios de mercado. `precios/contrato.ts` es la puerta al contrato que comparte con la función del servidor (`supabase/functions/precios/contrato.ts`). |
| `TarjetaCartera.tsx` | Tarjeta **Cartera** del detalle de una cuenta de inversión: valor, cambio del último día, ganancia, gráfico, inversiones y estado de los precios. |
| `FormularioPosicion.tsx` | Alta y edición de una inversión (ruta `/posicion/[id]`), con buscador y vista previa. |
| `PantallaImportarCartera.tsx` | Importar el PDF (ruta `/importar-cartera`): elegir, revisar, guardar y deshacer. |
| `BuscadorValores.tsx` | Buscador por nombre, ISIN o símbolo que comparten las dos pantallas anteriores. |
| `textos.ts` | Cómo se escriben los importes con signo, los precios y sus fechas. |
| `*.test.ts` | Pruebas automáticas, con datos inventados. |

## Dónde se guarda

- Las **posiciones** se guardan con los demás datos: van en la copia de seguridad y se sincronizan.
- Los **precios** solo se guardan en cada dispositivo: cada uno los consulta por su cuenta.
- Las pantallas que enseñan saldos usan `useCuentasValoradas()` (`src/datos/useCuentasValoradas.ts`). Los formularios y las acciones siguen usando las cuentas guardadas: una cuenta valorada nunca se guarda.

## Cómo se calcula

- **Valor de una posición**: participaciones × precio. Si falta el precio (o está en otra moneda) o las participaciones, su último valor conocido.
- **Clave del precio**: los fondos, por ISIN; el resto, por símbolo y, si no lo hay, por ISIN. Sin ninguno, la posición tiene un valor fijo.
- **Al importar**: cada posición vale `valor total × peso / suma de pesos`, en céntimos (lo que sobra del redondeo va a la mayor). Participaciones = valor / precio (8 decimales), marcadas como estimadas. Si aún no hay precio, se calculan cuando llegue.
- **Cambio del último día** publicado (los fondos van con 1 o 2 días de retraso): `valor − valor / (1 + cambio / 100)`, solo con las posiciones que tienen precio y cambio.
- **Ganancia**: valor actual − participaciones × precio medio de compra (solo si se conocen los dos).

## Al volver a importar

Cada posición importada guarda `nombreInforme`, el nombre tal como venía en el PDF (para la bolsa sin identificar, siempre `Miscellaneous`). Se empareja primero por ISIN, después por ese nombre y al final por el nombre, así que renombrar una inversión no hace que salga como nueva. Los datos sin el campo siguen valiendo: se apunta en la siguiente importación.

## Al añadir a mano

Un símbolo tiene que empezar por letra o número y llevar solo letras, números, `. - = ^` (20 como mucho): es lo que admite el servidor, así que otra cosa da un error.

Si la cuenta tiene efectivo, el interruptor **«Ya estaba contada en el saldo»** (encendido de entrada) resta del efectivo el valor de la inversión nueva, sin bajar de 0. Si aún no se conoce su valor, no resta nada.

## Al editar a mano

Una inversión que aún espera su precio se puede guardar sin escribir participaciones; al poner ISIN o símbolo a una de valor fijo, o cambiar el valor de mercado de una con participaciones estimadas, vuelven a calcularse desde su valor cuando llega el precio.

## Límites

- El PDF **no trae importes, participaciones ni ISIN**: el usuario escribe el valor total y las participaciones se **estiman** a partir de él. Los pesos son los de la fecha del informe, así que conviene escribir el valor de esa misma fecha y corregir a mano las participaciones reales si se quiere exactitud.
- Al volver a importar, las participaciones y los valores se recalculan con los pesos nuevos (se conservan el ISIN, el símbolo, el tipo, el precio de compra y el nombre que hayas puesto tú).
- Un fondo que no esté en el catálogo, y al que no se le asigne ISIN o símbolo, se queda con un valor fijo. Nunca se adivina un fondo parecido.
- El precio de compra y los valores están en la moneda de la app; al cambiar de moneda no se convierten.
