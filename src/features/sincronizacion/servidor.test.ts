// =============================================================================
// PRUEBAS · CONEXIÓN CON SUPABASE (servidor.ts)
// -----------------------------------------------------------------------------
// Comprueban, con un cliente falso (sin internet), que las respuestas y los
// fallos de Supabase se traducen a lo que entiende el motor.
// =============================================================================

// Tipo del cliente de Supabase (para hacer pasar el falso por uno real).
import type { SupabaseClient } from '@supabase/supabase-js';

// Lo que se prueba.
import { bajarFoto, crearLlaves, crearServidor, subirFoto, traducirError } from './servidor';
// Errores del motor.
import { ErrorSinConexion, ErrorSync } from './tipos';

// Resultado con la forma que devuelve Supabase.
interface Resultado {
  data?: unknown; // Datos.
  error?: unknown; // Error.
  status?: number; // Código de la respuesta.
}

// Cliente falso: todas las peticiones terminan en el resultado que se le indique.
function clienteFalso(siguiente: () => Resultado): SupabaseClient {
  // Promesa con el resultado (o el fallo lanzado).
  const responder = () => Promise.resolve().then(siguiente);
  // Cadena de la consulta: cada paso devuelve la misma cadena, y se puede esperar.
  const cadena: Record<string, unknown> = { then: (bien: (r: Resultado) => unknown, mal: (e: unknown) => unknown) => responder().then(bien, mal) };
  // Pasos encadenables.
  for (const paso of ['select', 'gt', 'order', 'limit', 'maybeSingle', 'insert', 'update', 'eq']) cadena[paso] = () => cadena;
  // Cliente con lo que usa servidor.ts.
  const falso = { from: () => cadena, rpc: () => cadena, storage: { from: () => ({ upload: responder, download: responder }) } };
  // Se hace pasar por un cliente real.
  return falso as unknown as SupabaseClient;
}

// Un cambio cualquiera.
const CAMBIO = { id: 'a'.repeat(32), version: 1, cifrado: 'x' };

// Traducción de errores.
describe('traducción de errores de Supabase', () => {
  // Sin red.
  it('un fallo de red es ErrorSinConexion, venga lanzado o dentro del resultado', async () => {
    // Lanzado.
    const lanzado = crearServidor(clienteFalso(() => { throw new TypeError('Failed to fetch'); }));
    // Debe traducirse.
    await expect(lanzado.bajar(0, 500)).rejects.toBeInstanceOf(ErrorSinConexion);
    // Devuelto con código 0 (así lo hace la librería).
    const devuelto = crearServidor(clienteFalso(() => ({ data: null, error: { message: 'TypeError: fetch failed' }, status: 0 })));
    // Igual.
    await expect(devuelto.subir([CAMBIO])).rejects.toBeInstanceOf(ErrorSinConexion);
    // También el almacén de archivos.
    expect(traducirError({ message: 'x', originalError: new TypeError('x') })).toBeInstanceOf(ErrorSinConexion);
  });
  // Sesión.
  it('un 401 o un token caducado es un error de sesión', async () => {
    // Código 401.
    const servidor = crearServidor(clienteFalso(() => ({ data: null, error: { message: 'permission denied' }, status: 401 })));
    // Motivo 'sesion'.
    await expect(servidor.ultimo()).rejects.toMatchObject({ motivo: 'sesion' });
    // Token caducado en la base de datos y en el almacén.
    expect(traducirError({ code: 'PGRST303', message: 'x' })).toMatchObject({ motivo: 'sesion' });
    // Texto del almacén.
    expect(traducirError({ statusCode: '403', message: 'jwt expired' })).toMatchObject({ motivo: 'sesion' });
  });
  // Tope de espacio.
  it('un 413 o PT413 es falta de espacio', () => { // Tope.
    expect(traducirError({ code: 'PT413', message: 'Sin espacio' })).toMatchObject({ motivo: 'sin-espacio' }); // Código de la base de datos.
    expect(traducirError({ message: 'x' }, 413)).toMatchObject({ motivo: 'sin-espacio' }); // Código de la respuesta.
    // El almacén rechaza una foto por sus reglas: un fallo normal del servidor.
    expect(traducirError({ statusCode: '403', message: 'new row violates row-level security policy' })).toMatchObject({ motivo: 'servidor' }); // Foto rechazada: fallo normal.
  });
  // Resto.
  it('cualquier otro fallo es un error del servidor', async () => {
    // Error 500.
    const servidor = crearServidor(clienteFalso(() => ({ data: null, error: { message: 'boom' }, status: 500 })));
    // Es ErrorSync.
    await expect(servidor.subir([CAMBIO])).rejects.toBeInstanceOf(ErrorSync);
    // Con motivo 'servidor'.
    await expect(servidor.bajar(0, 1)).rejects.toMatchObject({ motivo: 'servidor' });
  });
});

// Respuestas correctas y casos especiales.
describe('respuestas del servidor', () => {
  // Sin fila de avisos.
  it('el último número es 0 si aún no se ha subido nada', async () => {
    // Sin fila.
    const servidor = crearServidor(clienteFalso(() => ({ data: null, error: null, status: 200 })));
    // Cero.
    await expect(servidor.ultimo()).resolves.toBe(0);
    // Y bajar devuelve una lista vacía.
    await expect(servidor.bajar(0, 500)).resolves.toEqual([]);
  });
  // Llaves creadas a la vez.
  it('si otro dispositivo creó las llaves a la vez, devuelve las existentes', async () => {
    // Primera respuesta: ya existe; segunda: la fila que hay.
    const respuestas: Resultado[] = [
      { error: { code: '23505', message: 'duplicate key' }, status: 409 }, // Al crear.
      { data: { envoltura_contrasena: { a: 1 }, envoltura_recuperacion: { b: 2 } }, error: null }, // Al leer.
    ];
    // Cliente que las da en orden.
    const cliente = clienteFalso(() => respuestas.shift() as Resultado);
    // Devuelve las del otro dispositivo.
    await expect(crearLlaves(cliente, { envolturaContrasena: {}, envolturaRecuperacion: {} })).resolves.toEqual({
      llaves: { envolturaContrasena: { a: 1 }, envolturaRecuperacion: { b: 2 } }, // Las existentes.
      creadas: false, // No son las nuestras.
    });
  });
  // Fotos.
  it('una foto ya subida se da por buena y una que no está devuelve null', async () => {
    // Ya existe.
    await expect(subirFoto(clienteFalso(() => ({ error: { statusCode: '409', message: 'The resource already exists' } })), 'u/f', new Uint8Array([1]))).resolves.toBeUndefined();
    // No existe.
    await expect(bajarFoto(clienteFalso(() => ({ data: null, error: { statusCode: '404', message: 'Object not found' } })), 'u/f')).resolves.toBeNull();
  });
});
