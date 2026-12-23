// =============================================================================
// COPIA PREVIA (ANTES DE LA PRIMERA SINCRONIZACIÓN)
// -----------------------------------------------------------------------------
// Antes de juntar los datos de este dispositivo con los de la nube se guarda
// una copia completa (datos y fotos de tickets) en la bóveda cifrada. Si algo
// no queda como esperabas, se puede recuperar o sacar a un archivo cifrado.
// Usa el mismo formato que las copias de seguridad de Ajustes.
// =============================================================================

// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de las copias: crear, leer y cifrar con contraseña.
import { crearTextoCopia, crearTextoCopiaCifrada, leerCopiaSinCifrar, nombreArchivoCopia } from '@/features/copia-seguridad/copia';
// Recuperar una copia (fotos y datos).
import { restaurarCopiaCompleta } from '@/features/copia-seguridad/copiaCompleta';
// Secretos cifrados de la bóveda.
import { CLAVES, leerSecreto, llaveActual, olvidarSecreto, recordarSecreto } from '@/features/seguridad/boveda';
// Fotos de los tickets.
import { idsDeMovimientos, leerTicketsParaCopia, TICKETS_DISPONIBLES } from '@/features/tickets/almacenTickets';

// Guarda los datos actuales como copia previa. Falla si no se puede (así no se sigue adelante sin copia).
export async function guardarCopiaPrevia(ahora: Date = new Date()): Promise<void> {
  // Con la app bloqueada no se puede guardar.
  if (!llaveActual()) throw new Error('app bloqueada');
  // Datos actuales.
  const datos = useAlmacen.getState();
  // Fotos de sus tickets (si la plataforma las tiene).
  const adjuntos = TICKETS_DISPONIBLES ? await leerTicketsParaCopia(idsDeMovimientos(datos.movimientos)) : [];
  // La guardamos cifrada en la bóveda.
  await recordarSecreto(CLAVES.copiaPrevia, crearTextoCopia(datos, ahora, adjuntos));
}

// Fecha de la copia previa guardada (null si no hay).
export async function fechaCopiaPrevia(): Promise<string | null> {
  // Texto guardado.
  const texto = await leerSecreto(CLAVES.copiaPrevia);
  // Si hay copia, su fecha.
  return texto ? leerCopiaSinCifrar(texto).fecha : null;
}

// Sustituye los datos actuales por los de la copia previa. Devuelve false si no hay copia.
export async function restaurarCopiaPrevia(): Promise<boolean> {
  // Texto guardado.
  const texto = await leerSecreto(CLAVES.copiaPrevia);
  // Sin copia, nada que hacer.
  if (!texto) return false;
  // Recuperamos fotos y datos.
  await restaurarCopiaCompleta(leerCopiaSinCifrar(texto));
  // Hecho.
  return true;
}

// Prepara el archivo cifrado de la copia previa (null si no hay copia).
export async function archivoCopiaPrevia(contrasena: string): Promise<{ nombre: string; contenido: string } | null> {
  // Texto guardado.
  const texto = await leerSecreto(CLAVES.copiaPrevia);
  // Sin copia.
  if (!texto) return null;
  // La leemos.
  const copia = leerCopiaSinCifrar(texto);
  // Fecha en que se hizo.
  const fecha = new Date(copia.fecha);
  // La ciframos con la contraseña elegida.
  return { nombre: nombreArchivoCopia(fecha), contenido: await crearTextoCopiaCifrada(copia.datos, fecha, contrasena, copia.adjuntos) };
}

// Borra la copia previa (al cerrar sesión).
export function olvidarCopiaPrevia(): Promise<void> {
  // Es un secreto de la bóveda.
  return olvidarSecreto(CLAVES.copiaPrevia);
}
