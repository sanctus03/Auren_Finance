// =============================================================================
// EXTRACTOS · QUÉ HACE UNA IMPORTACIÓN
// -----------------------------------------------------------------------------
// Al importar un extracto pasan varias cosas a la vez: se crean los movimientos
// de las filas elegidas, se calcula el saldo nuevo de la cuenta, se apuntan su
// número de cuenta y la fecha del extracto, y se cuentan las filas que ya
// estaban, los traspasos y los fijos enlazados.
//
// Todo eso se decide AQUÍ, en una sola función (prepararImportacion), y la
// pantalla la usa dos veces con los mismos datos:
//   - En la revisión, para enseñar cómo quedará el saldo (vista previa).
//   - Al pulsar «Añadir», para guardarlo de verdad.
// Así lo que se ve en la vista previa es siempre lo que luego se guarda, y las
// reglas se pueden probar con tests sin abrir la pantalla.
// =============================================================================

// Mes de una fecha ('AAAA-MM-DD' → 'AAAA-MM').
import { mesDeFecha } from '@/compartido/fechas';
// Cómo queda la cuenta del extracto en el almacén (solo el tipo).
import type { CambioCuentaExtracto } from '@/datos/almacen';
// Tipo Cuenta.
import type { Cuenta } from '@/features/cuentas/tipos';
// Tipos de los movimientos.
import type { Movimiento, TipoMovimiento } from '@/features/movimientos/tipos';
// Tipo de las transferencias entre cuentas.
import type { Transferencia } from '@/features/transferencias/tipos';
// Tipo Recurrente (ingresos mensuales y gastos fijos).
import type { Recurrente } from '@/features/plan-mensual/tipos';
// Comparación con lo que ya hay y creación de los movimientos.
import { crearMovimientosImportados, type Coincidencia, type EstadoFila } from './comparar';
// Saldo de la cuenta tras importar.
import { saldoTrasImportar, type MotivoSaldo } from './cuenta';
// Tipo de una fila del extracto.
import type { MovimientoExtracto } from './tipos';

// -----------------------------------------------------------------------------
// Filas del extracto y cambios del usuario (al revisar antes de añadir)
// -----------------------------------------------------------------------------
// Cambios que hace el usuario en una fila (solo al revisar antes de añadir).
export interface CambioFila {
  incluir?: boolean; // Si se añade (si no se indica, se decide según si ya estaba).
  tipo?: TipoMovimiento; // Gasto o ingreso.
  categoriaId?: string; // Categoría.
}

// ¿Se añade la fila si el usuario no dice nada? Todo menos lo ya apuntado y los traspasos.
export function incluidaPorDefecto(coincidencia: Coincidencia | undefined): boolean {
  // Ni duplicados ni traspasos.
  return coincidencia?.estado !== 'duplicado' && coincidencia?.estado !== 'traspaso';
}

// Filas del extracto con el tipo y la categoría que haya cambiado el usuario.
export function aplicarCambios(filas: MovimientoExtracto[], cambios: Record<string, CambioFila>): MovimientoExtracto[] {
  // Cada fila con sus cambios (si no hay cambios, tal cual).
  return filas.map((m) => ({ ...m, tipo: cambios[m.id]?.tipo ?? m.tipo, categoriaId: cambios[m.id]?.categoriaId ?? m.categoriaId }));
}

// Cuántas filas hay en cada situación (nuevo, ya apuntado, fijo o traspaso).
export function contarEstados(coincidencias: Record<string, Coincidencia>): Record<EstadoFila, number> {
  // Empezamos con todo a cero.
  const recuento: Record<EstadoFila, number> = { nuevo: 0, duplicado: 0, fijo: 0, traspaso: 0 };
  // Sumamos una por cada fila en su situación.
  for (const coincidencia of Object.values(coincidencias)) recuento[coincidencia.estado] += 1;
  // Devolvemos el recuento.
  return recuento;
}

// -----------------------------------------------------------------------------
// La importación completa
// -----------------------------------------------------------------------------
// Datos que necesita la importación.
export interface DatosImportacion {
  filas: MovimientoExtracto[]; // Filas que se añaden (ya elegidas y con los cambios del usuario).
  coincidencias: Record<string, Coincidencia>; // Situación de TODAS las filas del extracto.
  recurrentes: Recurrente[]; // Ingresos mensuales y gastos fijos (para enlazar los pagos de fijos).
  cuentas: Cuenta[]; // Cuentas de la app.
  existentes: Movimiento[]; // Movimientos que ya hay en la app.
  transferencias?: Transferencia[]; // Transferencias entre cuentas ya apuntadas.
  cuentaId: string | null; // Cuenta del extracto (null si no hay ninguna).
  saldoFinal: number | null; // Saldo final del extracto (si lo trae).
  hasta: string | null; // Último día del extracto.
  numero: string | null; // Últimas 4 cifras del IBAN del extracto.
  iban: string | null; // IBAN completo del extracto (si viene sin tapar).
  hoy: string; // Fecha de hoy ('AAAA-MM-DD').
  crearId: () => string; // Cómo se crean los ids de los movimientos nuevos.
}

// Lo que hará (o ha hecho) una importación.
export interface PlanImportacion {
  movimientos: Movimiento[]; // Movimientos que se añaden.
  cuentaAnterior: Cuenta | null; // La cuenta tal como está antes de importar (para poder deshacer).
  saldo: { saldo: number; motivo: MotivoSaldo } | null; // Saldo nuevo y por qué (null si no hay cuenta).
  cambioCuenta: CambioCuentaExtracto | undefined; // Cómo queda la cuenta en el almacén (undefined si no hay cuenta).
  meses: string[]; // Meses que cambian, en orden.
  duplicados: number; // Filas que ya estaban en la app (no se repiten).
  traspasos: number; // Traspasos entre tus cuentas (no son gastos ni ingresos).
  fijos: number; // Movimientos añadidos que son cobros o pagos de un fijo.
}

// Prepara la importación: movimientos nuevos, saldo y cambios de la cuenta, y recuentos.
// No guarda nada: la pantalla decide si es una vista previa o si se guarda.
export function prepararImportacion(datos: DatosImportacion): PlanImportacion {
  // Movimientos de la app a partir de las filas elegidas.
  const movimientos = crearMovimientosImportados(datos.filas, datos.coincidencias, datos.recurrentes, datos.cuentaId, datos.crearId);
  // Cuenta del extracto tal como está ahora (si la hay).
  const cuentaAnterior = datos.cuentas.find((c) => c.id === datos.cuentaId) ?? null;
  // Saldo nuevo de la cuenta (con el del banco, sumando lo añadido o sin tocar si el extracto es antiguo).
  const saldo = cuentaAnterior
    ? saldoTrasImportar(cuentaAnterior, datos.saldoFinal, datos.hasta, movimientos, datos.existentes, datos.hoy, datos.transferencias)
    : null;
  // Cómo queda la cuenta: saldo nuevo, número e IBAN del extracto y fecha del extracto.
  const cambioCuenta: CambioCuentaExtracto | undefined =
    cuentaAnterior && saldo
      ? { cuentaId: cuentaAnterior.id, saldo: saldo.saldo, numero: datos.numero, iban: datos.iban, hasta: datos.hasta }
      : undefined;
  // Situación de todas las filas del extracto.
  const recuento = contarEstados(datos.coincidencias);
  // Devolvemos el plan completo.
  return {
    movimientos, // Lo que se añade.
    cuentaAnterior, // Para deshacer.
    saldo, // Saldo nuevo.
    cambioCuenta, // Cambios de la cuenta.
    meses: [...new Set(movimientos.map((m) => mesDeFecha(m.fecha)))].sort(), // Meses que cambian.
    duplicados: recuento.duplicado, // Ya estaban.
    traspasos: recuento.traspaso, // Traspasos.
    fijos: movimientos.filter((m) => m.recurrenteId).length, // Fijos enlazados.
  };
}
