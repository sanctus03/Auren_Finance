# Transferencias entre cuentas

Mover dinero de una cuenta tuya a otra: **se resta de la que envía y se suma en la que recibe**. No es un gasto ni un ingreso (no cuenta en el resumen ni en los presupuestos) y el dinero total no cambia. Llega en la **2.2**.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `tipos.ts` | Tipo `Transferencia`. |
| `calculos.ts` | Aplicarla a sus cuentas (la regla está en `cuentas/efectos.ts`), quitar cuentas borradas, las del periodo, los últimos apuntes de una cuenta y la búsqueda. |
| `formulario.ts` | Revisa lo escrito (importe mayor que 0 y dos cuentas distintas) prepara lo que se guarda, propone las cuentas y calcula la vista previa. |
| `*.test.ts` | Pruebas de lo anterior. |

## Datos

Se guardan aparte de los movimientos (`transferencias` en `src/datos/almacen.ts`, con `guardarTransferencia` y `eliminarTransferencia`), van en la copia de seguridad y se sincronizan (ver `docs/sincronizacion.md`). Si se borra una de sus cuentas, ese lado queda vacío y la otra conserva su saldo; si se borran las dos, desaparece. En una cuenta de inversión cambia su efectivo.

## Pantallas

| Archivo | Qué hace |
| --- | --- |
| `FormularioTransferencia.tsx` | Crear, editar o eliminar una transferencia (ruta `/transferencia/<id>`): importe, **Desde**, **Intercambiar**, **Hacia**, fecha y nota; debajo, **Así quedarán** los saldos, con aviso si el origen queda en negativo o si el saldo de una cuenta viene de un extracto que ya llega hasta esa fecha. |
| `FilaTransferencia.tsx` | Su fila en **Movimientos** («Origen → Destino») y en la pantalla de una cuenta (− si sale, + si llega). El importe no va en rojo ni en verde. |

Se crean desde el botón **+** → **Transferencia**, desde una cuenta (**Transferir a otra cuenta**) o desde el asistente.
