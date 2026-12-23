// =============================================================================
// SINCRONIZACIÓN · LLAVES
// -----------------------------------------------------------------------------
// De la contraseña salen dos cosas que no se pueden deducir una de otra: lo que
// se manda al servidor para entrar y la llave que envuelve la LLAVE DE DATOS.
// La llave de datos también se envuelve con un código de recuperación. Así el
// servidor nunca ve la contraseña ni puede leer los datos.
// =============================================================================

// Piezas criptográficas de la app.
import { aBase64, bytesAleatorios, cifrarBytes, deBase64, descifrarBytes, generarLlaveDatos, ITERACIONES_PBKDF2, problemaContrasena } from '@/features/seguridad/cifrado';
// Traducción.
import { t } from '@/compartido/idioma/traducir';

// Longitud mínima de la contraseña de sincronización.
export const LONGITUD_MINIMA_SYNC = 10;
// Alfabeto base32 de Crockford (sin I, L, O ni U).
export const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

// La llave de datos envuelta (se guarda como JSON en la tabla "llaves").
export interface Envoltura {
  v: 1; // Versión del formato.
  iv: string; // Vector inicial (Base64).
  datos: string; // Llave cifrada (Base64).
}

// Con qué se ha envuelto.
type TipoEnvoltura = 'contrasena' | 'recuperacion';

// Texto a bytes.
function bytesDe(texto: string): Uint8Array<ArrayBuffer> {
  // Copia sobre un ArrayBuffer propio.
  return new Uint8Array(new TextEncoder().encode(texto));
}

// Parámetros de HKDF para un uso concreto.
function hkdf(info: string) {
  // Sin sal: el origen ya es único.
  return { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: bytesDe(info) };
}

// Deriva una llave AES-GCM para envolver.
function llaveEnvoltura(material: CryptoKey, info: string): Promise<CryptoKey> {
  // AES-256 no exportable.
  return globalThis.crypto.subtle.deriveKey(hkdf(info), material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// De correo y contraseña salen la contraseña del servidor y la llave que envuelve.
export async function derivarDeContrasena(correo: string, contrasena: string): Promise<{ acceso: string; envoltura: CryptoKey }> {
  // Herramientas.
  const sutil = globalThis.crypto.subtle;
  // Sal a partir del correo en minúsculas y sin espacios.
  const sal = await sutil.digest('SHA-256', bytesDe(`auren-sync-v1|${correo.replace(/\s/g, '').toLowerCase()}`));
  // La contraseña como material (acentos en una sola forma en todos los dispositivos).
  const entrada = await sutil.importKey('raw', bytesDe(contrasena.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  // Raíz con muchas vueltas.
  const raiz = await sutil.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: ITERACIONES_PBKDF2 }, entrada, 256);
  // La raíz como material de HKDF.
  const material = await sutil.importKey('raw', raiz, 'HKDF', false, ['deriveBits', 'deriveKey']);
  // Borramos la copia.
  new Uint8Array(raiz).fill(0);
  // Contraseña que ve el servidor.
  const acceso = new Uint8Array(await sutil.deriveBits(hkdf('auren-sync-acceso-v1'), material, 256));
  // Resultado (base64url sin relleno).
  return {
    acceso: aBase64(acceso).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), // Para Supabase.
    envoltura: await llaveEnvoltura(material, 'auren-sync-envoltura-v1'), // Para la llave de datos.
  };
}

// Crea la llave de datos (una vez por cuenta).
export function crearLlaveDatos(): Promise<CryptoKey> {
  // AES-256 aleatoria.
  return generarLlaveDatos();
}

// Datos autenticados de una envoltura.
function contexto(usuarioId: string, tipo: TipoEnvoltura): string {
  // Atada al usuario y al tipo.
  return `auren-sync-v1|llave|${usuarioId}|${tipo}`;
}

// Envuelve la llave de datos.
async function envolver(llave: CryptoKey, llaveDatos: CryptoKey, usuarioId: string, tipo: TipoEnvoltura): Promise<Envoltura> {
  // Bytes de la llave de datos.
  const bytes = new Uint8Array(await globalThis.crypto.subtle.exportKey('raw', llaveDatos));
  // Cifrado.
  const bloque = await cifrarBytes(llave, bytes, contexto(usuarioId, tipo));
  // Borramos la copia.
  bytes.fill(0);
  // En Base64.
  return { v: 1, iv: aBase64(bloque.iv), datos: aBase64(bloque.datos) };
}

// Desenvuelve la llave de datos (falla si la llave, el usuario o el tipo no son los buenos).
async function desenvolver(llave: CryptoKey, envoltura: Envoltura, usuarioId: string, tipo: TipoEnvoltura): Promise<CryptoKey> {
  // Descifrado.
  const bytes = await descifrarBytes(llave, { iv: deBase64(envoltura.iv), datos: deBase64(envoltura.datos) }, contexto(usuarioId, tipo));
  // Como llave.
  const llaveDatos = await importarBytes(bytes);
  // Borramos la copia.
  bytes.fill(0);
  // Devolvemos.
  return llaveDatos;
}

// Convierte 32 bytes en la llave de datos.
function importarBytes(bytes: Uint8Array): Promise<CryptoKey> {
  // Exportable: hace falta para envolverla y derivar los identificadores.
  return globalThis.crypto.subtle.importKey('raw', new Uint8Array(bytes), { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
}

// Envuelve con la llave de la contraseña.
export function envolverConContrasena(envoltura: CryptoKey, llaveDatos: CryptoKey, usuarioId: string): Promise<Envoltura> {
  // Tipo contraseña.
  return envolver(envoltura, llaveDatos, usuarioId, 'contrasena');
}

// Desenvuelve con la llave de la contraseña.
export function desenvolverConContrasena(envoltura: CryptoKey, guardada: Envoltura, usuarioId: string): Promise<CryptoKey> {
  // Tipo contraseña.
  return desenvolver(envoltura, guardada, usuarioId, 'contrasena');
}

// Llave que sale del código de recuperación.
async function llaveDeCodigo(codigo: string): Promise<CryptoKey> {
  // Código limpio.
  const limpio = limpiarCodigoRecuperacion(codigo);
  // No vale.
  if (!limpio) throw new Error(t('El código de recuperación no es válido.'));
  // Material.
  const material = await globalThis.crypto.subtle.importKey('raw', bytesDe(limpio.replace(/-/g, '')), 'HKDF', false, ['deriveKey']);
  // Llave.
  return llaveEnvoltura(material, 'auren-sync-recuperacion-v1');
}

// Envuelve con el código de recuperación.
export async function envolverConRecuperacion(codigo: string, llaveDatos: CryptoKey, usuarioId: string): Promise<Envoltura> {
  // Tipo recuperación.
  return envolver(await llaveDeCodigo(codigo), llaveDatos, usuarioId, 'recuperacion');
}

// Desenvuelve con el código de recuperación.
export async function desenvolverConRecuperacion(codigo: string, guardada: Envoltura, usuarioId: string): Promise<CryptoKey> {
  // Tipo recuperación.
  return desenvolver(await llaveDeCodigo(codigo), guardada, usuarioId, 'recuperacion');
}

// Crea un código de 160 bits: 32 letras en 8 grupos de 4.
export function crearCodigoRecuperacion(): string {
  // 32 bytes al azar; de cada uno usamos 5 bits (32 x 5 = 160).
  const letras = Array.from(bytesAleatorios(32), (b) => ALFABETO[b & 31]).join('');
  // Grupos separados por guion.
  return (letras.match(/.{4}/g) as string[]).join('-');
}

// Admite minúsculas, espacios, O por 0 e I o L por 1. null si no es un código.
export function limpiarCodigoRecuperacion(texto: string): string | null {
  // Normalizamos.
  const letras = texto.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  // Tiene que ser de 32 letras del alfabeto.
  if (letras.length !== 32 || [...letras].some((letra) => !ALFABETO.includes(letra))) return null;
  // Con guiones.
  return (letras.match(/.{4}/g) as string[]).join('-');
}

// La llave de datos como texto, para guardarla en la bóveda local.
export async function exportarLlaveDatos(llaveDatos: CryptoKey): Promise<string> {
  // Base64 de sus bytes.
  return aBase64(new Uint8Array(await globalThis.crypto.subtle.exportKey('raw', llaveDatos)));
}

// Recupera la llave de datos desde ese texto.
export function importarLlaveDatos(texto: string): Promise<CryptoKey> {
  // De Base64 a llave.
  return importarBytes(deBase64(texto));
}

// Mensaje si la contraseña de sincronización es débil (null si vale).
export function problemaContrasenaSync(contrasena: string, correo: string): string | null {
  // Longitud mínima.
  if (contrasena.length < LONGITUD_MINIMA_SYNC) return t('La contraseña debe tener al menos {0} caracteres.', LONGITUD_MINIMA_SYNC);
  // Comprobaciones comunes de la app.
  const comun = problemaContrasena(contrasena);
  // Si ya falla, ese es el mensaje.
  if (comun) return comun;
  // En minúsculas.
  const baja = contrasena.toLowerCase();
  // Parte del correo antes de la arroba.
  const usuario = correo.trim().toLowerCase().split('@')[0];
  // Poca variedad, escaleras, palabras muy usadas o el propio correo.
  const trivial =
    new Set(baja).size < 4 || // Muy pocos caracteres distintos.
    '01234567890123456789'.includes(baja) || // Números seguidos.
    'abcdefghijklmnopqrstuvwxyz'.includes(baja) || // Abecedario.
    /^(password|contrasena|contraseña|qwerty|qwertyuiop|aurenfinance)[\d!.]*$/.test(baja) || // Muy usadas.
    baja === correo.trim().toLowerCase() || // El correo.
    (usuario.length >= 4 && baja.replace(/[\d!._-]/g, '') === usuario.replace(/[\d!._-]/g, '')); // El nombre del correo con adornos.
  // Resultado.
  return trivial ? t('Elige una contraseña menos fácil de adivinar.') : null;
}
