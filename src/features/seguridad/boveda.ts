// =============================================================================
// BÓVEDA · LA LLAVE DE LOS DATOS Y LOS DATOS CIFRADOS
// -----------------------------------------------------------------------------
// Pieza central del cifrado. Guarda en memoria la llave de datos mientras la
// app está desbloqueada y ofrece funciones para leer y guardar los datos
// cifrados. Cuando la app se bloquea, la llave se olvida: sin ella, nadie
// puede leer lo que hay guardado.
//
// También guarda, cifrados con la misma llave, unos pocos "secretos" pequeños:
//   - la contraseña de la última copia de seguridad, para rellenarla sola la
//     próxima vez y para cifrar las copias automáticas (nunca va en la copia);
//   - la sesión de Dropbox de la copia automática en la nube;
//   - lo de la sincronización: sesión de Supabase, llave, estado del motor y
//     la copia previa a la primera subida.
//
// También tiene una "cola": todas las escrituras de datos y llaves pasan por
// ella una detrás de otra, para que dos guardados a la vez nunca se pisen
// (por ejemplo, un cambio de código mientras se guarda un movimiento).
// =============================================================================

// Nombres de almacenamiento (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';
// Base de datos local (IndexedDB en la web).
import { baseDatos } from './baseDatosLocal';
// Cifrado de textos y tipos.
import { cifrarTexto, descifrarTexto, type BloqueCifrado, type EnvolturaCodigo } from './cifrado';

// Contexto del cifrado de los datos (si alguien cambia los datos de sitio, el descifrado falla).
const CONTEXTO_DATOS = 'auric-datos-v1';

// Claves con las que se guardan las cosas en la base de datos local.
export const CLAVES = {
  config: 'config', // Configuración de la seguridad (llaves envueltas, código, Face ID...).
  llaveDispositivo: 'llaveDispositivo', // Llave no exportable del dispositivo (solo si no hay código).
  datos: 'datos', // Todos los datos del usuario, cifrados.
  contrasenaCopia: 'contrasenaCopia', // Contraseña de la última copia de seguridad, cifrada con la llave de datos.
  sesionNube: 'sesionNube', // Sesión de Dropbox de la copia automática, cifrada con la llave de datos.
  sesionSync: 'sesionSync', // Sesión de Supabase (sincronización), cifrada con la llave de datos.
  llaveSync: 'llaveSync', // Quién ha iniciado sesión y la llave de los datos sincronizados.
  estadoSync: 'estadoSync', // Lo que el motor de sincronización sabe del servidor.
  copiaPrevia: 'copiaPrevia', // Copia de los datos hecha antes de juntarlos con la nube.
  fotosSync: 'fotosSync', // Qué fotos de tickets están subidas o por borrar de la nube.
} as const;

// Secretos pequeños que se guardan cifrados con la llave de datos, cada uno con su propio contexto
// (así un bloque copiado al sitio de otro no se descifra).
const SECRETOS = {
  [CLAVES.contrasenaCopia]: 'auric-contrasena-copia-v1', // Contraseña de la última copia.
  [CLAVES.sesionNube]: 'auric-sesion-nube-v1', // Sesión de Dropbox.
  [CLAVES.sesionSync]: NOMBRES.secretoSesion, // Sesión de Supabase.
  [CLAVES.llaveSync]: NOMBRES.secretoLlave, // Identidad y llave de sincronización.
  [CLAVES.estadoSync]: NOMBRES.secretoEstado, // Estado del motor.
  [CLAVES.copiaPrevia]: NOMBRES.secretoCopiaPrevia, // Copia previa a la primera sincronización.
  [CLAVES.fotosSync]: NOMBRES.secretoFotos, // Fotos subidas y por borrar.
} as const;

// Nombre de uno de esos secretos.
export type ClaveSecreto = keyof typeof SECRETOS;

// Datos de Face ID / huella: la llave de acceso creada y la llave de datos envuelta con su secreto.
export interface ConfigBiometria {
  idCredencial: Uint8Array; // Identificador de la llave de acceso (no es secreto).
  sal: Uint8Array; // Sal que se pasa a la extensión PRF y a HKDF.
  envuelta: BloqueCifrado; // Llave de datos envuelta con la llave que sale de Face ID.
}

// Configuración de la seguridad (se guarda sin cifrar: no contiene nada que sirva sin el código).
export interface ConfigSeguridad {
  version: 1; // Versión del formato.
  modo: 'dispositivo' | 'codigo'; // Sin código (llave del dispositivo) o con código.
  tipoCodigo: 'pin' | 'contrasena' | null; // PIN de 6 cifras o contraseña.
  envolturaDispositivo: BloqueCifrado | null; // Llave de datos envuelta con la llave del dispositivo.
  envolturaCodigo: EnvolturaCodigo | null; // Llave de datos envuelta con el código.
  biometria: ConfigBiometria | null; // Face ID / huella (si está activado).
  tiempoBloqueo: number; // Segundos fuera de la app antes de bloquearse (0 = al salir).
  intentosFallidos: number; // Códigos incorrectos seguidos.
  esperaHasta: number; // Hasta cuándo hay que esperar para volver a probar (milisegundos desde 1970).
}

// -----------------------------------------------------------------------------
// Llave de datos en memoria
// -----------------------------------------------------------------------------
// Llave de datos actual (null = app bloqueada o aún no abierta).
let llave: CryptoKey | null = null;
// Quienes esperan a que se desbloquee la app (por ejemplo, la carga de los datos).
let esperando: ((llave: CryptoKey) => void)[] = [];
// Funciones que se ejecutan cada vez que se desbloquea (por ejemplo, guardar lo pendiente).
const alAbrir = new Set<() => void>();
// Cola de escrituras: cada tarea espera a que termine la anterior.
let cola: Promise<unknown> = Promise.resolve();
// Función que guarda los cambios pendientes (la registra el almacenamiento cifrado).
let vaciado: (() => Promise<void>) | null = null;
// Función que tira los cambios pendientes sin guardarlos (al borrarlo todo).
let descarte: (() => void) | null = null;

// Devuelve la llave actual (o null si está bloqueada).
export function llaveActual(): CryptoKey | null {
  // Llave en memoria.
  return llave;
}

// Espera a que haya llave (a que la app se desbloquee) y la devuelve.
export function esperarLlave(): Promise<CryptoKey> {
  // Si ya la hay, la devolvemos al momento.
  if (llave) return Promise.resolve(llave);
  // Si no, nos apuntamos a la lista de espera.
  return new Promise((resolver) => esperando.push(resolver));
}

// Guarda la llave en memoria (la app queda desbloqueada) y avisa a quienes esperaban.
export function fijarLlave(nueva: CryptoKey): void {
  // Guardamos la llave.
  llave = nueva;
  // Tomamos la lista de espera y la vaciamos.
  const lista = esperando;
  // Lista vacía para la próxima vez.
  esperando = [];
  // Avisamos a cada uno con la llave.
  lista.forEach((avisar) => avisar(nueva));
  // Ejecutamos las tareas de "al desbloquear".
  alAbrir.forEach((tarea) => tarea());
}

// Olvida la llave (la app queda bloqueada).
export function olvidarLlave(): void {
  // Sin llave en memoria.
  llave = null;
}

// Registra una tarea que se ejecuta cada vez que se desbloquea. Devuelve cómo quitarla.
export function alDesbloquear(tarea: () => void): () => void {
  // La añadimos a la lista.
  alAbrir.add(tarea);
  // Devolvemos la función que la quita.
  return () => alAbrir.delete(tarea);
}

// Ejecuta una tarea cuando terminen las anteriores (nunca dos escrituras a la vez).
export function enCola<T>(tarea: () => Promise<T>): Promise<T> {
  // La tarea empieza cuando termina la anterior, haya ido bien o mal.
  const resultado = cola.then(tarea, tarea);
  // La siguiente tarea esperará a esta (sin arrastrar su posible error).
  cola = resultado.catch(() => undefined);
  // Devolvemos el resultado de esta tarea.
  return resultado;
}

// Registra la función que guarda los cambios pendientes.
export function registrarVaciado(funcion: () => Promise<void>): void {
  // La guardamos.
  vaciado = funcion;
}

// Registra la función que tira los cambios pendientes.
export function registrarDescarte(funcion: () => void): void {
  // La guardamos.
  descarte = funcion;
}

// Tira los cambios pendientes sin guardarlos (al borrar todos los datos).
export function descartarPendientes(): void {
  // Si hay función registrada, la ejecutamos.
  if (descarte) descarte();
}

// Guarda ya los cambios pendientes (por ejemplo, antes de bloquear).
export async function vaciarPendientes(): Promise<void> {
  // Si hay función registrada, la ejecutamos.
  if (vaciado) await vaciado();
}

// -----------------------------------------------------------------------------
// Datos cifrados
// -----------------------------------------------------------------------------
// Lee y descifra los datos guardados (null si no hay). Lanza un error si no se pueden descifrar.
export async function leerDatos(conLlave: CryptoKey): Promise<string | null> {
  // Bloque cifrado guardado.
  const bloque = await baseDatos.leer<BloqueCifrado>(CLAVES.datos);
  // Si no hay datos, null.
  if (!bloque) return null;
  // Desciframos.
  return descifrarTexto(conLlave, bloque, CONTEXTO_DATOS);
}

// Cifra los datos (sin guardarlos).
export function cifrarDatos(conLlave: CryptoKey, texto: string): Promise<BloqueCifrado> {
  // Ciframos con el contexto de los datos.
  return cifrarTexto(conLlave, texto, CONTEXTO_DATOS);
}

// Cifra y guarda los datos.
export async function guardarDatos(conLlave: CryptoKey, texto: string): Promise<void> {
  // Ciframos y guardamos en una sola operación.
  await baseDatos.guardar({ [CLAVES.datos]: await cifrarDatos(conLlave, texto) });
}

// Lee la configuración de la seguridad (undefined si aún no existe).
export function leerConfig(): Promise<ConfigSeguridad | undefined> {
  // La leemos de la base de datos local.
  return baseDatos.leer<ConfigSeguridad>(CLAVES.config);
}

// -----------------------------------------------------------------------------
// Secretos pequeños (contraseña de la última copia, sesión de Dropbox)
// -----------------------------------------------------------------------------
// Lee un secreto. Devuelve null si no hay, si la app está bloqueada o si no se puede descifrar
// (por ejemplo, guardado con una llave que ya no existe): entonces es como si no lo hubiera.
export async function leerSecreto(clave: ClaveSecreto, conLlave: CryptoKey | null = llave): Promise<string | null> {
  // Sin llave (app bloqueada) no se puede leer.
  if (!conLlave) return null;
  // Bloque cifrado guardado.
  const bloque = await baseDatos.leer<BloqueCifrado>(clave);
  // Si no hay, null.
  if (!bloque) return null;
  // Intentamos descifrarlo.
  try {
    // Secreto en claro (solo en memoria).
    return await descifrarTexto(conLlave, bloque, SECRETOS[clave]);
  } catch {
    // No se puede descifrar: como si no hubiera.
    return null;
  }
}

// Guarda un secreto cifrado con la llave de datos. Con la app bloqueada no guarda nada.
export function recordarSecreto(clave: ClaveSecreto, texto: string): Promise<void> {
  // Por la cola: así usa siempre la llave vigente aunque justo se esté cambiando el código.
  return enCola(async () => {
    // Llave actual (la de después de cualquier cambio de código anterior en la cola).
    const actual = llave;
    // Sin llave, nada.
    if (!actual) return;
    // Ciframos y guardamos.
    await baseDatos.guardar({ [clave]: await cifrarTexto(actual, texto, SECRETOS[clave]) });
  });
}

// Olvida un secreto.
export function olvidarSecreto(clave: ClaveSecreto): Promise<void> {
  // Por la cola, para no pisar otras escrituras.
  return enCola(() => baseDatos.guardar({}, [clave]));
}

// Vuelve a cifrar con la llave nueva todos los secretos guardados (al poner o quitar el código).
// Devuelve las entradas listas para guardar junto con los datos (todo o nada).
export async function secretosConLlaveNueva(anterior: CryptoKey, nueva: CryptoKey): Promise<Record<string, BloqueCifrado>> {
  // Entradas a guardar.
  const entradas: Record<string, BloqueCifrado> = {};
  // Recorremos cada secreto.
  for (const clave of Object.keys(SECRETOS) as ClaveSecreto[]) {
    // Lo leemos con la llave anterior (null si no hay).
    const texto = await leerSecreto(clave, anterior);
    // Si lo había, lo ciframos con la nueva (si no, dejaría de servir).
    if (texto !== null) entradas[clave] = await cifrarTexto(nueva, texto, SECRETOS[clave]);
  }
  // Devolvemos las entradas.
  return entradas;
}

// -----------------------------------------------------------------------------
// Contraseña de la última copia de seguridad (atajos con nombre propio)
// -----------------------------------------------------------------------------
// Lee la contraseña de la última copia (null si no hay o la app está bloqueada).
export function leerContrasenaCopia(conLlave: CryptoKey | null = llave): Promise<string | null> {
  // Es uno de los secretos.
  return leerSecreto(CLAVES.contrasenaCopia, conLlave);
}

// Guarda, cifrada con la llave de datos, la contraseña de la última copia. Con la app bloqueada no guarda nada.
export function recordarContrasenaCopia(contrasena: string): Promise<void> {
  // Es uno de los secretos.
  return recordarSecreto(CLAVES.contrasenaCopia, contrasena);
}

// Olvida la contraseña de la última copia (por ejemplo, al borrar todos los datos).
export function olvidarContrasenaCopia(): Promise<void> {
  // Es uno de los secretos.
  return olvidarSecreto(CLAVES.contrasenaCopia);
}
