// =============================================================================
// PRUEBAS DEL PERIODO (UN MES O VARIOS MESES)
// =============================================================================

// Agrupado por día y movimientos de un mes.
import { agruparPorDia, movimientosDelMes } from '@/features/movimientos/calculos';
// Tipo de los movimientos.
import type { Movimiento } from '@/features/movimientos/tipos';

// Funciones a probar.
import {
  atajosDeRango,
  esUnMes,
  fechaEnPeriodo,
  mesesDelPeriodo,
  mesesEntre,
  movimientosDelPeriodo,
  nombrePeriodo,
  ordenarRango,
  periodoActual,
  periodoEnFrase,
} from './periodo';

// Grupo de pruebas.
describe('periodo', () => {
  // Sin rango, el periodo es el mes elegido.
  test('sin rango usa el mes elegido', () => {
    // Desde y hasta son el mismo mes.
    expect(periodoActual('2026-12', null)).toEqual({ desde: '2026-12', hasta: '2026-12' });
    // Y cuenta como un solo mes.
    expect(esUnMes(periodoActual('2026-12', null))).toBe(true);
  });

  // Con rango, el periodo es el rango.
  test('con rango usa el rango', () => {
    // Rango tal cual.
    expect(periodoActual('2026-12', { desde: '2026-10', hasta: '2026-12' })).toEqual({ desde: '2026-10', hasta: '2026-12' });
  });

  // Ordena los extremos.
  test('ordena el rango', () => {
    // Al revés se da la vuelta.
    expect(ordenarRango('2027-02', '2026-11')).toEqual({ desde: '2026-11', hasta: '2027-02' });
  });

  // Lista los meses, también cambiando de año.
  test('lista los meses del periodo', () => {
    // De noviembre a febrero del año siguiente.
    expect(mesesDelPeriodo({ desde: '2026-11', hasta: '2027-02' })).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
  });

  // Fechas dentro y fuera.
  test('sabe si una fecha está dentro', () => {
    // Periodo de octubre a diciembre.
    const periodo = { desde: '2026-10', hasta: '2026-12' };
    // Dentro.
    expect(fechaEnPeriodo('2026-10-01', periodo)).toBe(true);
    expect(fechaEnPeriodo('2026-12-31', periodo)).toBe(true);
    // Fuera.
    expect(fechaEnPeriodo('2026-09-30', periodo)).toBe(false);
    expect(fechaEnPeriodo('2027-01-01', periodo)).toBe(false);
  });

  // Nombres del periodo.
  test('pone nombre al periodo', () => {
    // Un mes.
    expect(nombrePeriodo({ desde: '2026-12', hasta: '2026-12' })).toBe('Diciembre 2026');
    // Mismo año.
    expect(nombrePeriodo({ desde: '2026-10', hasta: '2026-12' })).toBe('Oct – Dic 2026');
    // Años distintos.
    expect(nombrePeriodo({ desde: '2026-10', hasta: '2027-03' })).toBe('Oct 2026 – Mar 2027');
    // En una frase.
    expect(periodoEnFrase({ desde: '2026-10', hasta: '2026-12' })).toBe('de octubre a diciembre');
    expect(periodoEnFrase({ desde: '2026-12', hasta: '2026-12' })).toBe('en diciembre');
  });

  // Atajos calculados desde hoy.
  test('crea los atajos de rango', () => {
    // Hoy: 15 de febrero de 2027.
    const atajos = atajosDeRango(new Date(2027, 1, 15));
    // Últimos 3 meses: diciembre a febrero.
    expect(atajos[0].rango).toEqual({ desde: '2026-12', hasta: '2027-02' });
    // Este año entero.
    expect(atajos[3]).toEqual({ nombre: 'Año 2027', rango: { desde: '2027-01', hasta: '2027-12' } });
  });

  // Distancia entre meses.
  test('cuenta los meses entre dos meses', () => {
    // De noviembre a febrero: 3.
    expect(mesesEntre('2026-11', '2027-02')).toBe(3);
    // El mismo mes: 0.
    expect(mesesEntre('2026-11', '2026-11')).toBe(0);
  });
});

// Orden de los movimientos del periodo.
describe('movimientosDelPeriodo', () => {
  // Gasto mínimo con su id y su fecha.
  const gasto = (id: string, fecha: string): Movimiento => ({ id, tipo: 'gasto', importe: 1, fecha, categoriaId: 'ocio', cuentaId: null, nota: '', recurrenteId: null });
  // Desordenados, como se fueron apuntando.
  const guardados = [gasto('a', '2026-12-05'), gasto('b', '2026-12-20'), gasto('c', '2026-11-30'), gasto('d', '2026-12-05'), gasto('e', '2026-12-20')];
  // De noviembre a diciembre.
  const periodo = { desde: '2026-11', hasta: '2026-12' };

  // Un grupo por día, del más reciente al más antiguo.
  test('un grupo por día y, en el mismo día, el último apuntado primero', () => {
    // Copia para comprobar que no se toca.
    const antes = [...guardados];
    // Grupos de la lista.
    const grupos = agruparPorDia(movimientosDelPeriodo(guardados, periodo));
    // Fecha y movimientos de cada grupo.
    expect(grupos.map((g) => [g.fecha, g.movimientos.map((m) => m.id)])).toEqual([
      ['2026-12-20', ['e', 'b']],
      ['2026-12-05', ['d', 'a']],
      ['2026-11-30', ['c']],
    ]);
    // La lista guardada sigue igual.
    expect(guardados).toEqual(antes);
  });

  // El calendario parte de la lista guardada y ordena igual que la lista.
  test('el calendario y la lista coinciden en el orden', () => {
    // Diciembre según el calendario.
    const calendario = movimientosDelMes(guardados, '2026-12');
    // Diciembre según la lista.
    const lista = movimientosDelPeriodo(guardados, { desde: '2026-12', hasta: '2026-12' });
    // Mismo orden.
    expect(calendario).toEqual(lista);
  });
});
