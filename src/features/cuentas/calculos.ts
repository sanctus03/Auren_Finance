// =============================================================================
// CUENTAS BANCARIAS · CÁLCULOS
// -----------------------------------------------------------------------------
// Funciones "puras" (no dependen de la pantalla ni del almacenamiento): reciben
// datos y devuelven un resultado. Así es fácil probarlas con tests automáticos.
// =============================================================================

// Importamos la función que redondea a céntimos.
import { redondear } from '@/compartido/formato';
// Importamos el tipo Movimiento para saber cómo afecta a una cuenta.
import type { Movimiento } from '@/features/movimientos/tipos';
// Cuánto cambia el saldo de cada cuenta.
import { aplicarEfectos, efectosPorCuenta } from './efectos';
// Importamos los tipos de cuenta.
import { TIPOS_CUENTA, type Cuenta, type TipoCuenta } from './tipos';

// Suma el saldo de todas las cuentas (el "patrimonio" del usuario).
export function saldoTotal(cuentas: Cuenta[]): number {
  // reduce recorre las cuentas acumulando sus saldos, empezando desde 0.
  const total = cuentas.reduce((acumulado, cuenta) => acumulado + cuenta.saldo, 0);
  // Redondeamos a céntimos para evitar decimales raros.
  return redondear(total);
}

// Suma el saldo agrupado por tipo de cuenta (cuánto hay en corriente, ahorro...).
export function saldoPorTipo(cuentas: Cuenta[]): { tipo: TipoCuenta; total: number }[] {
  // Recorremos los tipos en su orden habitual para que la lista salga siempre igual.
  return (
    TIPOS_CUENTA
      // Para cada tipo calculamos el saldo de las cuentas que son de ese tipo.
      .map((info) => ({
        tipo: info.valor, // El tipo de cuenta.
        total: saldoTotal(cuentas.filter((cuenta) => cuenta.tipo === info.valor)), // Su suma.
      }))
      // Quitamos los tipos en los que el usuario no tiene ninguna cuenta.
      .filter((grupo) => cuentas.some((cuenta) => cuenta.tipo === grupo.tipo))
  );
}

// Aplica (o deshace) el efecto de un movimiento sobre el saldo de su cuenta.
//   - sentido = 1  → se aplica: un gasto resta dinero y un ingreso lo suma.
//   - sentido = -1 → se deshace: útil al borrar o editar un movimiento.
// Devuelve una lista NUEVA de cuentas; nunca modifica la original. La regla está en ./efectos.
export function aplicarMovimientoACuentas(cuentas: Cuenta[], movimiento: Movimiento, sentido: 1 | -1): Cuenta[] {
  // El efecto de este movimiento sobre las cuentas.
  return aplicarEfectos(cuentas, efectosPorCuenta([movimiento], []), sentido);
}
