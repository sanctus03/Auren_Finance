// =============================================================================
// CLIENTE DE SUPABASE
// -----------------------------------------------------------------------------
// Crea (una sola vez) la conexión con Supabase. La sesión NO se guarda en
// localStorage, como haría la librería por defecto, sino en la bóveda de la
// app: cifrada con la misma llave que los datos. Con la app bloqueada no se
// puede leer, así que las peticiones de la sesión esperan al desbloqueo.
// =============================================================================

// Nombres de almacenamiento (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';
// Crea el cliente oficial de Supabase (y su tipo).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Bóveda: esperar a que la app esté desbloqueada y leer o guardar secretos cifrados.
import { CLAVES, esperarLlave, leerSecreto, olvidarSecreto, recordarSecreto } from '@/features/seguridad/boveda';

// Dirección y clave pública del proyecto.
import { CLAVE_PUBLICA_SUPABASE, URL_SUPABASE } from './configuracion';

// Las operaciones sobre la sesión van en fila: así dos escrituras nunca se pisan.
let fila: Promise<unknown> = Promise.resolve();

// Ejecuta una operación cuando terminen las anteriores.
function enFila<T>(operacion: () => Promise<T>): Promise<T> {
  // Empieza al acabar la anterior, haya ido bien o mal.
  const resultado = fila.then(operacion, operacion);
  // La siguiente esperará a esta.
  fila = resultado.catch(() => undefined);
  // Resultado de esta operación.
  return resultado;
}

// Lee el secreto de la sesión como un pequeño diccionario (la librería puede guardar varias entradas).
async function leerMapa(): Promise<Record<string, string>> {
  // Esperamos a tener la llave: sin ella parecería que no hay sesión.
  await esperarLlave();
  // Texto guardado (o null).
  const texto = await leerSecreto(CLAVES.sesionSync);
  // Sin nada guardado, diccionario vacío.
  return texto ? (JSON.parse(texto) as Record<string, string>) : {};
}

// El "almacenamiento" que usa Supabase para la sesión.
export const almacenSesion = {
  // Lee una entrada.
  getItem: (clave: string): Promise<string | null> => enFila(async () => (await leerMapa())[clave] ?? null),
  // Guarda una entrada.
  setItem: (clave: string, valor: string): Promise<void> =>
    enFila(async () => {
      // Diccionario actual con la entrada nueva.
      const mapa = { ...(await leerMapa()), [clave]: valor };
      // Lo guardamos cifrado.
      await recordarSecreto(CLAVES.sesionSync, JSON.stringify(mapa));
    }),
  // Borra una entrada.
  removeItem: (clave: string): Promise<void> =>
    enFila(async () => {
      // Diccionario actual.
      const mapa = await leerMapa();
      // Quitamos la entrada.
      delete mapa[clave];
      // Si queda vacío, borramos el secreto; si no, lo guardamos.
      if (Object.keys(mapa).length === 0) await olvidarSecreto(CLAVES.sesionSync);
      else await recordarSecreto(CLAVES.sesionSync, JSON.stringify(mapa));
    }),
};

// Cliente ya creado (null hasta que se use por primera vez).
let cliente: SupabaseClient | null = null;

// Devuelve el cliente de Supabase (lo crea la primera vez).
export function obtenerCliente(): SupabaseClient {
  // Ya creado.
  if (cliente) return cliente;
  // Creamos el cliente.
  cliente = createClient(URL_SUPABASE, CLAVE_PUBLICA_SUPABASE, {
    db: { retry: false }, // Sin reintentos propios: de eso se encarga el planificador (sin internet se sabe al momento).
    auth: {
      storage: almacenSesion, // La sesión, en la bóveda cifrada.
      storageKey: NOMBRES.sesion, // Nombre de la entrada.
      persistSession: true, // Se conserva al cerrar la app.
      autoRefreshToken: true, // Se renueva sola.
      flowType: 'implicit', // Los correos devuelven los tokens en el fragmento de la dirección.
      detectSessionInUrl: false, // La dirección la leemos nosotros (ver direccionEntrada.ts).
    },
  });
  // Lo devolvemos.
  return cliente;
}
