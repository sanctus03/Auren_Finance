// =============================================================================
// PRUEBA · ACTUALIZADOR DE PRECIOS
// -----------------------------------------------------------------------------
// Cuándo pregunta, cómo agrupa y trocea, y qué hace si falla.
// =============================================================================

// Lo que se prueba.
import { actualizarPrecios, usePreciosMercado } from './actualizador';
// El error propio.
import { ErrorPrecios, pedirPrecios } from './api';

// Almacén de mentira.
const mockEstado = { posiciones: [] as object[], moneda: 'EUR', precios: {} as Record<string, unknown>, aplicarPrecios: jest.fn() };
jest.mock('@/datos/almacen', () => ({ useAlmacen: { getState: () => mockEstado } })); // El actualizador usa el de mentira.
// Petición de mentira (el error y el tamaño del trozo son los de verdad).
jest.mock('./api', () => ({ ...jest.requireActual('./api'), pedirPrecios: jest.fn() }));
jest.mock('@/features/sincronizacion/cliente', () => ({ obtenerCliente: jest.fn() })); // Sin cliente de verdad.
const pedir = jest.mocked(pedirPrecios); // La petición falsa, con su tipo.

// Posiciones inventadas.
const posiciones = (n: number, prefijo = 'V') => Array.from({ length: n }, (_, i) => ({ tipo: 'accion', simbolo: `${prefijo}${i}` }));
// Responde con un precio por cada valor pedido.
const conPrecios = () =>
  pedir.mockImplementation(async (valores) => ({ precios: valores.map((v) => ({ clave: v.clave, precio: 1 }) as never), fallos: [] })); // Un precio de 1 por valor, sin fallos.

// El reloj avanza una hora entre pruebas para que no se estorben.
let hora = Date.UTC(2026, 0, 1);
beforeEach(() => { // Antes de cada prueba...
  jest.useFakeTimers({ now: (hora += 3_600_000) }); // Reloj falso, una hora después.
  pedir.mockReset(); // Sin llamadas anteriores.
  mockEstado.aplicarPrecios.mockReset().mockImplementation((nuevos: { clave: string }[]) => nuevos.forEach((p) => (mockEstado.precios[p.clave] = p))); // Guardar apunta los precios, como el almacén.
  mockEstado.precios = {}; // Sin precios.
  mockEstado.posiciones = posiciones(2); // Dos valores.
  usePreciosMercado.setState({ fase: 'reposo', motivo: null, ultimaConsulta: null, fallos: [] }); // Estado inicial.
  conPrecios(); // Respuestas correctas.
});
afterEach(() => jest.useRealTimers()); // Vuelve el reloj de verdad.

it('sin valores con mercado no pregunta', async () => { // Cartera solo de valor fijo.
  mockEstado.posiciones = [{ tipo: 'otro' }]; // Sin clave de mercado.
  await actualizarPrecios({ forzar: true }); // Ni forzando.
  expect(pedir).not.toHaveBeenCalled(); // No pregunta.
});

it('agrupa las llamadas simultáneas y guarda los precios', async () => { // Dos a la vez.
  await Promise.all([actualizarPrecios(), actualizarPrecios({ forzar: true })]); // Se lanzan juntas.
  expect(pedir).toHaveBeenCalledTimes(1); // Una sola petición.
  expect(mockEstado.aplicarPrecios).toHaveBeenCalledTimes(1); // Un solo guardado.
  expect(usePreciosMercado.getState()).toMatchObject({ fase: 'reposo', ultimaConsulta: new Date().toISOString(), fallos: [] }); // Queda anotada la consulta.
});

it('trocea de 60 en 60', async () => { // Muchos valores.
  mockEstado.posiciones = posiciones(130, 'T'); // 130 distintos.
  await actualizarPrecios(); // Se actualiza.
  expect(pedir.mock.calls.map((c) => c[0].length)).toEqual([60, 60, 10]); // Tres tandas.
});

it('espera 30 minutos, o 20 segundos si se fuerza', async () => { // Límites de tiempo.
  await actualizarPrecios(); // Primera consulta.
  jest.advanceTimersByTime(19_000); // 19 segundos después...
  await actualizarPrecios({ forzar: true }); // ...ni forzando.
  expect(pedir).toHaveBeenCalledTimes(1); // Sigue en una.
  jest.advanceTimersByTime(2_000); // Pasados 21...
  await actualizarPrecios(); // ...sin forzar, no.
  expect(pedir).toHaveBeenCalledTimes(1); // Sigue en una.
  await actualizarPrecios({ forzar: true }); // Forzando, sí.
  expect(pedir).toHaveBeenCalledTimes(2); // Dos.
  jest.advanceTimersByTime(31 * 60_000); // Media hora larga después...
  await actualizarPrecios(); // ...sin forzar...
  expect(pedir).toHaveBeenCalledTimes(3); // ...ya sí.
});

it('un valor nuevo se pide enseguida', async () => { // Cambia la cartera.
  await actualizarPrecios(); // Primera consulta.
  mockEstado.posiciones = posiciones(3); // Un valor más.
  await actualizarPrecios(); // Sin forzar ni esperar.
  expect(pedir).toHaveBeenCalledTimes(2); // Se ha pedido otra vez.
});

it('no guarda el precio de una posición borrada mientras llegaba', async () => { // Borrado a mitad.
  const marcha = actualizarPrecios(); // Se empieza a pedir.
  mockEstado.posiciones = []; // Se borra todo.
  await marcha; // Llega la respuesta.
  expect(mockEstado.aplicarPrecios).not.toHaveBeenCalled(); // No se guarda nada.
});

it('apunta el motivo del fallo y deja reintentar', async () => { // Fallo y reintento.
  pedir.mockRejectedValue(new ErrorPrecios('sin-conexion')); // Sin red.
  await actualizarPrecios(); // Se intenta.
  expect(usePreciosMercado.getState()).toMatchObject({ fase: 'error', motivo: 'sin-conexion', ultimaConsulta: null }); // Queda el motivo, sin fecha.
  jest.advanceTimersByTime(21_000); // Un poco después...
  conPrecios(); // ...vuelve la red.
  await actualizarPrecios(); // Se reintenta.
  expect(usePreciosMercado.getState().fase).toBe('reposo'); // Todo en orden.
});
