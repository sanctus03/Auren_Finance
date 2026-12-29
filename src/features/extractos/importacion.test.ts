// Pruebas automáticas de lo que hace una importación de extracto.

// Tipos de datos usados en las pruebas.
import type { Cuenta } from '@/features/cuentas/tipos';
import type { Movimiento } from '@/features/movimientos/tipos';
import type { Recurrente } from '@/features/plan-mensual/tipos';
// Análisis del texto del extracto (para tener filas reales).
import { analizarExtracto } from './analizar';
// Comparación con lo que ya hay.
import { buscarCoincidencias } from './comparar';
// Funciones a probar.
import { aplicarCambios, contarEstados, incluidaPorDefecto, prepararImportacion, type DatosImportacion } from './importacion';

// Extracto de noviembre: una compra repetida, el alquiler y la nómina. Saldo final: 2.209,40.
const resultado = analizarExtracto(
  [
    '01/11/2026 COMPRA MERCADONA -45,30 954,70',
    '03/11/2026 RECIBO ALQUILER PISO -750,00 204,70',
    '04/11/2026 COMPRA MERCADONA -45,30 159,40',
    '28/11/2026 NOMINA EMPRESA SL 2.050,00 2.209,40',
  ],
  2026,
);
// Filas del extracto.
const filas = resultado.movimientos;

// Fijos del plan: alquiler de 750 € y sueldo de 2.100 €.
const recurrentes: Recurrente[] = [
  { id: 'alquiler', tipo: 'gasto', nombre: 'Alquiler', importe: 750, categoriaId: 'vivienda', cuentaId: 'bbva', diaDelMes: 1 },
  { id: 'sueldo', tipo: 'ingreso', nombre: 'Nómina', importe: 2100, categoriaId: 'nomina', cuentaId: 'bbva', diaDelMes: 28 },
];

// Cuenta del extracto.
const cuentas: Cuenta[] = [{ id: 'bbva', nombre: 'Nómina', banco: 'BBVA', tipo: 'corriente', saldo: 1000, color: '#000000' }];

// La compra del 1 de noviembre ya estaba apuntada (al día siguiente).
const existentes: Movimiento[] = [
  { id: 'ya', tipo: 'gasto', importe: 45.3, fecha: '2026-11-02', categoriaId: 'supermercado', cuentaId: null, nota: '', recurrenteId: null },
];

// Situación de cada fila: duplicada, fijo, nueva y fijo.
const coincidencias = buscarCoincidencias(filas, existentes, recurrentes, 'bbva', cuentas);

// Datos de la importación: las filas que se añaden por defecto, a 3 de diciembre.
function datos(cambios: Partial<DatosImportacion> = {}): DatosImportacion {
  // Contador para los ids.
  let contador = 0;
  // Datos completos (con los cambios de cada prueba).
  return {
    filas: filas.filter((f) => incluidaPorDefecto(coincidencias[f.id])), // Todo menos lo ya apuntado.
    coincidencias, // Situación de todas las filas.
    recurrentes, // Fijos.
    cuentas, // Cuentas.
    existentes, // Lo que ya hay.
    cuentaId: 'bbva', // Cuenta del extracto.
    saldoFinal: resultado.saldoFinal, // Saldo final del extracto.
    hasta: resultado.hasta, // Último día del extracto.
    numero: '1332', // Últimas cifras del IBAN.
    iban: null, // IBAN tapado.
    hoy: '2026-12-03', // Hoy.
    crearId: () => `n${++contador}`, // Ids de prueba.
    ...cambios, // Cambios de cada prueba.
  };
}

// Pruebas de las filas y los recuentos.
describe('filas del extracto', () => {
  // Por defecto no se añade lo ya apuntado ni los traspasos.
  test('incluye por defecto todo menos duplicados y traspasos', () => {
    // Nuevas y fijos sí.
    expect(incluidaPorDefecto({ estado: 'nuevo', duplicadoDe: null, recurrenteId: null })).toBe(true);
    expect(incluidaPorDefecto({ estado: 'fijo', duplicadoDe: null, recurrenteId: 'alquiler' })).toBe(true);
    // Duplicados y traspasos no.
    expect(incluidaPorDefecto({ estado: 'duplicado', duplicadoDe: 'ya', recurrenteId: null })).toBe(false);
    expect(incluidaPorDefecto({ estado: 'traspaso', duplicadoDe: null, recurrenteId: null })).toBe(false);
  });

  // Los cambios del usuario se aplican a su fila.
  test('aplica el tipo y la categoría que cambia el usuario', () => {
    // La primera fila pasa a ser ingreso de la categoría "otros-ingresos".
    const cambiadas = aplicarCambios(filas, { [filas[0].id]: { tipo: 'ingreso', categoriaId: 'otros-ingresos' } });
    // Cambia la primera.
    expect(cambiadas[0]).toMatchObject({ tipo: 'ingreso', categoriaId: 'otros-ingresos' });
    // Las demás quedan igual.
    expect(cambiadas.slice(1)).toEqual(filas.slice(1));
  });

  // Recuento por situación.
  test('cuenta las filas de cada situación', () => {
    // Una ya apuntada, dos fijos y una nueva.
    expect(contarEstados(coincidencias)).toEqual({ nuevo: 1, duplicado: 1, fijo: 2, traspaso: 0 });
  });
});

// Pruebas de la importación completa.
describe('prepararImportacion', () => {
  // Caso normal.
  test('crea los movimientos, pone el saldo del banco y apunta el extracto en la cuenta', () => {
    // Preparamos la importación.
    const plan = prepararImportacion(datos());
    // Tres movimientos (la compra repetida no se añade), con ids nuevos y de la cuenta del extracto.
    expect(plan.movimientos.map((m) => m.id)).toEqual(['n1', 'n2', 'n3']);
    expect(plan.movimientos.every((m) => m.cuentaId === 'bbva' && m.origen === 'extracto')).toBe(true);
    // El saldo es el del banco al final del extracto.
    expect(plan.saldo).toEqual({ saldo: 2209.4, motivo: 'extracto' });
    // La cuenta guarda el saldo, el número y la fecha del extracto.
    expect(plan.cambioCuenta).toEqual({ cuentaId: 'bbva', saldo: 2209.4, numero: '1332', iban: null, hasta: '2026-11-28' });
    // Para deshacer, la cuenta tal como estaba.
    expect(plan.cuentaAnterior).toBe(cuentas[0]);
    // Cambia noviembre.
    expect(plan.meses).toEqual(['2026-11']);
    // Recuentos: una ya estaba, ningún traspaso y dos pagos/cobros de fijos enlazados.
    expect(plan).toMatchObject({ duplicados: 1, traspasos: 0, fijos: 2 });
  });

  // La vista previa da lo mismo que la importación de verdad.
  test('la vista previa y la importación calculan el mismo saldo', () => {
    // Vista previa con ids provisionales.
    const previa = prepararImportacion(datos({ crearId: () => 'previo' }));
    // Importación con ids de verdad.
    const real = prepararImportacion(datos());
    // Mismo saldo y mismos cambios en la cuenta.
    expect(previa.saldo).toEqual(real.saldo);
    expect(previa.cambioCuenta).toEqual(real.cambioCuenta);
  });

  // Sin cuenta: se añaden los movimientos pero no se toca ningún saldo.
  test('sin cuenta no calcula saldo ni cambia ninguna cuenta', () => {
    // Importación sin cuenta.
    const plan = prepararImportacion(datos({ cuentaId: null }));
    // Se añaden igual (sin cuenta).
    expect(plan.movimientos).toHaveLength(3);
    expect(plan.movimientos.every((m) => m.cuentaId === null)).toBe(true);
    // Ni saldo ni cambios de cuenta.
    expect(plan.saldo).toBeNull();
    expect(plan.cambioCuenta).toBeUndefined();
    expect(plan.cuentaAnterior).toBeNull();
  });

  // Extracto antiguo: el saldo no se toca.
  test('con un extracto antiguo deja el saldo como está', () => {
    // El mismo extracto visto tres meses después.
    const plan = prepararImportacion(datos({ hoy: '2027-03-01' }));
    // Saldo sin cambios.
    expect(plan.saldo).toEqual({ saldo: 1000, motivo: 'antiguo' });
  });
});

// Transferencias ya apuntadas entre cuentas.
describe('transferencias apuntadas', () => {
  // Fila de gasto del extracto (la primera que sea nueva o fijo).
  const fila = filas.find((f) => f.tipo === 'gasto' && f.fecha !== '2026-11-01')!;
  // Transferencia que sale de la cuenta del extracto con el mismo importe, dos días antes.
  const fecha = new Date(new Date(`${fila.fecha}T12:00:00Z`).getTime() - 2 * 86_400_000).toISOString().slice(0, 10);
  const apuntada = { id: 't1', importe: fila.importe, fecha, desdeId: 'bbva', hastaId: 'otra', nota: '' };
  // Comparación de una sola fila, sin fijos ni movimientos.
  const estado = (transferencia = apuntada, cuentaId: string | null = 'bbva', entradas = [fila]) =>
    buscarCoincidencias(entradas, [], [], cuentaId, cuentas, [transferencia]);

  // Coincide.
  test('una fila que ya está como transferencia es un traspaso', () => {
    expect(estado()[fila.id].estado).toBe('traspaso');
    // La que llega a la cuenta casa con un ingreso.
    const ingreso = { ...fila, id: 'i', tipo: 'ingreso' as const, traspaso: false };
    expect(estado({ ...apuntada, desdeId: 'otra', hastaId: 'bbva' }, 'bbva', [ingreso]).i.estado).toBe('traspaso');
  });

  // No coincide.
  test('no vale en sentido contrario, lejos en el tiempo, sin cuenta ni dos veces', () => {
    // Sentido contrario.
    expect(estado({ ...apuntada, desdeId: 'otra', hastaId: 'bbva' })[fila.id].estado).toBe('nuevo');
    // Demasiado lejos.
    expect(estado({ ...apuntada, fecha: '2025-01-01' })[fila.id].estado).toBe('nuevo');
    // Sin cuenta elegida.
    expect(estado(apuntada, null)[fila.id].estado).toBe('nuevo');
    // Una transferencia solo vale para una fila.
    const dosFilas = estado(apuntada, 'bbva', [fila, { ...fila, id: 'otra-fila' }]);
    expect([dosFilas[fila.id].estado, dosFilas['otra-fila'].estado]).toEqual(['traspaso', 'nuevo']);
  });

  // Saldo del banco.
  test('suma al saldo del extracto las transferencias posteriores', () => {
    // Una anterior (ya la cuenta el banco) y una posterior.
    const transferencias = [{ ...apuntada, fecha: '2026-11-01' }, { ...apuntada, id: 't2', importe: 100, fecha: '2026-12-02' }];
    // Con y sin ellas.
    const sin = prepararImportacion(datos()).saldo!;
    const con = prepararImportacion(datos({ transferencias })).saldo!;
    // Solo la posterior resta.
    expect(Math.round((sin.saldo - con.saldo) * 100)).toBe(10000);
  });
});
