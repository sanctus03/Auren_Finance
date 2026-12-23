// =============================================================================
// BASE DE DATOS LOCAL (VERSIÓN WEB: INDEXEDDB)
// -----------------------------------------------------------------------------
// Guarda en el navegador los datos cifrados y las llaves envueltas. Usamos
// IndexedDB (la base de datos que trae el navegador) porque:
//   - Puede guardar llaves que no se pueden exportar (ni siquiera la propia app
//     puede leer sus bytes; en el iPhone, Safari además las protege con el
//     llavero del sistema).
//   - Permite guardar varias cosas a la vez de forma "atómica": o se guardan
//     todas o ninguna, así nunca quedan la llave y los datos desparejados.
// La versión en memoria (para pruebas y para iOS/Android nativos) está en
// baseDatosLocal.ts.
// =============================================================================

// Nombres de almacenamiento (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';
// Nombre de la base de datos en el navegador.
const NOMBRE_BD = NOMBRES.boveda; // 'auric-boveda' en la app real.
// Nombre del "almacén" (tabla) donde guardamos todo como clave → valor.
const ALMACEN = 'boveda';

// ¿Hay IndexedDB en este navegador?
export const BASE_DATOS_DISPONIBLE = typeof indexedDB !== 'undefined';

// Conexión abierta (se reutiliza para no abrir la base de datos cada vez).
let conexion: Promise<IDBDatabase> | null = null;

// Abre (o crea) la base de datos.
function abrir(): Promise<IDBDatabase> {
  // Si ya está abierta, la reutilizamos.
  if (conexion) return conexion;
  // Si no, la abrimos.
  conexion = new Promise((resolver, rechazar) => {
    // Pedimos abrir la versión 1.
    const peticion = indexedDB.open(NOMBRE_BD, 1);
    // La primera vez se crea el almacén.
    peticion.onupgradeneeded = () => peticion.result.createObjectStore(ALMACEN);
    // Abierta correctamente.
    peticion.onsuccess = () => {
      // Base de datos abierta.
      const bd = peticion.result;
      // Si otra pestaña pide borrarla o actualizarla, cerramos la conexión para no bloquearla.
      bd.onversionchange = () => {
        // Cerramos.
        bd.close();
        // La próxima vez se volverá a abrir.
        conexion = null;
      };
      // Devolvemos la base de datos.
      resolver(bd);
    };
    // Error al abrir: lo devolvemos y permitimos reintentar.
    peticion.onerror = () => {
      // Olvidamos la conexión fallida.
      conexion = null;
      // Devolvemos el error.
      rechazar(peticion.error);
    };
  });
  // Devolvemos la conexión.
  return conexion;
}

// Convierte una transacción de IndexedDB en una promesa que termina cuando se completa.
function terminar(transaccion: IDBTransaction): Promise<void> {
  // Promesa que se resuelve al completarse o se rechaza si falla.
  return new Promise((resolver, rechazar) => {
    // Todo guardado.
    transaccion.oncomplete = () => resolver();
    // Error.
    transaccion.onerror = () => rechazar(transaccion.error);
    // Cancelada (por ejemplo, sin espacio).
    transaccion.onabort = () => rechazar(transaccion.error ?? new Error('Guardado cancelado'));
  });
}

// Funciones de la base de datos local.
export const baseDatos = {
  // Lee el valor guardado con una clave (undefined si no existe).
  async leer<T>(clave: string): Promise<T | undefined> {
    // Abrimos la base de datos.
    const bd = await abrir();
    // Transacción de solo lectura.
    const transaccion = bd.transaction(ALMACEN, 'readonly');
    // Pedimos el valor.
    const peticion = transaccion.objectStore(ALMACEN).get(clave);
    // Esperamos a que termine.
    await terminar(transaccion);
    // Devolvemos el valor.
    return peticion.result as T | undefined;
  },

  // Guarda varias claves y borra otras en una sola operación (todo o nada).
  async guardar(entradas: Record<string, unknown>, borrar: string[] = []): Promise<void> {
    // Abrimos la base de datos.
    const bd = await abrir();
    // Transacción de lectura y escritura.
    const transaccion = bd.transaction(ALMACEN, 'readwrite');
    // Almacén.
    const almacen = transaccion.objectStore(ALMACEN);
    // Guardamos cada entrada.
    for (const [clave, valor] of Object.entries(entradas)) almacen.put(valor, clave);
    // Borramos las claves indicadas.
    for (const clave of borrar) almacen.delete(clave);
    // Esperamos a que se complete todo.
    await terminar(transaccion);
  },

  // Lista las claves guardadas que empiezan por un prefijo (por ejemplo, 'ticket:').
  async claves(prefijo: string): Promise<string[]> {
    // Abrimos la base de datos.
    const bd = await abrir();
    // Transacción de solo lectura.
    const transaccion = bd.transaction(ALMACEN, 'readonly');
    // Pedimos todas las claves (sin leer los valores, que pueden ser grandes).
    const peticion = transaccion.objectStore(ALMACEN).getAllKeys();
    // Esperamos a que termine.
    await terminar(transaccion);
    // Nos quedamos con las de texto que empiezan por el prefijo.
    return peticion.result.filter((clave): clave is string => typeof clave === 'string' && clave.startsWith(prefijo));
  },

  // Borra todo el contenido (al empezar de cero).
  async borrarTodo(): Promise<void> {
    // Abrimos la base de datos.
    const bd = await abrir();
    // Transacción de lectura y escritura.
    const transaccion = bd.transaction(ALMACEN, 'readwrite');
    // Vaciamos el almacén.
    transaccion.objectStore(ALMACEN).clear();
    // Esperamos a que termine.
    await terminar(transaccion);
  },
};
