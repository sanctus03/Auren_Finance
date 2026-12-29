// =============================================================================
// SINCRONIZACIÓN · QUÉ CAMPOS VIAJAN
// -----------------------------------------------------------------------------
// La única lista de los datos que se sincronizan, y lo que se pregunta sobre
// ellos. Sin pantalla, red ni almacenamiento.
// =============================================================================

// Tipo de la parte sincronizable.
import type { DatosSincronizables } from './tipos';

// La tabla de campos: si se añade uno al tipo y falta aquí, no compila.
const CAMPOS = {
  cuentas: true, // Cuentas.
  movimientos: true, // Movimientos.
  recurrentes: true, // Fijos.
  objetivos: true, // Objetivos.
  posiciones: true, // Inversiones.
  transferencias: true, // Transferencias entre cuentas.
  categoriasPropias: true, // Categorías.
  presupuestos: true, // Presupuestos.
  suscripcionesIgnoradas: true, // Descartadas.
  reparto: true, // Reparto.
  baseReparto: true, // Base del reparto.
  moneda: true, // Moneda.
  conflictos: true, // Conflictos.
} satisfies Record<keyof DatosSincronizables, true>;

// Campos que se sincronizan (un cambio en cualquiera hay que subirlo).
export const CAMPOS_SYNC = Object.keys(CAMPOS) as (keyof DatosSincronizables)[];

// Solo la parte que viaja de unos datos (del almacén o de fábrica).
export function soloSincronizables(datos: DatosSincronizables): DatosSincronizables {
  // Copiamos campo a campo los de la tabla.
  return Object.fromEntries(CAMPOS_SYNC.map((campo) => [campo, datos[campo]])) as unknown as DatosSincronizables;
}

// ¿Hay algo apuntado en este dispositivo que se pudiera subir?
export function hayDatosLocales(datos: Pick<DatosSincronizables, 'cuentas' | 'movimientos' | 'recurrentes' | 'objetivos' | 'posiciones' | 'transferencias' | 'categoriasPropias' | 'presupuestos' | 'suscripcionesIgnoradas'>): boolean {
  // Cualquiera de las listas con algo.
  return [datos.cuentas, datos.movimientos, datos.recurrentes, datos.objetivos, datos.posiciones, datos.transferencias, datos.categoriasPropias, datos.presupuestos, datos.suscripcionesIgnoradas].some(
    (lista) => lista.length > 0,
  );
}
