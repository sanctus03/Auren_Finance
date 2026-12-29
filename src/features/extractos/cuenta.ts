// =============================================================================
// EXTRACTOS · CUENTA DEL EXTRACTO Y SU SALDO
// -----------------------------------------------------------------------------
// Al importar un extracto, sus movimientos se añaden a la cuenta del extracto y
// el saldo de esa cuenta se pone al día:
//
//   1. ¿DE QUÉ CUENTA ES? Se buscan las últimas 4 cifras del IBAN en el PDF. Si
//      una cuenta tiene ese IBAN (o ya se importó antes con ese número), se
//      elige sola. Si no, se prueba con el nombre del banco (si solo una cuenta
//      es de ese banco).
//
//   2. ¿CÓMO QUEDA EL SALDO?
//      - Si el extracto trae el saldo final, la cuenta pasa a tener ese saldo
//        (lo que dice el banco) más lo que hayas apuntado en la app después de
//        la última fecha del extracto (también las transferencias).
//      - Si no lo trae, al saldo se le suman los ingresos y se le restan los
//        gastos añadidos.
//      - Si el extracto es antiguo (de hace más de 45 días o anterior al último
//        importado), el saldo no se toca: ese dinero ya está en el saldo de hoy.
//        Sus movimientos sí se añaden a sus meses para el análisis.
// =============================================================================

// Redondeo a céntimos.
import { redondear } from '@/compartido/formato';
// Cuánto cambia el saldo de cada cuenta.
import { efectosPorCuenta } from '@/features/cuentas/efectos';
// Tipo Cuenta.
import type { Cuenta } from '@/features/cuentas/tipos';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Tipo de las transferencias.
import type { Transferencia } from '@/features/transferencias/tipos';
// IBAN: búsqueda en un texto y últimas cifras.
import { buscarIban, finalIban, type IbanEncontrado } from '@/features/cuentas/iban';
// Normalización de textos.
import { normalizar } from './analizar';
// Búsqueda de palabras.
import { contiene } from './categorizar';
// Días entre dos fechas.
import { diasEntre } from './comparar';

// A partir de cuántos días un extracto se considera antiguo (no cambia el saldo).
export const DIAS_EXTRACTO_RECIENTE = 45;

// IBAN de la cuenta del extracto: el primero que aparece en el PDF (o null si no hay).
export function ibanDelExtracto(lineas: string[]): IbanEncontrado | null {
  // Recorremos las líneas hasta encontrar uno.
  for (const linea of lineas) {
    // ¿Hay un IBAN en esta línea?
    const iban = buscarIban(linea);
    // Si lo hay, es ese.
    if (iban) return iban;
  }
  // No hay IBAN.
  return null;
}

// Últimas 4 cifras del IBAN que aparece en el extracto (o null si no hay).
export function numeroDeCuenta(lineas: string[]): string | null {
  // Las 4 últimas cifras del IBAN del extracto.
  return ibanDelExtracto(lineas)?.final ?? null;
}

// Cómo se ha reconocido la cuenta del extracto.
export interface CuentaReconocida {
  cuentaId: string; // Cuenta reconocida.
  motivo: 'numero' | 'banco'; // Por el número de cuenta o por el nombre del banco.
}

// Busca de qué cuenta es el extracto.
export function reconocerCuenta(lineas: string[], numero: string | null, cuentas: Cuenta[]): CuentaReconocida | null {
  // 1) Por el número: una cuenta con ese IBAN, o a la que ya se importó un extracto con él.
  const porNumero = numero ? cuentas.find((c) => (c.iban && finalIban(c.iban) === numero) || c.numeroExtracto === numero) : undefined;
  // Si la hay, es esa.
  if (porNumero) return { cuentaId: porNumero.id, motivo: 'numero' };
  // 2) Por el banco: texto del extracto normalizado.
  const texto = ` ${normalizar(lineas.join(' '))} `;
  // Cuentas cuyo banco aparece en el extracto.
  const porBanco = cuentas.filter((c) => normalizar(c.banco.trim()).length >= 3 && contiene(texto, normalizar(c.banco.trim())));
  // Solo si es una (con varias del mismo banco no se puede saber).
  return porBanco.length === 1 ? { cuentaId: porBanco[0].id, motivo: 'banco' } : null;
}

// Qué se ha hecho con el saldo de la cuenta.
//   - 'extracto':    se ha puesto el saldo final del extracto.
//   - 'movimientos': se han sumado y restado los movimientos añadidos.
//   - 'antiguo':     no se ha tocado porque el extracto es antiguo.
export type MotivoSaldo = 'extracto' | 'movimientos' | 'antiguo';

// Calcula el saldo de la cuenta después de importar el extracto.
export function saldoTrasImportar(
  cuenta: Cuenta, // Cuenta del extracto.
  saldoFinal: number | null, // Saldo final del extracto (si lo trae).
  hasta: string | null, // Último día del extracto.
  nuevos: Movimiento[], // Movimientos que se añaden.
  existentes: Movimiento[], // Movimientos que ya había en la app.
  hoy: string, // Fecha de hoy ('AAAA-MM-DD').
  transferencias: Transferencia[] = [], // Transferencias entre cuentas ya apuntadas.
): { saldo: number; motivo: MotivoSaldo } {
  // ¿El extracto es antiguo? (más de 45 días, o anterior al último importado en esta cuenta).
  const antiguo =
    hasta !== null && (diasEntre(hasta, hoy) > DIAS_EXTRACTO_RECIENTE || (cuenta.extractoHasta !== undefined && hasta < cuenta.extractoHasta));
  // Si es antiguo, el saldo no cambia.
  if (antiguo) return { saldo: cuenta.saldo, motivo: 'antiguo' };
  // Si trae saldo final: el del banco más lo apuntado en la app después del extracto.
  if (saldoFinal !== null && hasta !== null) {
    // Lo que cambian los movimientos y las transferencias posteriores al extracto.
    const efectos = efectosPorCuenta(
      existentes.filter((m) => m.fecha > hasta), // Movimientos posteriores.
      transferencias.filter((x) => x.fecha > hasta), // Transferencias posteriores.
    );
    // El saldo del banco más lo de esta cuenta.
    return { saldo: redondear(saldoFinal + (efectos.get(cuenta.id) ?? 0) / 100), motivo: 'extracto' };
  }
  // Si no trae saldo final: sumamos ingresos y restamos gastos de lo añadido.
  const cambio = nuevos
    .filter((m) => m.cuentaId === cuenta.id) // De esta cuenta.
    .reduce((suma, m) => suma + (m.tipo === 'ingreso' ? m.importe : -m.importe), 0); // Ingresos suman, gastos restan.
  // Saldo resultante.
  return { saldo: redondear(cuenta.saldo + cambio), motivo: 'movimientos' };
}
