// =============================================================================
// TRANSFERENCIAS ENTRE CUENTAS · CÁLCULOS
// -----------------------------------------------------------------------------
// Funciones "puras" (no dependen de la pantalla ni del almacenamiento): reciben
// datos y devuelven un resultado. Así es fácil probarlas con tests automáticos.
// =============================================================================

// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Tipo Cuenta.
import type { Cuenta } from '@/features/cuentas/tipos';
// Cuánto cambia el saldo de cada cuenta.
import { aplicarEfectos, efectosPorCuenta } from '@/features/cuentas/efectos';
// Orden por fecha y búsqueda por palabras, los mismos que en Movimientos.
import { coincidenPalabras, ordenarPorFecha } from '@/features/movimientos/calculos';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Saber si una fecha cae en el periodo elegido.
import { fechaEnPeriodo, type RangoMeses } from '@/features/periodo/periodo';
// Tipo Transferencia.
import type { Transferencia } from './tipos';

// El efecto en céntimos de una transferencia sobre una cuenta vive con el resto de efectos.
export { efectoEnCuenta } from '@/features/cuentas/efectos';

// Aplica (sentido 1) o deshace (-1) una transferencia en sus dos cuentas.
// Devuelve una lista NUEVA de cuentas; nunca modifica la original.
export function aplicarTransferenciaACuentas(cuentas: Cuenta[], transferencia: Transferencia, sentido: 1 | -1): Cuenta[] {
  // El efecto de esta transferencia sobre las cuentas.
  return aplicarEfectos(cuentas, efectosPorCuenta([], [transferencia]), sentido);
}

// Quita de las transferencias las cuentas que ya no existen: ese lado pasa a null. Si se quedan los
// dos lados a null, la transferencia desaparece. Si nada cambia, devuelve la misma lista.
export function sinCuentas(transferencias: Transferencia[], existe: (cuentaId: string) => boolean): Transferencia[] {
  // Un lado válido o ninguno.
  const lado = (id: string | null): string | null => (id && existe(id) ? id : null);
  // ¿Ha cambiado algo?
  let cambiada = false;
  // Recorremos la lista.
  const resultado = transferencias.flatMap((transferencia) => {
    // Lados correctos.
    const desdeId = lado(transferencia.desdeId);
    // El de destino.
    const hastaId = lado(transferencia.hastaId);
    // Igual que estaba (y con algún lado): el mismo objeto.
    if (desdeId === transferencia.desdeId && hastaId === transferencia.hastaId && (desdeId || hastaId)) return [transferencia];
    // Algo cambia.
    cambiada = true;
    // Sin ninguna cuenta desaparece.
    return desdeId || hastaId ? [{ ...transferencia, desdeId, hastaId }] : [];
  });
  // La misma lista si no cambia nada.
  return cambiada ? resultado : transferencias;
}

// Transferencias del periodo elegido, más recientes primero.
export function transferenciasDelPeriodo(transferencias: Transferencia[], periodo: RangoMeses): Transferencia[] {
  // Las que caen dentro, ordenadas.
  return ordenarPorFecha(transferencias.filter((transferencia) => fechaEnPeriodo(transferencia.fecha, periodo)));
}

// Un apunte de una cuenta: un movimiento o una transferencia.
export type ApunteCuenta =
  | { clase: 'movimiento'; fecha: string; movimiento: Movimiento } // Gasto o ingreso.
  | { clase: 'transferencia'; fecha: string; transferencia: Transferencia }; // Transferencia.

// Últimos apuntes de una cuenta, mezclando movimientos y transferencias, del más reciente al más antiguo.
export function ultimosDeCuenta(cuentaId: string, movimientos: Movimiento[], transferencias: Transferencia[], cuantos: number): ApunteCuenta[] {
  // Movimientos de la cuenta, el último apuntado primero.
  const suyos: ApunteCuenta[] = movimientos
    .filter((m) => m.cuentaId === cuentaId)
    .map((movimiento): ApunteCuenta => ({ clase: 'movimiento', fecha: movimiento.fecha, movimiento }))
    .reverse();
  // Transferencias que salen o llegan, la última apuntada primero.
  const pasos: ApunteCuenta[] = transferencias
    .filter((x) => x.desdeId === cuentaId || x.hastaId === cuentaId)
    .map((transferencia): ApunteCuenta => ({ clase: 'transferencia', fecha: transferencia.fecha, transferencia }))
    .reverse();
  // Juntos, por fecha, y solo los que se piden.
  return [...suyos, ...pasos].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, cuantos);
}

// ¿La transferencia coincide con lo buscado? Mira la nota, las dos cuentas, las palabras
// «transferencia» y «traspaso» y el importe. Cada palabra buscada tiene que aparecer (en cualquier orden).
export function coincideTransferencia(transferencia: Transferencia, busqueda: string, nombreDesde: string, nombreHasta: string): boolean {
  // Todos los datos donde buscar.
  return coincidenPalabras(busqueda, [transferencia.nota, nombreDesde, nombreHasta, t('Transferencia'), t('Traspaso')], transferencia.importe);
}
