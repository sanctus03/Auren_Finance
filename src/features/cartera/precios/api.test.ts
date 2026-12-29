// =============================================================================
// PRUEBA · CLIENTE DE LOS PRECIOS
// -----------------------------------------------------------------------------
// Que solo salga lo necesario, que la respuesta se revise y los errores.
// =============================================================================

// Lo que se prueba.
import { buscarValores, ErrorPrecios, pedirPrecios } from './api';

// Función del servidor de mentira.
const mockInvocar = jest.fn();
jest.mock('@/features/sincronizacion/cliente', () => ({ obtenerCliente: () => ({ functions: { invoke: mockInvocar } }) })); // El cliente usa la función falsa.
// Se puede cambiar de web a móvil.
let mockDisponible = true;
jest.mock('@/features/sincronizacion/disponible', () => ({ // Plataforma controlada por la prueba.
  get SINCRONIZACION_DISPONIBLE() { // Se lee en cada uso.
    return mockDisponible; // Lo que diga la prueba.
  },
}));

// Precio bueno de ejemplo.
const BUENO = { clave: 'ABC', precio: 10, moneda: 'EUR', precioOriginal: 12, monedaOriginal: 'USD', fecha: '2026-12-23', cambioDia: null, fuente: 'yahoo' };
// Respuesta correcta.
const responde = (data: unknown) => mockInvocar.mockResolvedValue({ data, error: null });

beforeEach(() => { // Antes de cada prueba...
  mockInvocar.mockReset(); // Función falsa limpia.
  mockDisponible = true; // Y en la web.
});

describe('pedirPrecios', () => { // Petición de precios.
  it('envía solo claves, tipos y moneda', async () => { // Lo que sale del dispositivo.
    responde({ precios: [BUENO], fallos: [] }); // Respuesta buena.
    const conSobras = { clave: 'ABC', tipo: 'accion' as const, participaciones: 7 }; // Con un dato que no debe salir.
    expect(await pedirPrecios([conSobras], 'EUR')).toEqual({ precios: [BUENO], fallos: [] }); // Llega el precio.
    expect(mockInvocar.mock.calls[0][1].body).toEqual({ accion: 'precios', moneda: 'EUR', valores: [{ clave: 'ABC', tipo: 'accion' }] }); // El cuerpo enviado, sin sobras.
  });

  it.each([{ precio: 0 }, { precio: '10' }, { precio: Infinity }, { moneda: 'USD' }, { clave: 'OTRA' }, { fecha: 'ayer' }, { cambioDia: 'x' }, { fuente: 'otra' }])('descarta un precio con %j', async (cambio) => { // Respuestas que no cuadran.
    responde({ precios: [{ ...BUENO, ...cambio }], fallos: [] }); // Se estropea un campo.
    expect(await pedirPrecios([{ clave: 'ABC', tipo: 'accion' }], 'EUR')).toEqual({ precios: [], fallos: [{ clave: 'ABC', motivo: 'fuente' }] }); // El precio se descarta y cuenta como fallo.
  });

  it('no envía las claves mal escritas', async () => { // Clave imposible.
    expect(await pedirPrecios([{ clave: 'a b', tipo: 'otro' }], 'EUR')).toEqual({ precios: [], fallos: [{ clave: 'a b', motivo: 'no-encontrado' }] }); // Fallo sin pedir.
    expect(mockInvocar).not.toHaveBeenCalled(); // No toca la red.
  });

  it.each([ // Tipos de error.
    [{ name: 'FunctionsFetchError' }, 'sin-conexion'], // Sin red.
    [{ name: 'FunctionsHttpError', context: { status: 401 } }, 'sesion'], // Sesión caducada.
    [{ name: 'FunctionsHttpError', context: { status: 502 } }, 'servidor'], // Servidor.
    [{ name: 'FunctionsHttpError', context: { status: 429 } }, 'servidor'], // Demasiadas: se conserva el precio y no se insiste.
  ])('traduce el error %j a «%s»', async (error, motivo) => { // Uno por caso.
    mockInvocar.mockResolvedValue({ data: null, error }); // La librería devuelve el error.
    await expect(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }], 'EUR')).rejects.toMatchObject({ motivo }); // Sale con nuestro motivo.
  });

  it('una respuesta rara es un error del servidor', async () => { // Respuesta que no es un objeto.
    responde('<html>'); // Una página en vez de datos.
    await expect(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }], 'EUR')).rejects.toBeInstanceOf(ErrorPrecios); // Error propio.
  });

  it('en el móvil nativo no toca la red', async () => { // iOS y Android.
    mockDisponible = false; // Sin sincronización.
    await expect(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }], 'EUR')).rejects.toMatchObject({ motivo: 'no-disponible' }); // Precios no.
    await expect(buscarValores('abc')).rejects.toMatchObject({ motivo: 'no-disponible' }); // Búsqueda tampoco.
    expect(mockInvocar).not.toHaveBeenCalled(); // Ni una llamada.
  });
});

describe('buscarValores', () => { // Búsqueda.
  it('se queda con los resultados válidos', async () => { // Filtra lo que no vale.
    responde({ resultados: [{ nombre: 'Inventada', tipo: 'accion', simbolo: 'ABC', extra: 1 }, { nombre: 'Sin clave', tipo: 'etf' }, { nombre: 'x'.repeat(200), tipo: 'etf', simbolo: 'X' }] }); // Uno bueno, uno sin clave y uno con nombre enorme.
    expect(await buscarValores('  inventada ')).toEqual([{ nombre: 'Inventada', tipo: 'accion', simbolo: 'ABC' }]); // Queda el bueno, sin campos de más.
    expect(mockInvocar.mock.calls[0][1].body).toEqual({ accion: 'buscar', texto: 'inventada' }); // Texto sin espacios.
  });

  it('con un texto muy corto no pregunta', async () => { // Texto de una letra.
    expect(await buscarValores('a')).toEqual([]); // Lista vacía.
    expect(mockInvocar).not.toHaveBeenCalled(); // Sin red.
  });
});
