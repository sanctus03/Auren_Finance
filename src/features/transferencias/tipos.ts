// =============================================================================
// TRANSFERENCIAS ENTRE CUENTAS · TIPOS DE DATOS
// -----------------------------------------------------------------------------
// Una "transferencia" es dinero que pasa de una cuenta tuya a otra tuya. No es
// un gasto ni un ingreso (por eso no es un Movimiento): solo resta de una
// cuenta y suma en la otra, así que el dinero total no cambia.
// =============================================================================

// Información de una transferencia.
export interface Transferencia {
  id: string; // Identificador único e interno.
  importe: number; // Cantidad de dinero, siempre en positivo.
  fecha: string; // Día en el que se hizo, con formato 'AAAA-MM-DD'.
  desdeId: string | null; // Cuenta de la que sale (null = esa cuenta se borró).
  hastaId: string | null; // Cuenta a la que llega (null = esa cuenta se borró).
  nota: string; // Texto libre opcional ('' si no hay).
}
