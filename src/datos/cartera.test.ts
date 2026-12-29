// Pruebas automáticas de las acciones de la cartera de inversión en el almacén (datos inventados).

// Tipos de la cartera.
import type { Posicion, PrecioMercado } from '@/features/cartera/tipos';

// Almacén.
import { DATOS_INICIALES, useAlmacen } from './almacen';

// Posición inventada.
const posicion = (id: string, cuentaId: string, cambios: Partial<Posicion> = {}): Posicion => ({ id, cuentaId, nombre: id, tipo: 'fondo', isin: 'US0378331005', participaciones: null, valorReferencia: 100, fechaReferencia: '2027-01-01', ...cambios });
// Precio inventado.
const precio = (clave: string): PrecioMercado => ({ clave, precio: 4, moneda: 'EUR', precioOriginal: 4, monedaOriginal: 'EUR', fecha: '2027-01-02', cambioDia: 1, fuente: 'yahoo' });
// Cuenta inventada.
const cuenta = (id: string) => ({ id, nombre: id, banco: '', tipo: 'inversion' as const, saldo: 50, color: '#000000' });

// Acciones.
describe('cartera en el almacén', () => {
  // Dos cuentas con una posición cada una.
  beforeEach(() => useAlmacen.setState({ ...DATOS_INICIALES, precios: {}, cuentas: [cuenta('a'), cuenta('b')], posiciones: [posicion('p1', 'a'), posicion('p2', 'b', { isin: undefined })] }));

  it('guarda, borra y sustituye la cartera de una cuenta', () => {
    // Alta.
    useAlmacen.getState().guardarPosicion(posicion('p3', 'a'));
    // Borrado.
    useAlmacen.getState().eliminarPosicion('p1');
    // Sustitución de la cartera de «a».
    useAlmacen.getState().reemplazarCartera('a', [posicion('p4', 'a')], 7);
    // La de «b» sigue.
    expect(useAlmacen.getState().posiciones.map((p) => p.id)).toEqual(['p2', 'p4']);
    // El saldo es el efectivo.
    expect(useAlmacen.getState().cuentas.map((c) => c.saldo)).toEqual([7, 50]);
  });

  it('al guardar puede restar del efectivo lo que ya estaba contado, sin bajar de 0', () => {
    // Alta que ya estaba contada en el saldo (50).
    useAlmacen.getState().guardarPosicion(posicion('p3', 'a'), 20.1);
    // Baja el efectivo de su cuenta, no el de la otra.
    expect(useAlmacen.getState().cuentas.map((c) => c.saldo)).toEqual([29.9, 50]);
    // La inversión está guardada.
    expect(useAlmacen.getState().posiciones.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    // Vale más que el efectivo que queda.
    useAlmacen.getState().guardarPosicion(posicion('p4', 'a'), 500);
    // Se queda en 0.
    expect(useAlmacen.getState().cuentas[0].saldo).toBe(0);
    // Sin indicar nada no se toca.
    useAlmacen.getState().guardarPosicion(posicion('p5', 'b'));
    // Igual que antes.
    expect(useAlmacen.getState().cuentas[1].saldo).toBe(50);
  });

  it('al borrar la cuenta se borran sus inversiones', () => {
    // Borrado.
    useAlmacen.getState().eliminarCuenta('a');
    // Solo queda la de «b».
    expect(useAlmacen.getState().posiciones.map((p) => p.id)).toEqual(['p2']);
  });

  it('aplica precios, descarta los que sobran y fija las participaciones', () => {
    // Uno usado y uno que no usa nadie.
    useAlmacen.getState().aplicarPrecios([precio('US0378331005'), precio('NADIE')]);
    // Solo el usado.
    expect(Object.keys(useAlmacen.getState().precios)).toEqual(['US0378331005']);
    // 100 / 4.
    expect(useAlmacen.getState().posiciones[0]).toMatchObject({ participaciones: 25, estimadas: true });
    // Otra vez: las posiciones no cambian de objeto.
    const antes = useAlmacen.getState().posiciones;
    // Mismos precios.
    useAlmacen.getState().aplicarPrecios([precio('US0378331005')]);
    // La misma lista.
    expect(useAlmacen.getState().posiciones).toBe(antes);
  });

  it('los precios no sobreviven a borrar, restaurar ni cargar el ejemplo', () => {
    // Con un precio.
    useAlmacen.getState().aplicarPrecios([precio('US0378331005')]);
    // Se restaura.
    useAlmacen.getState().restaurarDatos(DATOS_INICIALES);
    // Sin precios.
    expect(useAlmacen.getState().precios).toEqual({});
    // Ejemplo.
    useAlmacen.getState().cargarDatosEjemplo();
    // Sin precios y con cartera.
    expect([useAlmacen.getState().precios, useAlmacen.getState().posiciones.length]).toEqual([{}, 4]);
    // Borrar todo.
    useAlmacen.getState().borrarTodo();
    // Vacío.
    expect([useAlmacen.getState().precios, useAlmacen.getState().posiciones]).toEqual([{}, []]);
  });
});
