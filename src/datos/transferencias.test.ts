// Pruebas automáticas de las transferencias entre cuentas en el almacén (datos inventados).

// Tipo de las transferencias.
import type { Transferencia } from '@/features/transferencias/tipos';

// Almacén.
import { DATOS_INICIALES, useAlmacen } from './almacen';

// Cuenta inventada.
const cuenta = (id: string, saldo: number, tipo: 'corriente' | 'inversion' = 'corriente') => ({ id, nombre: id, banco: '', tipo, saldo, color: '#000000' });
// Transferencia inventada, de «a» a «b».
const paso = (cambios: Partial<Transferencia> = {}): Transferencia => ({ id: 't1', importe: 30, fecha: '2027-01-01', desdeId: 'a', hastaId: 'b', nota: '', ...cambios });
// Saldos actuales, en orden.
const saldos = () => useAlmacen.getState().cuentas.map((c) => c.saldo);
// Dinero total.
const total = () => saldos().reduce((suma, s) => Math.round((suma + s) * 100) / 100, 0);
// Acciones de transferencias.
const guardar = (x: Transferencia) => useAlmacen.getState().guardarTransferencia(x);

// Acciones.
describe('transferencias en el almacén', () => {
  // Tres cuentas, una de inversión.
  beforeEach(() => useAlmacen.setState({ ...DATOS_INICIALES, cuentas: [cuenta('a', 100), cuenta('b', 50), cuenta('i', 10, 'inversion')] }));

  it('al crearla resta de una, suma en la otra y el total no cambia', () => {
    // Alta.
    guardar(paso());
    // Saldos y total.
    expect([saldos(), total()]).toEqual([[70, 80, 10], 160]);
    // Guardada.
    expect(useAlmacen.getState().transferencias).toEqual([paso()]);
  });

  it('al editarla deshace lo anterior y aplica lo nuevo', () => {
    // Alta.
    guardar(paso());
    // Otro importe.
    guardar(paso({ importe: 40 }));
    expect(saldos()).toEqual([60, 90, 10]);
    // Otra cuenta de destino (de inversión: cambia su efectivo).
    guardar(paso({ importe: 40, hastaId: 'i' }));
    expect(saldos()).toEqual([60, 50, 50]);
    // Intercambio.
    guardar(paso({ importe: 40, desdeId: 'i', hastaId: 'a' }));
    expect([saldos(), total()]).toEqual([[140, 50, -30], 160]);
    // Sigue siendo una.
    expect(useAlmacen.getState().transferencias).toHaveLength(1);
  });

  it('al borrarla devuelve el dinero', () => {
    // Alta y borrado.
    guardar(paso());
    useAlmacen.getState().eliminarTransferencia('t1');
    // Como al principio.
    expect([saldos(), useAlmacen.getState().transferencias]).toEqual([[100, 50, 10], []]);
    // Borrar otra vez no hace nada.
    useAlmacen.getState().eliminarTransferencia('t1');
    expect(saldos()).toEqual([100, 50, 10]);
  });

  it('al borrar una cuenta la otra conserva su saldo; al borrar las dos desaparece', () => {
    // Alta.
    guardar(paso());
    // Se borra el origen.
    useAlmacen.getState().eliminarCuenta('a');
    expect(saldos()).toEqual([80, 10]);
    expect(useAlmacen.getState().transferencias).toEqual([paso({ desdeId: null })]);
    // Se borra el destino.
    useAlmacen.getState().eliminarCuenta('b');
    expect(useAlmacen.getState().transferencias).toEqual([]);
  });

  it('suma en céntimos sin arrastrar decimales', () => {
    // Saldos a cero.
    useAlmacen.setState({ cuentas: [cuenta('a', 0.3), cuenta('b', 0)] });
    // 0,1 + 0,2.
    guardar(paso({ importe: 0.1 }));
    guardar(paso({ id: 't2', importe: 0.2 }));
    expect(saldos()).toEqual([0, 0.3]);
  });

  it('borrar todo y el ejemplo dejan la lista al día', () => {
    // Alta.
    guardar(paso());
    // El ejemplo sustituye los datos: ninguna transferencia de antes.
    useAlmacen.getState().cargarDatosEjemplo();
    expect(useAlmacen.getState().transferencias.some((x) => x.desdeId === 'a')).toBe(false);
    // Borrar todo.
    useAlmacen.getState().borrarTodo();
    expect(useAlmacen.getState().transferencias).toEqual([]);
  });
});
