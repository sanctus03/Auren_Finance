# Datos (almacenamiento en el dispositivo)

Aquí se guarda **toda la información del usuario** y se definen las únicas acciones que pueden cambiarla.

| Archivo | Qué hace |
| --- | --- |
| `almacen.ts` | Estado global con [Zustand](https://zustand.docs.pmnd.rs). Se guarda solo en el móvil: en la web app, **cifrado** en IndexedDB (ver [`src/features/seguridad`](../features/seguridad/README.md)); en la app nativa, en AsyncStorage. Al cambiar el idioma avisa a `fijarIdioma` (ver `src/compartido/idioma`). Contiene las acciones: guardar/eliminar cuentas, movimientos e ingresos/gastos fijos, marcar cobrado/pagado, importar los movimientos de un extracto (`importarMovimientos`, que también pone al día el saldo de su cuenta) y deshacerlo (`deshacerImportacion`), cambiar reparto, moneda, apariencia (modo claro u oscuro)... |
| `almacen.test.ts` | Pruebas de que los saldos se actualizan bien al apuntar, editar, borrar y marcar movimientos. |
| `migraciones.ts` | Adapta los datos guardados por versiones anteriores de la app al formato actual (por ejemplo, el reparto antiguo de tres porcentajes pasa a la lista de secciones, y en la versión 1.6 se añade el idioma: quien ya usaba la app sigue en español). Así nadie pierde datos al actualizar. |
| `migraciones.test.ts` | Pruebas de esa adaptación. |
| `datosEjemplo.ts` | Datos de prueba realistas para explorar la app. |
| `useCuentasValoradas.ts` | Las cuentas tal como se enseñan (`useCuentasValoradas`, `useCuentaValorada`): en las que tienen cartera de inversión, el saldo es el efectivo más el valor de sus posiciones. Nunca se guarda una cuenta valorada (ver `src/features/cartera`). |
| `useMoneda.ts` | Hooks para mostrar importes con la moneda elegida (`useMoneda`) y en corto para los ejes (`useMonedaCompacta`). Con el **modo privado** (1.7) devuelven «•••• €». |

La versión de datos 9 (app 2.2) añade `transferencias` (dinero que pasa de una cuenta a otra), con las acciones `guardarTransferencia` y `eliminarTransferencia`: restan de una cuenta y suman en la otra. Al borrar una cuenta, la otra conserva su saldo. Sus pruebas, en `transferencias.test.ts`.

La versión de datos 7 (app 2.0) añade `conflictos` (cambios hechos a la vez en dos dispositivos, pendientes de revisar).

### Datos nuevos de la 1.7 (versión de datos 5)

`objetivos` (objetivos de ahorro), `presupuestos` (límite al mes por categoría), `suscripcionesIgnoradas`, `inicio` (orden y bloques ocultos de Inicio) y `privadoAlAbrir`. El interruptor `modoPrivado` (el ojo) se guarda en el dispositivo desde la versión 6 de los datos, pero no forma parte de `DatosGuardados` (no va en la copia); si se eligió `privadoAlAbrir`, vuelve a encenderse al bloquear la app o salir de ella. Los movimientos pueden llevar `tickets` (ids de las fotos cifradas) y los gastos fijos, `comercio` (si vienen de una suscripción detectada). La migración de la versión 4 a la 5 añade todo esto con sus valores por defecto; la de la 5 a la 6 pasa «al abrir» al ojo recordado y deja la opción apagada.

## Cómo se usa desde una pantalla

```tsx
// Leer un dato:
const cuentas = useAlmacen((estado) => estado.cuentas);
// Usar una acción:
const guardarCuenta = useAlmacen((estado) => estado.guardarCuenta);
```

No hay conexión con bancos. Los datos solo salen del dispositivo **cifrados**: a tus otros dispositivos (ver [`src/features/sincronizacion`](../features/sincronizacion/README.md)) y, si la activas, a tu copia en Dropbox.
