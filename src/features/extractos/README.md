# Extractos del banco (importar el PDF)

Permite cargar el **extracto del banco en PDF** y añadir solos sus gastos e ingresos a la **cuenta del extracto**, cada uno en su mes y con su categoría. Con eso se actualizan el **saldo de la cuenta**, el **resumen de cada mes**, el **gráfico por categorías** y el **resumen de cualquier periodo**.

Se abre desde el botón **+** → **Extracto del banco** (en Movimientos y Plan), desde el acceso **Extracto** de **Inicio** o desde la pantalla de una cuenta (**Importar extracto (PDF)**, que ya elige esa cuenta).

> El PDF se lee **en el propio móvil** con [pdf.js](https://mozilla.github.io/pdf.js/): no se envía a ningún sitio. Solo funciona en la **web app**; en la app nativa aparece un aviso.

## Cómo funciona

1. **Elegir la cuenta y el PDF.** Si el IBAN del extracto es el de una de tus cuentas (campo **IBAN** de la cuenta), o ya se importó antes un extracto con ese número (`numeroExtracto`), la app **elige la cuenta sola**. Si no, prueba con el nombre del banco de la cuenta. Si la cuenta no tenía IBAN y el extracto lo trae completo, se guarda en la cuenta.
2. **Leer el PDF** (`leerPdf.web.ts`): se sacan los trozos de texto de cada página y se juntan en líneas según su altura.
3. **Encontrar los movimientos** (`analizar.ts`): cada línea que empieza por una fecha y tiene un importe es un movimiento. Se entienden fechas como `03/11/2026`, `03-11-26`, `3 nov 2026` o `Nov 3, 2026`, e importes en formato español (`1.234,56`) o inglés (`1,234.56`). Si el concepto está en otra línea (encima o debajo), también se recoge.
4. **Gasto o ingreso**: por el signo del importe; si no lo tiene, por cómo cambia la columna de saldo; y si tampoco, por palabras del concepto (en ese caso se marca como dudoso).
5. **Categoría** (`categorizar.ts`): por palabras del concepto (MERCADONA → Supermercado, NETFLIX → Suscripciones, NÓMINA → Sueldo...).
6. **Comparar con lo que ya hay** (`comparar.ts`):
   - **Ya apuntado**: mismo tipo, mismo importe y fecha con 3 días de margen → no se repite.
   - **Traspaso** entre tus cuentas (a la cuenta de ahorro, al bróker...) → no se añade, porque no es un gasto ni un ingreso. Lo es, sin mirar nada más, una fila con el mismo importe (y 3 días de margen) que una **transferencia ya apuntada** desde o hacia la cuenta del extracto. Si el concepto trae un IBAN y tus cuentas tienen el suyo apuntado, **decide el IBAN**: si es de una cuenta tuya, es traspaso; si es de otra persona, es un gasto o ingreso normal. Si no, se decide por palabras («traspaso», «a cuenta ahorro», el nombre de tu bróker...).
   - **Fijo**: si es el pago de un gasto fijo o el cobro de un ingreso mensual que aún no estaba marcado ese mes (importe casi igual, nombre parecido o, al final, misma categoría e importe parecido), se marca como pagado o cobrado.
   - **Nuevo**: el resto.
7. **Añadir** todo de golpe a la cuenta (`importarMovimientos` del almacén). Los movimientos llevan `origen: 'extracto'`.
8. **Poner el saldo al día** (`cuenta.ts`):
   - Si el extracto trae el **saldo final**, la cuenta pasa a tener ese saldo más lo que hayas apuntado en la app después de la última fecha del extracto (también las transferencias).
   - Si no lo trae, se suman los ingresos y se restan los gastos añadidos.
   - Si el extracto es **antiguo** (más de 45 días o anterior al último importado en esa cuenta), el saldo no se toca: ese dinero ya está en el saldo de hoy. Sus movimientos sí cuentan en el análisis de esos meses.
9. La pantalla final muestra lo añadido, el saldo antes y ahora, y un botón para **deshacer** toda la importación.

Con **«Revisar antes de añadir»** activado, antes del paso 7 aparece la lista con una casilla por movimiento para quitar alguno o cambiar su tipo y categoría.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `tipos.ts` | `PdfLeido` (líneas del PDF) y `MovimientoExtracto` (fecha, concepto, importe, tipo, saldo, categoría y si es traspaso). |
| `leerPdf.web.ts` | Elige el archivo y lo lee con pdf.js (web). Errores claros si tiene contraseña o es un escaneo. |
| `leerPdf.ts` | Versión para la app nativa: aún no lee PDF. |
| `pdfjs.d.ts` | Tipos para el archivo de pdf.js que trabaja en segundo plano. |
| `analizar.ts` | Convierte las líneas del PDF en movimientos (fechas, importes, signo, saldo, conceptos en varias líneas). |
| `categorizar.ts` | Propone la categoría y detecta traspasos entre cuentas. |
| `comparar.ts` | Detecta lo ya apuntado, los traspasos y los fijos, limpia el concepto y crea los movimientos de la app. |
| `cuenta.ts` | Reconoce la cuenta del extracto (IBAN o banco) y calcula su saldo después de importar. Las funciones del IBAN están en [`src/features/cuentas/iban.ts`](../cuentas/iban.ts). |
| `importacion.ts` | **Qué hace una importación** (`prepararImportacion`): movimientos nuevos, saldo y cambios de la cuenta, meses y recuentos. La pantalla la usa para la vista previa del saldo y para guardar, así lo que ves al revisar es lo que se guarda. También las filas con los cambios del usuario y qué se añade por defecto. |
| `importacion.test.ts` | Pruebas automáticas de la importación completa (con y sin cuenta, extracto antiguo, vista previa igual a lo guardado). |
| `PantallaImportarExtracto.tsx` | La pantalla: cuenta, PDF, resultado con saldo y deshacer, y la revisión opcional. |
| `FilaExtracto.tsx` | Fila de la revisión: casilla, concepto, explicación e importe, con editor de tipo y categoría. |
| `extractos.test.ts` | Pruebas automáticas con extractos de ejemplo de distintos formatos. |

## Si un banco no se lee bien

Las reglas están en `analizar.ts` (fechas, importes y líneas de saldo) y las palabras de las categorías y los traspasos en `categorizar.ts`. Para añadir un caso, copia unas líneas del extracto en una prueba de `extractos.test.ts` y ajusta la regla hasta que pase.
