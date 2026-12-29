// =============================================================================
// CARTERA DE INVERSIÓN · LA VALORACIÓN, LEÍDA DEL ALMACÉN
// -----------------------------------------------------------------------------
// Junta las inversiones de las cuentas pedidas, los precios y la moneda, y
// devuelve su resumen. Las cuentas están en resumirCartera (calculos.ts).
// =============================================================================

// Datos de la app.
import { useAlmacen } from '@/datos/almacen';

// La valoración.
import { resumirCartera } from './calculos';

// Inversiones de esas cuentas, ya valoradas.
export function useResumenCartera(cuentaIds: readonly string[]) {
  // Todas las inversiones.
  const todas = useAlmacen((estado) => estado.posiciones);
  // Precios de mercado.
  const precios = useAlmacen((estado) => estado.precios);
  // Moneda de la app.
  const moneda = useAlmacen((estado) => estado.moneda);
  // Las de las cuentas pedidas, en el orden en que están guardadas.
  const posiciones = todas.filter((p) => cuentaIds.includes(p.cuentaId));
  // Las posiciones, la moneda y el resumen.
  return { posiciones, moneda, ...resumirCartera(posiciones, precios, moneda) };
}
