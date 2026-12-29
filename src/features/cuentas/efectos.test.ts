// Pruebas automáticas de cuánto cambia el saldo de cada cuenta (datos inventados).

// El almacén, que aplica los apuntes uno a uno.
import { DATOS_INICIALES, useAlmacen } from '@/datos/almacen';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Tipo Transferencia.
import type { Transferencia } from '@/features/transferencias/tipos';
// Funciones a probar.
import { aplicarEfectos, centimos, efectoDeMovimiento, efectosPorCuenta } from './efectos';

// Cuenta inventada.
const cuenta = (id: string, saldo: number) => ({ id, nombre: id, banco: '', tipo: 'corriente' as const, saldo, color: '#000000' });
// Movimiento inventado, de la cuenta «a».
const mov = (id: string, cambios: Partial<Movimiento> = {}): Movimiento => ({ id, tipo: 'gasto', importe: 10, fecha: '2026-12-10', categoriaId: 'ocio', cuentaId: 'a', nota: '', recurrenteId: null, ...cambios });
// Transferencia inventada, de «a» a «b».
const paso = (id: string, cambios: Partial<Transferencia> = {}): Transferencia => ({ id, importe: 25, fecha: '2026-12-10', desdeId: 'a', hastaId: 'b', nota: '', ...cambios });

// Casos: nombre, movimientos, transferencias y céntimos esperados en «a» y en «b».
const CASOS: [string, Movimiento[], Transferencia[], number, number][] = [
  ['un gasto', [mov('m')], [], -1000, 0],
  ['un ingreso', [mov('m', { tipo: 'ingreso' })], [], 1000, 0],
  ['sin cuenta', [mov('m', { cuentaId: null })], [], 0, 0],
  ['de un extracto', [mov('m', { origen: 'extracto' })], [], 0, 0],
  ['intereses', [mov('m', { tipo: 'ingreso', importe: 0.37, categoriaId: 'intereses', cuentaId: 'b' })], [], 0, 37],
  ['0,1 + 0,2', [mov('m', { tipo: 'ingreso', importe: 0.1 }), mov('n', { tipo: 'ingreso', importe: 0.2 })], [], 30, 0],
  ['1,005', [mov('m', { tipo: 'ingreso', importe: 1.005 }), mov('n', { importe: 1.005, cuentaId: 'b' })], [], 100, -100],
  ['una transferencia', [], [paso('t')], -2500, 2500],
  ['sin origen', [], [paso('t', { desdeId: null })], 0, 2500],
  ['sin destino', [], [paso('t', { hastaId: null })], -2500, 0],
  ['a la misma cuenta', [], [paso('t', { hastaId: 'a' })], 0, 0],
  ['transferencia con céntimos difíciles', [], [paso('t', { importe: 0.1 }), paso('u', { importe: 0.2 }), paso('v', { importe: 1.005 })], -130, 130],
  ['todo junto', [mov('m', { importe: 19.99 }), mov('n', { tipo: 'ingreso', importe: 1500.01, cuentaId: 'b' })], [paso('t', { importe: 0.29 })], -2028, 150030],
];

// Saldo que sale de sumar los efectos al inicial.
describe.each(CASOS)('efecto en el saldo: %s', (_nombre, movimientos, transferencias, enA, enB) => {
  it('suma lo esperado en céntimos', () => {
    // Efectos de todo junto.
    const efectos = efectosPorCuenta(movimientos, transferencias);
    // Cada cuenta.
    expect([efectos.get('a') ?? 0, efectos.get('b') ?? 0]).toEqual([enA, enB]);
  });

  it('coincide con el saldo que deja el almacén apuntándolo uno a uno', () => {
    // Cuentas de partida.
    const cuentas = [cuenta('a', 100), cuenta('b', 0.7)];
    // Almacén limpio.
    useAlmacen.setState({ ...DATOS_INICIALES, cuentas });
    // Uno a uno.
    for (const movimiento of movimientos) useAlmacen.getState().guardarMovimiento(movimiento);
    // Y las transferencias.
    for (const transferencia of transferencias) useAlmacen.getState().guardarTransferencia(transferencia);
    // Efectos de todo junto.
    const efectos = efectosPorCuenta(movimientos, transferencias);
    // Saldo inicial más efectos.
    expect(useAlmacen.getState().cuentas.map((c) => c.saldo)).toEqual(cuentas.map((c) => (centimos(c.saldo) + (efectos.get(c.id) ?? 0)) / 100));
  });
});

// Piezas sueltas.
describe('efectos', () => {
  it('pasa a céntimos y da el signo de cada movimiento', () => {
    // Un valor que no es número cuenta como 0.
    expect([centimos(0.29), centimos(Number.NaN)]).toEqual([29, 0]);
    // Gasto, ingreso y de extracto.
    expect([mov('m'), mov('n', { tipo: 'ingreso' }), mov('o', { origen: 'extracto' })].map(efectoDeMovimiento)).toEqual([-1000, 1000, 0]);
  });

  it('aplica y deshace sin tocar la lista ni las cuentas que no cambian', () => {
    // Cuentas.
    const cuentas = [cuenta('a', 100), cuenta('b', 1)];
    // Aplicado.
    const despues = aplicarEfectos(cuentas, new Map([['a', -1250]]), 1);
    expect(despues.map((c) => c.saldo)).toEqual([87.5, 1]);
    // Lista nueva; la ajena es el mismo objeto y la original sigue igual.
    expect([despues === cuentas, despues[1] === cuentas[1], cuentas[0].saldo]).toEqual([false, true, 100]);
    // Deshecho.
    expect(aplicarEfectos(despues, new Map([['a', -1250]]), -1)).toEqual(cuentas);
  });
});
