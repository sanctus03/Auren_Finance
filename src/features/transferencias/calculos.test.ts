// Pruebas automáticas de los cálculos de las transferencias (datos inventados).

// Funciones a probar.
import { aplicarTransferenciaACuentas, coincideTransferencia, efectoEnCuenta, sinCuentas, transferenciasDelPeriodo, ultimosDeCuenta } from './calculos';
// Tipo Transferencia.
import type { Transferencia } from './tipos';

// Transferencia inventada, de «a» a «b».
const paso = (cambios: Partial<Transferencia> = {}): Transferencia => ({ id: 't1', importe: 12.5, fecha: '2026-12-10', desdeId: 'a', hastaId: 'b', nota: 'Hucha', ...cambios });
// Cuenta inventada.
const cuenta = (id: string, saldo: number) => ({ id, nombre: id, banco: '', tipo: 'corriente' as const, saldo, color: '#000000' });
// Movimiento inventado.
const gasto = (id: string, fecha: string, cuentaId: string) => ({ id, tipo: 'gasto' as const, importe: 1, fecha, categoriaId: 'ocio', cuentaId, nota: '', recurrenteId: null });

// Saldos.
describe('efecto y saldos', () => {
  it('resta en el origen y suma en el destino, en céntimos', () => {
    // Cada cuenta.
    expect(['a', 'b', 'c'].map((id) => efectoEnCuenta(paso(), id))).toEqual([-1250, 1250, 0]);
    // De una a ella misma, nada.
    expect(efectoEnCuenta(paso({ hastaId: 'a' }), 'a')).toBe(0);
  });

  it('aplica y deshace sin tocar la lista original', () => {
    // Cuentas.
    const cuentas = [cuenta('a', 100), cuenta('b', 0), cuenta('c', 1)];
    // Aplicada.
    const despues = aplicarTransferenciaACuentas(cuentas, paso(), 1);
    expect(despues.map((c) => c.saldo)).toEqual([87.5, 12.5, 1]);
    // La original sigue igual y la ajena es el mismo objeto.
    expect([cuentas[0].saldo, despues[2]]).toEqual([100, cuentas[2]]);
    // Deshecha.
    expect(aplicarTransferenciaACuentas(despues, paso(), -1)).toEqual(cuentas);
  });
});

// Cuentas borradas.
describe('sinCuentas', () => {
  it('vacía el lado borrado, quita las que se quedan sin ninguno y conserva lo demás', () => {
    // Lista.
    const lista = [paso(), paso({ id: 't2', desdeId: 'c', hastaId: 'd' })];
    // Nada cambia: la misma lista.
    expect(sinCuentas(lista, () => true)).toBe(lista);
    // Sin «a».
    expect(sinCuentas(lista, (id) => id !== 'a')[0].desdeId).toBeNull();
    // Sin «a» ni «b»: desaparece la primera y la segunda es el mismo objeto.
    const queda = sinCuentas(lista, (id) => id !== 'a' && id !== 'b');
    expect(queda).toHaveLength(1);
    expect(queda[0]).toBe(lista[1]);
  });
});

// Listas.
describe('listas y búsqueda', () => {
  it('da las del periodo, las más recientes primero', () => {
    // De tres meses.
    const lista = [paso({ id: '1', fecha: '2026-11-30' }), paso({ id: '2' }), paso({ id: '3' }), paso({ id: '4', fecha: '2027-01-01' })];
    // Solo diciembre.
    expect(transferenciasDelPeriodo(lista, { desde: '2026-12', hasta: '2026-12' }).map((x) => x.id)).toEqual(['3', '2']);
  });

  it('mezcla los últimos apuntes de una cuenta', () => {
    // Movimientos y transferencias.
    const apuntes = ultimosDeCuenta('a', [gasto('m1', '2026-12-01', 'a'), gasto('m2', '2026-12-20', 'a'), gasto('m3', '2026-12-25', 'b')], [paso(), paso({ id: 't2', fecha: '2026-12-30', desdeId: 'c', hastaId: 'd' })], 2);
    // Solo los suyos, del más reciente al más antiguo, y los que se piden.
    expect(apuntes.map((x) => (x.clase === 'movimiento' ? x.movimiento.id : x.transferencia.id))).toEqual(['m2', 't1']);
  });

  it('busca por nota, cuentas, palabra e importe', () => {
    // Búsquedas que encajan.
    for (const texto of ['', 'hucha', 'nomina ahorro', 'transferencia', 'traspaso', '12,50']) expect(coincideTransferencia(paso(), texto, 'Nómina', 'Ahorro')).toBe(true);
    // Una que no.
    expect(coincideTransferencia(paso(), 'alquiler', 'Nómina', 'Ahorro')).toBe(false);
  });
});
