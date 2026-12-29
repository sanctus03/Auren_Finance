// =============================================================================
// PRUEBAS · LOS CAMPOS QUE SE SINCRONIZAN
// -----------------------------------------------------------------------------
// Cada campo, uno a uno: su cambio se nota, se sube y vuelve igual. La tabla de
// cambios está tipada: un campo nuevo sin su caso aquí no compila.
// =============================================================================

// Valores de fábrica.
import { DATOS_INICIALES } from '@/datos/almacen';
// Secciones de reparto.
import { seccionesBasicas } from '@/features/reparto/tipos';

// Lo que se prueba.
import { CAMPOS_SYNC, soloSincronizables } from './campos';
import { aDatos, aRegistros, cambiosSinSubir } from './registros';
import type { DatosSincronizables, RegistroBase } from './tipos';

// Un valor distinto del de fábrica para cada campo.
const CAMBIOS: { [C in keyof DatosSincronizables]: DatosSincronizables[C] } = {
  cuentas: [{ id: 'c1', nombre: 'Nómina', banco: '', tipo: 'corriente', saldo: 1000, color: '#000' }],
  movimientos: [{ id: 'm1', tipo: 'gasto', importe: 3, fecha: '2026-12-01', categoriaId: 'ocio', cuentaId: null, nota: '', recurrenteId: null }],
  recurrentes: [{ id: 'r1', tipo: 'gasto', nombre: 'Luz', importe: 40, diaDelMes: 5, categoriaId: 'ocio', cuentaId: null }],
  objetivos: [{ id: 'o1', nombre: 'Viaje', icono: 'airplane', color: '#000', meta: 500, fecha: null, cuentaId: null, ahorrado: 0, hito: 0, creado: '2026-12-01' }],
  transferencias: [{ id: 't1', importe: 5, fecha: '2026-12-01', desdeId: 'c1', hastaId: 'c2', nota: '' }],
  posiciones: [{ id: 'p1', cuentaId: 'c1', nombre: 'Fondo', tipo: 'fondo', participaciones: null, valorReferencia: 100, fechaReferencia: '2026-12-01' }],
  categoriasPropias: [{ id: 'propia-1', nombre: 'Huerto', tipo: 'gasto', icono: 'leaf', color: '#000' }],
  presupuestos: [{ categoriaId: 'ocio', limite: 100 }],
  suscripcionesIgnoradas: ['netflix'],
  reparto: seccionesBasicas(60, 30, 10),
  baseReparto: DATOS_INICIALES.baseReparto === 'ingresos' ? 'tras-fijos' : 'ingresos',
  moneda: 'USD',
  conflictos: [{ id: 'x', clase: 'borrado', tipo: 'movimiento', registroId: 'm9', campos: [], aplicada: { dispositivo: 'A', datos: null }, descartada: { dispositivo: 'B', datos: {} }, fecha: '2026-12-01T00:00:00Z' }],
};

// Uno a uno.
it.each(Object.keys(CAMBIOS) as (keyof DatosSincronizables)[])('un cambio en «%s» se detecta y sobrevive al viaje', (campo) => {
  // Partimos de una app de fábrica ya subida.
  const antes = soloSincronizables(DATOS_INICIALES);
  const base: Record<string, RegistroBase> = Object.fromEntries([...aRegistros(antes, {}, new Date(0))].map(([k, r]) => [k, { ...r, dispositivo: 'x', version: 1 }]));
  const despues = { ...antes, [campo]: CAMBIOS[campo] };
  // El almacén lo ve como cambio y hay algo que subir.
  expect(CAMPOS_SYNC).toContain(campo);
  expect(soloSincronizables(despues)[campo]).toBe(CAMBIOS[campo]);
  expect(cambiosSinSubir(despues, base).length).toBeGreaterThan(0);
  // Ida y vuelta por los registros.
  expect(aDatos(aRegistros(despues, base), antes)[campo]).toEqual(CAMBIOS[campo]);
});
