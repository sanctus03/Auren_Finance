// =============================================================================
// PRUEBAS DE LOS CÁLCULOS DE MOVIMIENTOS
// -----------------------------------------------------------------------------
// Comprueban que los gastos se reparten bien entre las categorías del gráfico
// de quesitos, el calendario, el buscador y los días de la lista.
// =============================================================================

// Funciones a probar.
import { agruparPorDia, casillasCalendario, coincideBusqueda, ID_OTRAS, quesitosPorCategoria, textoComparable, totalesPorCategoria, totalesPorDia } from './calculos';
// Tipo de los movimientos.
import type { Movimiento } from './tipos';

// Crea un gasto de prueba con la categoría y el importe indicados.
function gasto(categoriaId: string, importe: number): Movimiento {
  // Devolvemos un movimiento con datos mínimos.
  return {
    id: `${categoriaId}-${importe}`, // Id inventado.
    tipo: 'gasto', // Es un gasto.
    importe, // Importe.
    fecha: '2026-12-01', // Fecha cualquiera.
    categoriaId, // Categoría.
    cuentaId: null, // Sin cuenta.
    nota: '', // Sin nota.
    recurrenteId: null, // Gasto del día a día.
  };
}

// Pruebas de los totales por categoría.
describe('totalesPorCategoria', () => {
  // Suma por categoría y ordena de mayor a menor.
  test('suma cada categoría y ordena de mayor a menor', () => {
    // Dos compras de supermercado y una cena.
    const totales = totalesPorCategoria([gasto('supermercado', 30), gasto('restaurantes', 50), gasto('supermercado', 40)]);
    // Supermercado (70) va primero y restaurantes (50) después.
    expect(totales.map((t) => [t.categoriaId, t.total])).toEqual([
      ['supermercado', 70],
      ['restaurantes', 50],
    ]);
    // Las proporciones suman 1.
    expect(totales[0].proporcion + totales[1].proporcion).toBeCloseTo(1);
  });
});

// Pruebas de los quesitos.
describe('quesitosPorCategoria', () => {
  // Si caben, cada categoría es un quesito.
  test('una categoría por quesito si caben', () => {
    // Tres categorías con un máximo de 6.
    const quesitos = quesitosPorCategoria([gasto('ocio', 10), gasto('ropa', 20), gasto('salud', 30)]);
    // Tres quesitos, ninguno es "Otras".
    expect(quesitos.map((q) => q.id)).toEqual(['salud', 'ropa', 'ocio']);
  });

  // Si no caben, las pequeñas se juntan en "Otras categorías".
  test('junta las categorías pequeñas en "Otras"', () => {
    // Cinco categorías con un máximo de 3 quesitos.
    const quesitos = quesitosPorCategoria(
      [gasto('vivienda', 500), gasto('supermercado', 200), gasto('ocio', 50), gasto('ropa', 30), gasto('salud', 20)],
      3,
    );
    // Dos categorías solas y una "Otras".
    expect(quesitos.map((q) => q.id)).toEqual(['vivienda', 'supermercado', ID_OTRAS]);
    // "Otras" suma 50 + 30 + 20 = 100.
    expect(quesitos[2].total).toBe(100);
    // Y recuerda qué categorías incluye.
    expect(quesitos[2].categoriaIds).toEqual(['ocio', 'ropa', 'salud']);
    // Las proporciones de todos los quesitos suman 1.
    expect(quesitos.reduce((suma, q) => suma + q.proporcion, 0)).toBeCloseTo(1);
  });

  // Sin gastos no hay quesitos.
  test('sin gastos no hay quesitos', () => {
    // Lista vacía.
    expect(quesitosPorCategoria([])).toEqual([]);
  });
});

// Pruebas del calendario.
describe('calendario', () => {
  // Totales por día.
  test('suma ingresos y gastos de cada día', () => {
    // Dos gastos y un ingreso el mismo día.
    const totales = totalesPorDia([gasto('ocio', 10), gasto('ropa', 5.5), { ...gasto('nomina', 100), tipo: 'ingreso' }]);
    // Todo el 1 de diciembre.
    expect(totales['2026-12-01']).toEqual({ ingresos: 100, gastos: 15.5 });
  });

  // Casillas del mes.
  test('la semana empieza en lunes', () => {
    // Diciembre de 2026 empieza en martes: un hueco (el lunes) y 31 días.
    const casillas = casillasCalendario('2026-12');
    // Primer hueco vacío.
    expect(casillas[0]).toBeNull();
    // Después, el día 1.
    expect(casillas[1]).toBe('2026-12-01');
    // 1 hueco + 31 días.
    expect(casillas.length).toBe(32);
    // Febrero de 2027 empieza en lunes: sin huecos y 28 días.
    expect(casillasCalendario('2027-02')).toHaveLength(28);
  });
});

// Pruebas del buscador de movimientos (1.6.5).
describe('buscador de movimientos', () => {
  // Quita tildes, mayúsculas y espacios de sobra.
  test('textoComparable deja el texto listo para comparar', () => {
    // "Café  Málaga" pasa a "cafe malaga".
    expect(textoComparable('  Café  Málaga ')).toBe('cafe malaga');
  });

  // Busca en la nota, la categoría, la cuenta y el importe.
  test('coincide por nota, categoría, cuenta o importe', () => {
    // Gasto de 12,50 € con nota "Cena con Ana".
    const m = { ...gasto('restaurantes', 12.5), nota: 'Cena con Ana' };
    // Por la nota, sin tilde ni mayúsculas.
    expect(coincideBusqueda(m, 'cena', 'Restaurantes', 'Nómina')).toBe(true);
    // Por la categoría.
    expect(coincideBusqueda(m, 'restau', 'Restaurantes', 'Nómina')).toBe(true);
    // Por la cuenta, escrita sin tilde.
    expect(coincideBusqueda(m, 'nomina', 'Restaurantes', 'Nómina')).toBe(true);
    // Por el importe, con coma.
    expect(coincideBusqueda(m, '12,50', 'Restaurantes', 'Nómina')).toBe(true);
    // Varias palabras: todas deben aparecer (en cualquier orden).
    expect(coincideBusqueda(m, 'ana cena', 'Restaurantes', 'Nómina')).toBe(true);
    // Una palabra que no está: no coincide.
    expect(coincideBusqueda(m, 'cena pedro', 'Restaurantes', 'Nómina')).toBe(false);
    // Sin nada escrito: coincide todo.
    expect(coincideBusqueda(m, '   ', 'Restaurantes', '')).toBe(true);
  });
});

// Pruebas de los días de la lista.
describe('agruparPorDia', () => {
  // Una transferencia de prueba en la fecha indicada.
  const transferencia = (id: string, fecha: string) => ({ id, importe: 100, fecha, desdeId: 'a', hastaId: 'b', nota: '' });

  // Las transferencias salen en su día, en orden, y no cuentan en el balance.
  test('mezcla las transferencias sin contarlas en el balance', () => {
    // Un gasto el día 1 y transferencias el día 1 y el día 3.
    const grupos = agruparPorDia([gasto('ocio', 10)], [transferencia('t1', '2026-12-03'), transferencia('t2', '2026-12-01')]);
    // El día con solo una transferencia también sale, y va primero.
    expect(grupos.map((g) => [g.fecha, g.movimientos.length, g.transferencias.length, g.balance])).toEqual([
      ['2026-12-03', 0, 1, 0],
      ['2026-12-01', 1, 1, -10],
    ]);
  });

  // Sin transferencias funciona como siempre.
  test('sin transferencias agrupa solo los movimientos', () => {
    // Dos gastos del mismo día.
    const grupos = agruparPorDia([gasto('ocio', 10), gasto('ropa', 5)]);
    // Un solo día, sin transferencias.
    expect(grupos).toHaveLength(1);
    expect(grupos[0].transferencias).toEqual([]);
    expect(grupos[0].balance).toBe(-15);
  });
});
