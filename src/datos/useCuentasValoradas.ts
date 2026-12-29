// =============================================================================
// HOOK useCuentasValoradas
// -----------------------------------------------------------------------------
// Las cuentas tal como se ENSEÑAN: en las que tienen cartera, el saldo es el
// efectivo más el valor de sus inversiones a precio de mercado. Uso:
//     const cuentas = useCuentasValoradas();
// Una cuenta valorada NUNCA se guarda: los formularios y las acciones siguen
// usando las `cuentas` del almacén.
// =============================================================================

// useMemo evita recalcular (y redibujar) si no cambia nada.
import { useMemo } from 'react';

// Cálculo de las cuentas con su cartera.
import { cuentasValoradas } from '@/features/cartera/calculos';
// Tipo de las cuentas.
import type { Cuenta } from '@/features/cuentas/tipos';
// Almacén de datos.
import { useAlmacen } from './almacen';

// Todas las cuentas, valoradas.
export function useCuentasValoradas(): Cuenta[] {
  // Cuentas guardadas.
  const cuentas = useAlmacen((estado) => estado.cuentas);
  // Inversiones.
  const posiciones = useAlmacen((estado) => estado.posiciones);
  // Precios de mercado.
  const precios = useAlmacen((estado) => estado.precios);
  // Moneda de la app.
  const moneda = useAlmacen((estado) => estado.moneda);
  // Solo se recalcula si cambia algo de lo anterior.
  return useMemo(() => cuentasValoradas(cuentas, posiciones, precios, moneda), [cuentas, posiciones, precios, moneda]);
}

// Una sola cuenta valorada (undefined si no existe).
export function useCuentaValorada(id: string | undefined): Cuenta | undefined {
  // La buscamos entre las valoradas.
  return useCuentasValoradas().find((cuenta) => cuenta.id === id);
}
