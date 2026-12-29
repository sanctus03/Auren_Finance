# Cuentas bancarias

Permite registrar todas las cuentas del usuario (corriente, ahorro, inversión, efectivo u otras) con su saldo actual. Las cuentas se ven y se editan desde la página de **Inicio** ([`src/features/inicio`](../inicio/README.md)), que usa los cálculos de esta carpeta, y también desde **Ajustes → Configuración de cuentas**.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `tipos.ts` | Define una `Cuenta` (nombre, banco, tipo, saldo y color), los tipos de cuenta, los 36 colores (12 colores en tonos claros, medios y oscuros) y las frecuencias de abono de intereses. |
| `calculos.ts` | Suma de saldos, saldo por tipo y cómo afecta un gasto/ingreso al saldo de una cuenta. |
| `efectos.ts` | **La única regla** de cuánto cambia el saldo de una cuenta un movimiento o una transferencia (en céntimos); la usan el almacén, la sincronización y los extractos. |
| `efectos.test.ts` | Pruebas: sumar los efectos da lo mismo que apuntarlos uno a uno. |
| `iban.ts` | IBAN de la cuenta: limpiarlo, comprobar sus dígitos de control, mostrarlo en grupos de 4 y buscarlo dentro de un texto. |
| `iban.test.ts` | Pruebas automáticas del IBAN. |
| `intereses.ts` | Cálculo de los intereses de las cuentas remuneradas (TAE), con abono diario, mensual, trimestral, semestral o anual. |
| `intereses.test.ts` | Pruebas automáticas de los intereses. |
| `PantallaDetalleCuenta.tsx` | Pantalla de una cuenta: saldo, TAE y cada cuánto se abonan los intereses; justo debajo, botón **Transferir a otra cuenta** (con dos cuentas o más); después la cartera (inversión), la previsión (en inversión y remuneradas), los ingresos y gastos fijos, los últimos movimientos y transferencias y, al final, los botones **Importar extracto (PDF)** y **Editar cuenta**. |
| `FormularioCuenta.tsx` | Crear, editar o eliminar una cuenta (solo guarda lo escrito y lo dibuja). |
| `formulario.ts` | **Reglas del formulario** (`prepararCuenta`): qué campos usa cada tipo de cuenta, los errores de cada campo y la cuenta lista para guardar, incluido desde cuándo cuentan los intereses (si se acaba de hacer remunerada empiezan hoy; si ya lo era, se conserva lo que llevaba). |
| `formulario.test.ts` | Pruebas automáticas de esas reglas. |
| `TarjetaConfigCuentas.tsx` | Desplegable **Configuración de cuentas** de Ajustes con dos partes: **Gestión de cuentas** (lista con tipo, banco, final del IBAN y saldo, y el botón **Añadir cuenta**; al tocar una se abre para editarla o eliminarla) y **Unidad monetaria** (la moneda de la app). |
| `CamposRendimiento.tsx` | Parte del formulario para la TAE (cuentas remuneradas) o la rentabilidad esperada (inversión), la aportación mensual y el interruptor **Descontar IRPF**. |

## Cómo se actualizan los saldos

La app **no se conecta al banco**: el saldo inicial lo escribe el usuario. Después:

- Al apuntar un **gasto** en una cuenta, se **resta** de su saldo.
- Al apuntar un **ingreso** (o marcar el sueldo como cobrado), se **suma**.
- Al **editar** o **borrar** un movimiento, el saldo se corrige automáticamente.
- Una [**transferencia**](../transferencias/README.md) entre dos cuentas resta de una y suma a la otra; al editarla o borrarla se corrigen las dos.
- El usuario puede corregir el saldo a mano en cualquier momento.
- Al **importar el extracto del banco** en PDF, el saldo pasa a ser el saldo final del extracto (más lo apuntado después). Los movimientos importados llevan `origen: 'extracto'` y no vuelven a cambiar el saldo. Ver [`src/features/extractos`](../extractos/README.md).

## IBAN (opcional)

Cada cuenta puede llevar su **IBAN**. La app comprueba que esté bien escrito (dígitos de control) y lo guarda sin espacios. Solo se usa al **importar extractos**: para elegir sola la cuenta del extracto y para saber si una transferencia va a otra cuenta tuya (traspaso, no es gasto) o a otra persona (sí es gasto). En la pantalla de la cuenta se ven sus 4 últimas cifras; **al tocar esa pastilla se ve el IBAN completo** (en grupos de 4, y se puede seleccionar para copiarlo). Al tocarla otra vez se vuelve a ocultar.

## Colores

Al crear o editar una cuenta se elige entre **12 colores en tres tonos** (claros, medios y oscuros): 36 en total, en `TONOS_CUENTA` (`tipos.ts`). A cada cuenta nueva se le propone uno distinto de `COLORES_CUENTA`.

## Cuentas remuneradas (con TAE)

Al crear o editar una cuenta corriente, de ahorro u otra, se puede activar **«Esta cuenta da intereses»**, indicar su **TAE** (por ejemplo, 2,27 %) y elegir **cada cuánto paga el banco los intereses**: cada día (como Revolut), cada mes, cada 3 meses, cada 6 meses o una vez al año. A partir de ese día:

1. Cada día la cuenta gana intereses sobre su saldo. Con abono diario, el tipo de cada día es (1 + TAE)^(1/365) − 1; con n abonos al año, el interés de cada periodo, (1 + TAE)^(1/n) − 1, se reparte entre sus días. Así, al cabo de un año se gana la TAE.
2. Con abono diario, los intereses se suman al saldo cada día. Con las demás frecuencias se **acumulan** y se suman el día de abono: el último día del mes; de marzo, junio, septiembre y diciembre; de junio y diciembre; o el 31 de diciembre. Lo acumulado se guarda en `restoIntereses` y la pantalla de la cuenta muestra el próximo abono.
3. Al abrir la app (o al volver a ella), se calculan todos los días pendientes hasta **ayer**.
4. Los intereses de cada mes se apuntan en **un único movimiento** de ingreso («Intereses de …», categoría *Intereses y dividendos*) que se va actualizando.
5. Solo se suman céntimos enteros; las fracciones de céntimo se guardan para el siguiente abono, para no perder nada.

La TAE que indica el banco es **bruta**: si tu banco te retiene impuestos (en España, normalmente un 19 %), el ingreso real será algo menor. Activando **Descontar IRPF** en la cuenta, la previsión resta ese impuesto y la pantalla de la cuenta muestra la tarjeta **Impuestos a pagar (IRPF)** con el detalle por tramos (ver [`src/features/impuestos`](../impuestos/README.md)).

## Cuentas de inversión

En las cuentas de inversión se puede llevar la [**cartera**](../cartera/README.md) (desde la 2.1): entonces el saldo es solo el efectivo y las inversiones se suman a precio de mercado.

Además se puede indicar una **rentabilidad anual esperada** y una **aportación mensual**. No cambian el saldo: solo se usan para la **previsión a 3, 6 y 12 meses** ([`src/features/prevision`](../prevision/README.md)).

## Aspecto (desde la 1.7.6)

La cabecera del detalle de una cuenta es una tarjeta de pago del color de la cuenta: degradado (más claro arriba a la izquierda, más profundo abajo a la derecha), un reflejo suave solo en el 40 % de arriba, filo de luz interior, sombra del propio color y esquinas `radio.xl`; los datos van en pastillas de blanco translúcido. El selector de color del formulario usa círculos lisos.
