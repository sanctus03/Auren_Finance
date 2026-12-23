// =============================================================================
// TICKETS ADJUNTOS · GUARDAR LAS FOTOS CIFRADAS
// -----------------------------------------------------------------------------
// Cada foto de un ticket o una factura se guarda en la base de datos local del
// dispositivo (IndexedDB, la misma "bóveda" que el resto de los datos) y SIEMPRE
// cifrada con la llave de datos (AES-256-GCM). Sin desbloquear la app, la foto
// es solo ruido. Cada foto tiene su propia entrada ('ticket:<id>'), así no se
// reescriben todas las fotos cada vez que cambia un dato.
//
// Las fotos NO van dentro de los datos de la app (serían demasiado grandes):
// cada movimiento solo guarda los identificadores de sus fotos (campo tickets).
//
// Cuando cambia la llave de datos (al poner o quitar el código), las fotos se
// vuelven a cifrar con la llave nueva a la vez que los datos (recifrarTickets).
// =============================================================================

// Platform distingue la web (donde está la bóveda cifrada) de la app nativa.
import { Platform } from 'react-native';

// Base de datos local.
import { baseDatos } from '@/features/seguridad/baseDatosLocal';
// Llave de datos en memoria y cola de escrituras.
import { enCola, llaveActual } from '@/features/seguridad/boveda';
// Cifrado de bytes y conversión a Base64.
import { aBase64, cifrarBytes, deBase64, descifrarBytes, type BloqueCifrado } from '@/features/seguridad/cifrado';
// ¿Hay cifrado y base de datos en este dispositivo?
import { SEGURIDAD_DISPONIBLE } from '@/features/seguridad/plataforma';
// Traducción de los mensajes.
import { t } from '@/compartido/idioma/traducir';

// Contexto del cifrado de las fotos (un bloque de otra cosa no sirve como foto, ni al revés).
const CONTEXTO_TICKET = 'auric-ticket-v1';
// Prefijo de las claves de las fotos en la base de datos.
export const PREFIJO_TICKET = 'ticket:';
// Como mucho 3 fotos por movimiento.
export const MAXIMO_TICKETS = 3;
// Tamaño máximo de una foto ya reducida (1,5 MB): lo que pase de ahí no es una foto nuestra.
export const TAMANO_MAXIMO_TICKET = 1_500_000;
// Lado máximo de una foto guardada, en píxeles. Las fotos de la app miden como mucho 1600 px; una
// foto "trucada" de 16000 × 16000 px puede pesar solo 1 MB pero ocupar 1 GB al dibujarse y tumbar
// la app (pentest 1.7): por eso también se mira el tamaño en píxeles, no solo en bytes.
export const LADO_MAXIMO_TICKET = 2048;

// Las fotos solo se pueden adjuntar en la web app (ahí están el cifrado y la base de datos).
// En la app nativa los datos aún no están cifrados, así que no se guardan fotos.
export const TICKETS_DISPONIBLES = Platform.OS === 'web' && SEGURIDAD_DISPONIBLE;

// Una foto lista para la copia de seguridad: su id y la imagen JPEG en Base64.
export interface AdjuntoCopia {
  id: string; // Identificador de la foto.
  jpeg: string; // Imagen JPEG en Base64 (sin cifrar: la copia entera va cifrada con su contraseña).
}

// ¿Es un identificador de foto válido? (letras, números y guiones; como los que crea crearId)
export function esIdTicket(valor: unknown): valor is string {
  // Texto de 1 a 64 caracteres seguros (también evita claves raras en la base de datos).
  return typeof valor === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(valor);
}

// ¿Los bytes son una imagen JPEG? (empiezan por FF D8 FF)
export function esJpeg(bytes: Uint8Array): boolean {
  // Las tres primeras "cifras mágicas" de todos los JPEG.
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

// Ancho y alto de una imagen JPEG leídos de su cabecera (sin dibujarla), o null si no se encuentran.
// Recorre los "marcadores" del JPEG hasta el de inicio de imagen (SOF), que guarda el alto y el ancho.
export function dimensionesJpeg(bytes: Uint8Array): { ancho: number; alto: number } | null {
  // Si no es un JPEG, nada.
  if (!esJpeg(bytes)) return null;
  // Empezamos detrás de la marca de inicio (FF D8).
  let posicion = 2;
  // Recorremos los marcadores.
  while (posicion + 9 < bytes.length) {
    // Cada marcador empieza por FF; si no, el archivo está mal formado.
    if (bytes[posicion] !== 0xff) return null;
    // Tipo de marcador.
    const tipo = bytes[posicion + 1];
    // Relleno (FF FF...): saltamos un byte.
    if (tipo === 0xff) {
      posicion += 1;
      continue;
    }
    // Marcadores sin longitud (inicio de bloque, reinicio): saltamos 2 bytes.
    if (tipo === 0xd8 || (tipo >= 0xd0 && tipo <= 0xd7) || tipo === 0x01) {
      posicion += 2;
      continue;
    }
    // Fin de la imagen o inicio de los datos sin haber visto el SOF: no hay dimensiones.
    if (tipo === 0xd9 || tipo === 0xda) return null;
    // Longitud del segmento (incluye los 2 bytes de la propia longitud).
    const largo = (bytes[posicion + 2] << 8) | bytes[posicion + 3];
    // SOF0 a SOF15, salvo DHT (C4), JPG (C8) y DAC (CC): ahí están el alto y el ancho.
    if (tipo >= 0xc0 && tipo <= 0xcf && tipo !== 0xc4 && tipo !== 0xc8 && tipo !== 0xcc) {
      // Alto (2 bytes) y ancho (2 bytes), tras la precisión.
      return { alto: (bytes[posicion + 5] << 8) | bytes[posicion + 6], ancho: (bytes[posicion + 7] << 8) | bytes[posicion + 8] };
    }
    // Siguiente marcador.
    posicion += 2 + largo;
  }
  // No se ha encontrado.
  return null;
}

// ¿Es una foto que la app acepta? JPEG, de tamaño razonable en bytes y en píxeles.
export function esFotoValida(bytes: Uint8Array): boolean {
  // Tamaño en bytes.
  if (bytes.length > TAMANO_MAXIMO_TICKET) return false;
  // Tamaño en píxeles (leído de la cabecera).
  const dimensiones = dimensionesJpeg(bytes);
  // Debe tenerlo y no pasar del lado máximo.
  return dimensiones !== null && dimensiones.ancho > 0 && dimensiones.alto > 0 && dimensiones.ancho <= LADO_MAXIMO_TICKET && dimensiones.alto <= LADO_MAXIMO_TICKET;
}

// Clave de una foto en la base de datos.
function clave(id: string): string {
  // 'ticket:<id>'.
  return PREFIJO_TICKET + id;
}

// Llave de datos actual o error (la app está bloqueada).
function llaveONada(): CryptoKey {
  // Llave en memoria.
  const llave = llaveActual();
  // Sin llave no se puede cifrar ni descifrar.
  if (!llave) throw new Error(t('Desbloquea la app para ver o guardar los tickets.'));
  // Devolvemos la llave.
  return llave;
}

// Fotos guardadas desde que se abrió la app: la limpieza de fotos sin movimiento no las toca
// (entre guardar la foto y guardar su movimiento pasa un instante en el que aún no tiene dueño).
const guardadasAhora = new Set<string>();

// ¿Se guardó esta foto desde que se abrió la app?
export function guardadaEnEstaSesion(id: string): boolean {
  // Está en la lista.
  return guardadasAhora.has(id);
}

// Guarda varias fotos (cifradas) de una vez: o se guardan todas o ninguna.
export function guardarTickets(fotos: { id: string; bytes: Uint8Array }[]): Promise<void> {
  // Por la cola: así nunca se cruza con un cambio de llave.
  return enCola(async () => {
    // Llave vigente (la de después de cualquier cambio de código anterior en la cola).
    const llave = llaveONada();
    // Entradas a guardar.
    const entradas: Record<string, BloqueCifrado> = {};
    // Ciframos cada foto.
    for (const foto of fotos) {
      // Comprobamos que es un id válido y una foto JPEG de tamaño razonable.
      if (!esIdTicket(foto.id) || !esFotoValida(foto.bytes)) throw new Error(t('La foto no es válida.'));
      // La ciframos.
      entradas[clave(foto.id)] = await cifrarBytes(llave, foto.bytes, CONTEXTO_TICKET);
    }
    // Las guardamos todas a la vez.
    await baseDatos.guardar(entradas);
    // Las apuntamos como recién guardadas.
    for (const foto of fotos) guardadasAhora.add(foto.id);
    // Avisamos a las pantallas que las estén esperando.
    oyentes.forEach((avisar) => avisar(fotos.map((foto) => foto.id)));
  });
}

// -----------------------------------------------------------------------------
// Fotos que están en la nube pero todavía no aquí
// -----------------------------------------------------------------------------
// Resultado de intentar bajar una foto.
export type ResultadoDescarga = 'lista' | 'no-esta' | 'sin-conexion' | 'error';

// Quienes quieren saber cuándo se guarda una foto.
const oyentes = new Set<(ids: string[]) => void>();
// Cómo bajar una foto (lo pone la sincronización mientras está en marcha).
let descargador: ((id: string) => Promise<ResultadoDescarga>) | null = null;

// Avisa al guardar fotos. Devuelve cómo dejar de escuchar.
export function alGuardarTickets(oyente: (ids: string[]) => void): () => void {
  // Lo apuntamos.
  oyentes.add(oyente);
  // Cómo quitarlo.
  return () => void oyentes.delete(oyente);
}

// La sincronización registra (o quita, con null) la forma de bajar fotos.
export function registrarDescargaDeFotos(funcion: ((id: string) => Promise<ResultadoDescarga>) | null): void {
  // La guardamos.
  descargador = funcion;
}

// Intenta traer de la nube una foto que falta aquí.
export function descargarTicket(id: string): Promise<ResultadoDescarga> {
  // Sin sincronización en marcha no se puede.
  return descargador ? descargador(id) : Promise.resolve('no-esta');
}

// Lee y descifra una foto (null si no existe).
export async function leerTicket(id: string): Promise<Uint8Array | null> {
  // Id no válido: no existe.
  if (!esIdTicket(id)) return null;
  // Bloque cifrado guardado.
  const bloque = await baseDatos.leer<BloqueCifrado>(clave(id));
  // Si no hay, null.
  if (!bloque) return null;
  // Desciframos con la llave actual.
  return descifrarBytes(llaveONada(), bloque, CONTEXTO_TICKET);
}

// Borra varias fotos (por ejemplo, al eliminar su movimiento).
export function borrarTickets(ids: string[]): Promise<void> {
  // Nada que borrar.
  if (ids.length === 0) return Promise.resolve();
  // Por la cola, para no pisar otras escrituras.
  return enCola(() => baseDatos.guardar({}, ids.filter(esIdTicket).map(clave)));
}

// Ids de todas las fotos guardadas en el dispositivo.
export async function idsTicketsGuardados(): Promise<string[]> {
  // Claves con el prefijo, sin el prefijo.
  return (await baseDatos.claves(PREFIJO_TICKET)).map((c) => c.slice(PREFIJO_TICKET.length));
}

// Vuelve a cifrar todas las fotos con una llave nueva (al poner o quitar el código).
// Devuelve las entradas para guardarlas JUNTO con los datos y la configuración (todo o nada).
// Se llama desde dentro de la cola (rotarLlave): por eso no usa enCola.
export async function recifrarTickets(anterior: CryptoKey, nueva: CryptoKey): Promise<Record<string, BloqueCifrado>> {
  // Entradas con las fotos cifradas con la llave nueva.
  const entradas: Record<string, BloqueCifrado> = {};
  // Recorremos todas las fotos guardadas.
  for (const claveFoto of await baseDatos.claves(PREFIJO_TICKET)) {
    // Bloque cifrado con la llave anterior.
    const bloque = await baseDatos.leer<BloqueCifrado>(claveFoto);
    // Si ha desaparecido, siguiente.
    if (!bloque) continue;
    // Desciframos con la anterior y ciframos con la nueva (los bytes en claro solo viven aquí un instante).
    const bytes = await descifrarBytes(anterior, bloque, CONTEXTO_TICKET);
    // Cifrado nuevo.
    entradas[claveFoto] = await cifrarBytes(nueva, bytes, CONTEXTO_TICKET);
    // Borramos la copia en claro de la memoria.
    bytes.fill(0);
  }
  // Devolvemos las entradas.
  return entradas;
}

// Lee (descifradas) las fotos de una lista de ids para meterlas en la copia de seguridad.
// Las que no existan o no se puedan leer se saltan (la copia no debe fallar por una foto).
export async function leerTicketsParaCopia(ids: string[]): Promise<AdjuntoCopia[]> {
  // Sin fotos disponibles en este dispositivo, ninguna.
  if (!TICKETS_DISPONIBLES) return [];
  // Resultado.
  const adjuntos: AdjuntoCopia[] = [];
  // Recorremos los ids sin repetir.
  for (const id of new Set(ids)) {
    // Intentamos leerla.
    try {
      // Bytes de la foto (si falta aquí, se intenta bajar antes).
      const bytes = (await leerTicket(id)) ?? ((await descargarTicket(id)) === 'lista' ? await leerTicket(id) : null);
      // Si existe, la añadimos en Base64.
      if (bytes) adjuntos.push({ id, jpeg: aBase64(bytes) });
    } catch {
      // No se puede leer: la saltamos.
    }
  }
  // Devolvemos las fotos.
  return adjuntos;
}

// Guarda (cifradas) las fotos que vienen en una copia de seguridad.
export async function guardarTicketsDeCopia(adjuntos: AdjuntoCopia[]): Promise<void> {
  // Sin fotos o sin bóveda, nada que hacer.
  if (adjuntos.length === 0 || !TICKETS_DISPONIBLES) return;
  // Las convertimos en bytes y las guardamos de una vez.
  await guardarTickets(adjuntos.map((a) => ({ id: a.id, bytes: deBase64(a.jpeg) })));
}

// Todos los ids de fotos que usan unos movimientos.
export function idsDeMovimientos(movimientos: { tickets?: string[] }[]): string[] {
  // Juntamos las listas de cada movimiento.
  return movimientos.flatMap((m) => m.tickets ?? []);
}

// Ids de fotos que guardan los conflictos pendientes (la versión descartada y la que quedó puesta).
export function idsDeConflictos(conflictos: { tipo: string; aplicada: { datos: Record<string, unknown> | null }; descartada: { datos: Record<string, unknown> } }[]): string[] {
  // Solo los conflictos de movimientos llevan fotos.
  return conflictos
    .filter((c) => c.tipo === 'movimiento') // Movimientos.
    .flatMap((c) => [c.descartada.datos.tickets, c.aplicada.datos?.tickets]) // Las dos versiones.
    .flatMap((lista) => (Array.isArray(lista) ? lista.filter(esIdTicket) : [])); // Solo ids válidos.
}
