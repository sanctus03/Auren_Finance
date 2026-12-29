// =============================================================================
// CUENTAS · CUÁNTO CAMBIA EL SALDO
// -----------------------------------------------------------------------------
// Único sitio con la regla de cuánto cambia el saldo de una cuenta un movimiento
// o una transferencia. Todo se cuenta en céntimos enteros. Son funciones puras y no
// importan otros cálculos, así que cualquiera puede usarlas sin ciclos.
// =============================================================================

// Redondeo a céntimos.
import { redondear } from '@/compartido/formato';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Tipo Transferencia.
import type { Transferencia } from '@/features/transferencias/tipos';
// Tipo Cuenta.
import type { Cuenta } from './tipos';

// Pasa un importe a céntimos enteros.
export function centimos(importe: number): number {
  // Redondeo al céntimo (un valor que no es número cuenta como 0).
  return Math.round((Number(importe) || 0) * 100);
}

// Efecto de un movimiento en el saldo de su cuenta, en céntimos con signo.
export function efectoDeMovimiento(movimiento: Movimiento): number {
  // Sin cuenta o importado de un extracto (el saldo del banco ya lo incluye): no cambia ningún saldo.
  if (!movimiento.cuentaId || movimiento.origen === 'extracto') return 0;
  // Ingreso suma, gasto resta.
  return movimiento.tipo === 'ingreso' ? centimos(movimiento.importe) : -centimos(movimiento.importe);
}

// Efecto de una transferencia sobre una cuenta, en céntimos: resta si sale, suma si llega.
export function efectoEnCuenta(transferencia: Transferencia, cuentaId: string): number {
  // De una cuenta a ella misma no se mueve nada.
  if (transferencia.desdeId === transferencia.hastaId) return 0;
  // Sale de esta cuenta: resta.
  if (transferencia.desdeId === cuentaId) return -centimos(transferencia.importe);
  // Llega a esta cuenta: suma. Si no participa, nada.
  return transferencia.hastaId === cuentaId ? centimos(transferencia.importe) : 0;
}

// Suma de efectos de los movimientos y las transferencias de cada cuenta, en céntimos.
export function efectosPorCuenta(movimientos: Movimiento[], transferencias: Transferencia[]): Map<string, number> {
  // Acumulador por cuenta.
  const sumas = new Map<string, number>();
  // Suma un efecto a una cuenta.
  const sumar = (id: string, efecto: number) => sumas.set(id, (sumas.get(id) ?? 0) + efecto);
  // Los movimientos que van a una cuenta.
  for (const movimiento of movimientos) if (movimiento.cuentaId) sumar(movimiento.cuentaId, efectoDeMovimiento(movimiento));
  // Las transferencias: cada una cuenta en sus dos cuentas.
  for (const transferencia of transferencias) {
    // Cada cuenta que participa, una sola vez.
    for (const id of new Set([transferencia.desdeId, transferencia.hastaId])) if (id) sumar(id, efectoEnCuenta(transferencia, id));
  }
  // Devolvemos las sumas.
  return sumas;
}

// Aplica (sentido 1) o deshace (-1) unos efectos en céntimos sobre las cuentas.
// Devuelve una lista NUEVA; la cuenta que no cambia es el mismo objeto.
export function aplicarEfectos(cuentas: Cuenta[], efectos: ReadonlyMap<string, number>, sentido: 1 | -1): Cuenta[] {
  // Recorremos las cuentas.
  return cuentas.map((cuenta) => {
    // Lo que le toca a esta cuenta.
    const efecto = efectos.get(cuenta.id) ?? 0;
    // Sin efecto, la misma cuenta; con efecto, copia con el saldo actualizado y redondeado.
    return efecto === 0 ? cuenta : { ...cuenta, saldo: redondear(cuenta.saldo + (efecto * sentido) / 100) };
  });
}
