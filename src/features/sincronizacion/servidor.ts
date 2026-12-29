// =============================================================================
// SINCRONIZACIÓN · CONEXIÓN CON SUPABASE
// -----------------------------------------------------------------------------
// Todo lo que la app pide al servidor, usando un cliente de Supabase ya creado
// (el que tiene la sesión iniciada):
//   - El "Servidor" del motor: bajar cambios, saber el último y subir un lote.
//   - Escuchar los avisos en tiempo real.
//   - Leer, crear y cambiar las llaves (siempre envueltas, es decir, cifradas).
//   - Subir, bajar y borrar las fotos de los tickets (ya cifradas).
//
// Los fallos se traducen a los errores que entiende el motor:
//   - Sin red: ErrorSinConexion (no es un fallo, se reintenta).
//   - Sesión caducada: ErrorSync('sesion').
//   - Sin espacio (413 o PT413): ErrorSync('sin-espacio').
//   - Cualquier otro: ErrorSync('servidor').
// =============================================================================

// Tipo del cliente de Supabase.
import type { SupabaseClient } from '@supabase/supabase-js';

// Tipos y errores comunes de la sincronización.
import { ErrorSinConexion, ErrorSync, type CambioServidor, type FilaServidor, type RespuestaSubida, type Servidor } from './tipos';

// Nombre del cubo privado de las fotos.
export const CUBO_TICKETS = 'tickets';

// -----------------------------------------------------------------------------
// Traducción de errores
// -----------------------------------------------------------------------------
// Lo que puede traer un error de Supabase (base de datos o almacén de archivos).
interface FalloSupabase {
  message?: string; // Explicación técnica.
  code?: string; // Código de la base de datos o de la API.
  status?: number; // Código de la respuesta.
  statusCode?: string; // Código de la respuesta en el almacén de archivos (como texto).
  originalError?: unknown; // Error de origen (en el almacén de archivos, cuando falla la red).
}

// Textos con los que los navegadores (y Node) avisan de que no hay red.
const SIN_RED = /failed to fetch|fetch failed|networkerror|network request failed|load failed|aborterror|timeouterror/i;

// Convierte cualquier fallo en el error que entiende el motor. "estado" es el código de la respuesta (0 = no hubo).
export function traducirError(error: unknown, estado?: number): ErrorSinConexion | ErrorSync {
  // Si ya está traducido, se deja como está.
  if (error instanceof ErrorSinConexion || error instanceof ErrorSync) return error;
  // Lo miramos como un error de Supabase (o vacío si no es un objeto).
  const fallo: FalloSupabase = typeof error === 'object' && error !== null ? error : {};
  // Texto del error.
  const mensaje = fallo.message ?? String(error);
  // Código de la respuesta: el que nos pasan o el que traiga el error.
  const codigo = estado ?? fallo.status ?? Number(fallo.statusCode ?? NaN);
  // Sin respuesta (código 0), fallo al pedir o error de origen en el almacén: no hay conexión.
  if (codigo === 0 || SIN_RED.test(mensaje) || (fallo.originalError !== undefined && !Number.isFinite(codigo))) return new ErrorSinConexion(mensaje);
  // Sin permiso para entrar o token caducado: hay que volver a iniciar sesión.
  if (codigo === 401 || fallo.code === 'PGRST301' || fallo.code === 'PGRST303' || /jwt|"exp" claim/i.test(mensaje)) return new ErrorSync('sesion', mensaje);
  // Tope de espacio del usuario (PT413 en la base de datos, 413 en la respuesta).
  if (codigo === 413 || fallo.code === 'PT413') return new ErrorSync('sin-espacio', mensaje); // Sin espacio.
  // Cualquier otra cosa es un error del servidor.
  return new ErrorSync('servidor', mensaje);
}

// Ejecuta una petición y devuelve su resultado, traduciendo cualquier fallo.
async function pedir<T>(peticion: () => PromiseLike<{ data: T; error: unknown; status?: number }>): Promise<T> {
  // Resultado de la petición.
  let resultado: { data: T; error: unknown; status?: number };
  // La petición puede fallar lanzando un error...
  try {
    // La hacemos.
    resultado = await peticion();
  } catch (error) {
    // ...que traducimos.
    throw traducirError(error);
  }
  // ...o devolviendo el error dentro del resultado.
  if (resultado.error) throw traducirError(resultado.error, resultado.status);
  // Todo bien: los datos.
  return resultado.data;
}

// -----------------------------------------------------------------------------
// El servidor del motor
// -----------------------------------------------------------------------------
// Crea el "Servidor" que usa el motor a partir de un cliente con sesión.
export function crearServidor(cliente: SupabaseClient): Servidor {
  // Último número de cambio del usuario (la seguridad por filas solo deja ver su fila).
  const ultimo = async (): Promise<number> => {
    // Leemos su aviso, si lo tiene.
    const fila = await pedir<{ ultimo: number } | null>(() => cliente.from('avisos').select('ultimo').maybeSingle());
    // Sin fila, aún no ha subido nada.
    return fila ? Number(fila.ultimo) : 0;
  };
  // Las tres operaciones.
  return {
    // Cambios posteriores a "cursor", en orden.
    async bajar(cursor: number, limite: number): Promise<FilaServidor[]> {
      // Solo las columnas necesarias, desde el cursor, ordenadas y con tope.
      const filas = await pedir<FilaServidor[] | null>(() => cliente.from('registros').select('id,version,seq,cifrado').gt('seq', cursor).order('seq', { ascending: true }).limit(limite));
      // Lista (vacía si no hay nada).
      return filas ?? [];
    },
    // Último número de cambio.
    ultimo,
    // Sube un lote.
    async subir(cambios: CambioServidor[]): Promise<RespuestaSubida> {
      // El servidor no admite lotes vacíos: no hay nada que enviar.
      if (cambios.length === 0) return { aceptados: [], rechazados: [], ultimo: await ultimo() };
      // Solo se envían los tres campos que el servidor admite (cualquier otro lo rechazaría).
      const lote = cambios.map(({ id, version, cifrado }) => ({ id, version, cifrado }));
      // Llamada a la función de la base de datos.
      const respuesta = await pedir<RespuestaSubida | null>(() => cliente.rpc('subir_cambios', { p_cambios: lote }));
      // Una respuesta vacía o rara es un error del servidor.
      if (!respuesta || !Array.isArray(respuesta.aceptados) || !Array.isArray(respuesta.rechazados)) throw new ErrorSync('servidor', 'respuesta de subir_cambios no válida');
      // Respuesta correcta.
      return respuesta;
    },
  };
}

// -----------------------------------------------------------------------------
// Tiempo real
// -----------------------------------------------------------------------------
// Avisa cuando cambia algo en el servidor. Devuelve la función que deja de escuchar.
export function escucharAvisos(cliente: SupabaseClient, usuarioId: string, alCambiar: () => void): () => void {
  // Canal propio (con un nombre distinto cada vez, para no reutilizar uno que se está cerrando).
  const canal = cliente.channel(`avisos-${usuarioId}-${Math.random().toString(36).slice(2)}`);
  // Qué escuchamos y qué hacemos.
  canal
    // Cambios de la fila de avisos del usuario.
    .on('postgres_changes', { event: '*', schema: 'public', table: 'avisos', filter: `usuario_id=eq.${usuarioId}` }, () => alCambiar())
    // El servidor confirma algo más tarde que ya está escuchando la base de datos: se mira por si cambió algo entretanto.
    .on('system', {}, (aviso: { extension?: string; status?: string }) => {
      // Solo la confirmación de los cambios de la base de datos.
      if (aviso.extension === 'postgres_changes' && aviso.status === 'ok') alCambiar();
    })
    // Al conectarse (y al volver a conectarse) también se mira: puede haberse perdido algún aviso.
    .subscribe((situacion) => {
      // Canal conectado.
      if (situacion === 'SUBSCRIBED') alCambiar();
    });
  // Para dejar de escuchar se quita el canal.
  return () => void cliente.removeChannel(canal);
}

// -----------------------------------------------------------------------------
// Llaves (las envolturas van cifradas: el servidor no puede abrirlas)
// -----------------------------------------------------------------------------
// Las dos envolturas de la llave de datos.
export interface LlavesServidor<C extends object = object, R extends object = object> {
  envolturaContrasena: C; // Llave de datos cifrada con la contraseña.
  envolturaRecuperacion: R; // Llave de datos cifrada con el código de recuperación.
}

// Fila tal como está en la tabla.
interface FilaLlaves<C, R> {
  envoltura_contrasena: C; // Envoltura de la contraseña.
  envoltura_recuperacion: R; // Envoltura del código de recuperación.
}

// Lee las llaves del usuario (null si todavía no tiene).
export async function leerLlaves<C extends object = object, R extends object = object>(cliente: SupabaseClient): Promise<LlavesServidor<C, R> | null> {
  // Su fila, si existe.
  const fila = await pedir<FilaLlaves<C, R> | null>(() => cliente.from('llaves').select('envoltura_contrasena,envoltura_recuperacion').maybeSingle());
  // La devolvemos con nuestros nombres.
  return fila ? { envolturaContrasena: fila.envoltura_contrasena, envolturaRecuperacion: fila.envoltura_recuperacion } : null;
}

// Guarda las llaves la primera vez. Si otro dispositivo se ha adelantado, devuelve las suyas
// (creadas = false): hay que usar esas y olvidar las recién generadas.
export async function crearLlaves<C extends object = object, R extends object = object>(
  cliente: SupabaseClient,
  llaves: LlavesServidor<C, R>,
): Promise<{ llaves: LlavesServidor<C, R>; creadas: boolean }> {
  // Resultado del intento de crear la fila.
  let resultado: { error: { code?: string } | null; status?: number };
  // La petición puede lanzar un error.
  try {
    // Creamos la fila (el dueño lo pone la base de datos).
    resultado = await cliente.from('llaves').insert({ envoltura_contrasena: llaves.envolturaContrasena, envoltura_recuperacion: llaves.envolturaRecuperacion });
  } catch (error) {
    // Lo traducimos.
    throw traducirError(error);
  }
  // Creada: las buenas son las nuestras.
  if (!resultado.error) return { llaves, creadas: true };
  // Cualquier fallo que no sea "ya existe" (23505) es un error.
  if (resultado.error.code !== '23505') throw traducirError(resultado.error, resultado.status);
  // Ya existían: las leemos.
  const existentes = await leerLlaves<C, R>(cliente);
  // Sería muy raro que no estuvieran.
  if (!existentes) throw new ErrorSync('servidor', 'las llaves existen pero no se pueden leer');
  // Devolvemos las del otro dispositivo.
  return { llaves: existentes, creadas: false };
}

// Sustituye la envoltura de la contraseña (al cambiar la contraseña). La de recuperación no se toca.
export async function cambiarEnvolturaContrasena<C extends object>(cliente: SupabaseClient, usuarioId: string, envoltura: C): Promise<void> {
  // Cambiamos la fila propia y pedimos de vuelta lo cambiado.
  const filas = await pedir<{ usuario_id: string }[] | null>(() => cliente.from('llaves').update({ envoltura_contrasena: envoltura }).eq('usuario_id', usuarioId).select('usuario_id'));
  // Si no ha cambiado ninguna fila, no se ha guardado.
  if (!filas || filas.length === 0) throw new ErrorSync('servidor', 'no hay llaves que cambiar');
}

// -----------------------------------------------------------------------------
// Fotos de los tickets (ya cifradas). Ruta opaca: <usuarioId>/<idOpaco>
// -----------------------------------------------------------------------------
// Construye la ruta de una foto (cada usuario solo puede usar su carpeta).
export function rutaFoto(usuarioId: string, idOpaco: string): string {
  // Carpeta del usuario y nombre opaco.
  return `${usuarioId}/${idOpaco}`;
}

// ¿El almacén dice que ya hay un archivo con ese nombre?
function yaExiste(error: unknown): boolean {
  // Error como objeto del almacén.
  const fallo: FalloSupabase = typeof error === 'object' && error !== null ? error : {};
  // Código 409 o su texto.
  return fallo.statusCode === '409' || fallo.status === 409 || /already exists|duplicate/i.test(fallo.message ?? '');
}

// Sube una foto. Las fotos no cambian nunca: si ya estaba, se da por buena.
export async function subirFoto(cliente: SupabaseClient, ruta: string, bytes: Uint8Array): Promise<void> {
  // Error de la subida (si lo hay).
  let error: unknown;
  // La petición puede lanzar un error.
  try {
    // Subimos sin sobrescribir y como bytes sin tipo (lo único que admite el cubo).
    error = (await cliente.storage.from(CUBO_TICKETS).upload(ruta, bytes, { contentType: 'application/octet-stream', upsert: false })).error;
  } catch (fallo) {
    // Lo traducimos.
    throw traducirError(fallo);
  }
  // Cualquier error que no sea "ya existe".
  if (error && !yaExiste(error)) throw traducirError(error);
}

// Baja una foto (null si no está en el servidor).
export async function bajarFoto(cliente: SupabaseClient, ruta: string): Promise<Uint8Array | null> {
  // Resultado de la bajada.
  let resultado: { data: Blob | null; error: unknown };
  // La petición puede lanzar un error.
  try {
    // Pedimos el archivo.
    resultado = await cliente.storage.from(CUBO_TICKETS).download(ruta);
  } catch (error) {
    // Lo traducimos.
    throw traducirError(error);
  }
  // Si ha fallado...
  if (resultado.error || !resultado.data) {
    // ...miramos si es que no existe.
    const fallo: FalloSupabase = typeof resultado.error === 'object' && resultado.error !== null ? resultado.error : {};
    // No existe: null.
    if (fallo.statusCode === '404' || fallo.status === 404 || /not.?found/i.test(fallo.message ?? '')) return null;
    // Otro problema.
    throw traducirError(resultado.error);
  }
  // Contenido como bytes.
  return new Uint8Array(await resultado.data.arrayBuffer());
}

// Borra fotos (las que no existan se ignoran).
export async function borrarFotos(cliente: SupabaseClient, rutas: string[]): Promise<void> {
  // El almacén admite como mucho 1000 rutas por llamada.
  for (let inicio = 0; inicio < rutas.length; inicio += 1000) {
    // Borramos el grupo.
    await pedir(() => cliente.storage.from(CUBO_TICKETS).remove(rutas.slice(inicio, inicio + 1000)));
  }
}
