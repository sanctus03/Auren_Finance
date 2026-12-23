// =============================================================================
// SINCRONIZACIÓN · INVITACIONES
// -----------------------------------------------------------------------------
// Solo se puede crear una cuenta con una invitación de un solo uso (lo impone la
// base de datos, ver supabase/migrations). Aquí se hace lo de la app:
//   - Crear el código y su huella. El servidor solo guarda la huella.
//   - Montar el enlace «…#invitacion=CÓDIGO» y leerlo al abrirlo. Va en el
//     fragmento de la dirección, que el navegador no envía a ningún servidor.
//   - Crear, listar y cancelar invitaciones, y saber si uno puede invitar.
// =============================================================================

// Bytes al azar.
import { bytesAleatorios } from '@/features/seguridad/cifrado';

// Conexión con Supabase.
import { obtenerCliente } from './cliente';
// Recoge la invitación de la dirección.
import { tomarInvitacionDeDireccion } from './direccionEntrada';
// El mismo alfabeto que el código de recuperación (sin I, L, O ni U).
import { ALFABETO } from './llaves';

// Letras de un código (20 x 5 bits = 100 bits al azar).
const LARGO = 20;

// Una invitación creada que todavía no ha usado nadie.
export interface InvitacionPendiente {
  codigo_hash: string; // Huella (sirve para cancelarla).
  caduca_en: string; // Hasta cuándo vale (fecha ISO).
}

// Parte las letras en grupos de 5 separados por guion.
function enGrupos(letras: string): string {
  // Grupos de 5.
  return (letras.match(/.{1,5}/g) ?? []).join('-');
}

// Crea un código nuevo.
export function crearCodigoInvitacion(): string {
  // De cada byte al azar se usan 5 bits.
  return enGrupos(Array.from(bytesAleatorios(LARGO), (b) => ALFABETO[b & 31]).join(''));
}

// Entiende lo escrito o pegado (también el enlace entero). null si no es un código.
export function normalizarInvitacion(texto: string): string | null {
  // Si es un enlace, nos quedamos con lo que va detrás de «invitacion=».
  const trozo = /invitacion=([^&#\s]+)/i.exec(texto)?.[1] ?? texto;
  // Mayúsculas, sin espacios ni guiones, y las letras que se confunden con números.
  const letras = trozo.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  // Tiene que ser de 20 letras del alfabeto.
  if (letras.length !== LARGO || [...letras].some((letra) => !ALFABETO.includes(letra))) return null;
  // Siempre con la misma forma (la huella se calcula sobre ella).
  return enGrupos(letras);
}

// Huella de un código: la misma cuenta que hace la base de datos.
export async function huellaInvitacion(codigo: string): Promise<string> {
  // Texto con un prefijo propio de las invitaciones, en bytes.
  const bytes = new Uint8Array(new TextEncoder().encode(`auren-invitacion-v1|${codigo}`));
  // SHA-256.
  const huella = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  // En hexadecimal.
  return Array.from(huella, (b) => b.toString(16).padStart(2, '0')).join('');
}

// Dirección de la app (a ella vuelven los enlaces de los correos y las invitaciones).
export function direccionApp(): string | undefined {
  // Solo en la web.
  if (typeof location === 'undefined' || !location.origin) return undefined;
  // Origen y carpeta donde se publica.
  return `${location.origin}${process.env.EXPO_BASE_URL ?? ''}/`;
}

// Enlace que se manda a la persona invitada.
export function enlaceInvitacion(codigo: string): string {
  // El código va en el fragmento.
  return `${direccionApp() ?? ''}#invitacion=${codigo}`;
}

// La invitación del enlace con el que se ha abierto la app (una sola vez). null si no hay.
export function leerInvitacionDeDireccion(): string | null {
  // Lo recogido de la dirección (que queda limpia).
  const valor = tomarInvitacionDeDireccion();
  // No había.
  if (valor === null) return null;
  // El código ordenado; si el enlace está roto, tal cual (el servidor lo rechazará con su aviso).
  return normalizarInvitacion(valor) ?? valor;
}

// Crea una invitación y devuelve su enlace.
export async function crearInvitacion(): Promise<string> {
  // Código nuevo, que no sale del dispositivo salvo en el enlace.
  const codigo = crearCodigoInvitacion();
  // Al servidor solo va la huella.
  const { error } = await obtenerCliente().from('invitaciones').insert({ codigo_hash: await huellaInvitacion(codigo) });
  // Sin permiso o sin conexión.
  if (error) throw error;
  // El enlace para mandarlo.
  return enlaceInvitacion(codigo);
}

// Las invitaciones propias sin usar y sin caducar.
export async function listarInvitaciones(): Promise<InvitacionPendiente[]> {
  // La base de datos solo devuelve las propias.
  const { data, error } = await obtenerCliente()
    .from('invitaciones') // Tabla.
    .select('codigo_hash, caduca_en') // Lo que se necesita.
    .is('usada_en', null) // Sin usar.
    .gt('caduca_en', new Date().toISOString()) // Sin caducar.
    .order('creada_en'); // Las más antiguas primero.
  // Algo ha fallado.
  if (error) throw error;
  // La lista.
  return (data ?? []) as InvitacionPendiente[];
}

// Cancela una invitación sin usar.
export async function cancelarInvitacion(huella: string): Promise<void> {
  // Se borra (una ya usada no se deja borrar).
  const { error } = await obtenerCliente().from('invitaciones').delete().eq('codigo_hash', huella);
  // Algo ha fallado.
  if (error) throw error;
}

// ¿Esta cuenta puede invitar?
export async function soyInvitador(): Promise<boolean> {
  // La base de datos solo enseña la fila propia.
  const { data, error } = await obtenerCliente().from('invitadores').select('usuario_id').maybeSingle();
  // Algo ha fallado (no es lo mismo que «no»).
  if (error) throw error;
  // Puede si tiene fila.
  return data !== null;
}
